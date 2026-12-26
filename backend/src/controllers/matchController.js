import { z } from "zod";
import { pool, redis } from "../db/index.js";
import { broadcast } from "../realtime.js";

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
  if (/(idiot|hate|kill|abuse)/i.test(text))
    return res.status(422).json({ error: "Message blocked by moderation" });
  const result = await pool.query(
    "INSERT INTO chat_messages(match_id,user_id,text) VALUES($1,$2,$3) RETURNING *",
    [req.params.id, req.user.id, text],
  );
  broadcast(req.params.id, { type: "chat", message: result.rows[0] });
  res.status(201).json(result.rows[0]);
};

export const askMatch = async (req, res) => {
  if (!(await validMatch(req.params.id, res))) return;
  const question = String(req.body.question || "").toLowerCase();
  const result = await pool.query(
    "SELECT batter,SUM(runs)::int AS runs FROM balls WHERE match_id=$1 GROUP BY batter ORDER BY runs DESC LIMIT 1",
    [req.params.id],
  );
  const topScorer = result.rows[0];
  if (topScorer && /top scorer|highest scorer|most runs/.test(question))
    return res.json({
      answer: `${topScorer.batter} is the top scorer with ${topScorer.runs} runs.`,
    });
  res.json({
    answer:
      "I can answer stored match questions such as “Who is the top scorer?”",
  });
};
