import { z } from "zod";
import { pool, redis } from "../db/index.js";
import { broadcast } from "../realtime.js";
import { askGemini } from "../services/aiService.js";

const ABUSE_REGEX = /(idiot|hate|kill|abuse)/i;

async function isAbusiveChat(text) {
  if (ABUSE_REGEX.test(text)) return true;
  try {
    const verdict = await askGemini({
      systemInstruction:
        'You are a chat moderator for a live cricket match. Reply with exactly one word: "BLOCK" if the message contains hate speech, harassment, threats, slurs, or personal abuse; otherwise reply "ALLOW". Normal cricket excitement or criticism of gameplay is allowed.',
      prompt: text,
      maxOutputTokens: 10,
    });
    return verdict?.toUpperCase().startsWith("BLOCK") || false;
  } catch (error) {
    console.error("AI moderation failed; using regex fallback:", error.message);
    return false;
  }
}

function fallbackAskMatch(question, facts) {
  const q = question.toLowerCase();
  const topBatter = facts.batters[0];
  const topBowler = facts.bowlers[0];

  if (topBatter && /top scorer|highest scorer|most runs|leading.*scorer/.test(q)) {
    return `${topBatter.batter} is the top scorer with ${topBatter.runs} runs off ${topBatter.balls} balls.`;
  }
  if (topBowler && /top bowler|most wickets|leading.*wicket|best bowler/.test(q)) {
    return `${topBowler.bowler} leads the bowling with ${topBowler.wickets} wicket${topBowler.wickets === 1 ? "" : "s"} for ${topBowler.runs_conceded} runs.`;
  }
  if (/score|runs|wickets|overs|run rate|rr/.test(q)) {
    return `${facts.team_a} vs ${facts.team_b} is at ${facts.runs}/${facts.wickets} in ${facts.overs} overs (run rate ${facts.run_rate}).`;
  }
  if (/six|sixes|four|fours|boundar/.test(q)) {
    const fours = facts.batters.reduce((sum, b) => sum + b.fours, 0);
    const sixes = facts.batters.reduce((sum, b) => sum + b.sixes, 0);
    return `There have been ${fours} fours and ${sixes} sixes so far.`;
  }
  return "I can only answer questions based on stored match statistics (score, overs, run rate, batters, bowlers, and boundaries).";
}

export const validMatch = async (id, res) => {
  const result = await pool.query("SELECT * FROM matches WHERE id=$1", [id]);
  if (!result.rowCount) {
    res.status(404).json({ error: "Match not found" });
    return null;
  }
  return result.rows[0];
};

export const listMatches = async (_req, res) => {
  const result = await pool.query(
    "SELECT *, legal_balls/6 || '.' || legal_balls%6 AS overs FROM matches ORDER BY updated_at DESC",
  );
  res.json({ matches: result.rows });
};

export const listBalls = async (req, res) => {
  if (!(await validMatch(req.params.id, res))) return;
  const since = Number(req.query.since || 0);
  const result = await pool.query(
    "SELECT * FROM balls WHERE match_id=$1 AND seq>$2 ORDER BY seq ASC",
    [req.params.id, since],
  );
  res.json({ balls: result.rows });
};

export const createPrediction = async (req, res) => {
  if (!(await validMatch(req.params.id, res))) return;
  try {
    const values = z
      .object({
        innings: z.number().int().positive(),
        over: z.number().int().nonnegative(),
        bucket: z.enum(["0-5", "6-10", "11+"]),
      })
      .parse(req.body);
    const started = await pool.query(
      "SELECT 1 FROM balls WHERE match_id=$1 AND innings=$2 AND over_num=$3 LIMIT 1",
      [req.params.id, values.innings, values.over],
    );
    if (started.rowCount)
      return res
        .status(409)
        .json({ error: "Over has started; predictions are locked" });
    const result = await pool.query(
      "INSERT INTO predictions(match_id,user_id,innings,over_num,bucket) VALUES($1,$2,$3,$4,$5) RETURNING *",
      [req.params.id, req.user.id, values.innings, values.over, values.bucket],
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(error.code === "23505" ? 409 : 400).json({
      error:
        error.code === "23505"
          ? "One prediction per over"
          : "Invalid prediction",
    });
  }
};

export const getLeaderboard = async (req, res) => {
  if (!(await validMatch(req.params.id, res))) return;
  const result = await pool.query(
    "SELECT u.name,COALESCE(SUM(p.points),0)::int AS points,COUNT(p.id)::int AS predictions FROM users u LEFT JOIN predictions p ON p.user_id=u.id AND p.match_id=$1 GROUP BY u.id ORDER BY points DESC,u.name",
    [req.params.id],
  );
  res.json({ leaderboard: result.rows });
};

export const listChatMessages = async (req, res) => {
  if (!(await validMatch(req.params.id, res))) return;
  const result = await pool.query(
    `SELECT cm.id, cm.match_id, cm.user_id, cm.text, cm.created_at, u.name
     FROM chat_messages cm
     LEFT JOIN users u ON u.id = cm.user_id
     WHERE cm.match_id=$1
     ORDER BY cm.created_at ASC, cm.id ASC
     LIMIT 100`,
    [req.params.id],
  );
  res.json({ messages: result.rows });
};

export const createChatMessage = async (req, res) => {
  if (!(await validMatch(req.params.id, res))) return;
  const key = `chat:${req.user.id}:${req.params.id}`;
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, 10);
  if (count > 5)
    return res.status(429).json({ error: "Chat rate limit exceeded" });
  const text = z.string().min(1).max(500).parse(req.body.text);
  if (await isAbusiveChat(text))
    return res.status(422).json({ error: "Message blocked by moderation" });
  const result = await pool.query(
    "INSERT INTO chat_messages(match_id,user_id,text) VALUES($1,$2,$3) RETURNING *",
    [req.params.id, req.user.id, text],
  );
  broadcast(req.params.id, { type: "chat", message: result.rows[0] });
  res.status(201).json(result.rows[0]);
};

export const askMatch = async (req, res) => {
  const match = await validMatch(req.params.id, res);
  if (!match) return;

  const parsed = z.string().trim().min(1).max(300).safeParse(req.body?.question);
  if (!parsed.success) {
    return res.status(400).json({ error: "Question is required" });
  }
  const question = parsed.data;

  const [battersRes, bowlersRes] = await Promise.all([
    pool.query(
      `SELECT batter, SUM(runs)::int AS runs, COUNT(*)::int AS balls,
              COUNT(*) FILTER (WHERE runs = 4)::int AS fours,
              COUNT(*) FILTER (WHERE runs = 6)::int AS sixes
       FROM balls WHERE match_id=$1
       GROUP BY batter ORDER BY runs DESC, balls ASC`,
      [req.params.id],
    ),
    pool.query(
      `SELECT bowler,
              COUNT(*) FILTER (WHERE wicket)::int AS wickets,
              SUM(runs + extras)::int AS runs_conceded,
              COUNT(*)::int AS balls
       FROM balls WHERE match_id=$1
       GROUP BY bowler ORDER BY wickets DESC, runs_conceded ASC`,
      [req.params.id],
    ),
  ]);

  const legalBalls = Number(match.legal_balls || 0);
  const runs = Number(match.runs || 0);
  const facts = {
    title: match.title,
    team_a: match.team_a,
    team_b: match.team_b,
    innings: match.innings,
    runs,
    wickets: Number(match.wickets || 0),
    legal_balls: legalBalls,
    overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
    run_rate: legalBalls ? (runs / (legalBalls / 6)).toFixed(2) : "0.00",
    batters: battersRes.rows,
    bowlers: bowlersRes.rows,
  };

  try {
    const aiAnswer = await askGemini({
      systemInstruction:
        "You are a factual cricket match assistant. Answer the user's question in 1-2 concise sentences using ONLY the supplied JSON database aggregates. Never invent, estimate, or assume any numbers or facts not present in the JSON. If the question cannot be answered from the supplied data, state clearly that you can only answer questions based on stored match statistics.",
      prompt: JSON.stringify({ question, match_data: facts }),
      maxOutputTokens: 120,
    });
    if (aiAnswer) return res.json({ answer: aiAnswer });
  } catch (error) {
    console.error("AI askMatch failed; using DB fallback:", error.message);
  }

  return res.json({ answer: fallbackAskMatch(question, facts) });
};
