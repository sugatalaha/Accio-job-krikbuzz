import { pool } from "../db/index.js";
import { broadcast } from "../realtime.js";
import { enrichCommentary } from "../services/commentaryService.js";
import { validMatch } from "./matchController.js";

const ADJACENT_BUCKETS = {
  "0-5": ["6-10"],
  "6-10": ["0-5", "11+"],
  "11+": ["6-10"],
};

function bucketForRuns(totalRuns) {
  if (totalRuns <= 5) return "0-5";
  if (totalRuns <= 10) return "6-10";
  return "11+";
}

async function scoreOverPredictions(client, matchId, innings, overNum) {
  const sumResult = await client.query(
    "SELECT COALESCE(SUM(runs + extras), 0)::int AS total FROM balls WHERE match_id=$1 AND innings=$2 AND over_num=$3",
    [matchId, innings, overNum],
  );
  const actualBucket = bucketForRuns(sumResult.rows[0].total);
  const adjacent = ADJACENT_BUCKETS[actualBucket];

  await client.query(
    `UPDATE predictions
     SET points = CASE
       WHEN bucket = $4 THEN 10
       WHEN bucket = ANY($5::text[]) THEN 3
       ELSE 0
     END
     WHERE match_id=$1 AND innings=$2 AND over_num=$3`,
    [matchId, innings, overNum, actualBucket, adjacent],
  );
}

export async function deliver(matchId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const match = (
      await client.query("SELECT * FROM matches WHERE id=$1 FOR UPDATE", [
        matchId,
      ])
    ).rows[0];
    const last = Number(
      (
        await client.query(
          "SELECT COALESCE(MAX(seq),0) AS seq FROM balls WHERE match_id=$1",
          [matchId],
        )
      ).rows[0].seq,
    );
    const over = Math.floor(match.legal_balls / 6);
    const ball = (match.legal_balls % 6) + 1;
    const runs = [0, 1, 1, 2, 4, 6][Math.floor(Math.random() * 6)];
    const wicket = Math.random() < 0.04;
    const batter = ["R. Sharma", "S. Iyer", "S. Gill"][last % 3];
    const bowler = ["M. Starc", "J. Bumrah", "R. Jadeja"][last % 3];
    const result = await client.query(
      "INSERT INTO balls(match_id,seq,innings,over_num,ball_num,batter,bowler,runs,wicket,commentary) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *",
      [
        matchId,
        last + 1,
        match.innings,
        over,
        ball,
        batter,
        bowler,
        runs,
        wicket,
        null,
      ],
    );
    await client.query(
      "UPDATE matches SET runs=runs+$1,wickets=wickets+$2,legal_balls=legal_balls+1,updated_at=now() WHERE id=$3",
      [runs, wicket ? 1 : 0, matchId],
    );
    if (ball === 6) {
      await scoreOverPredictions(client, matchId, match.innings, over);
    }
    await client.query("COMMIT");
    const delivery = result.rows[0];
    broadcast(matchId, { type: "ball", ...delivery });
    if (ball === 6) {
      broadcast(matchId, { type: "leaderboard", innings: match.innings, over });
    }
    void enrichCommentary(delivery).catch((error) =>
      console.error("Commentary update failed:", error),
    );
    return delivery;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export const simulate = async (req, res) => {
  if (!(await validMatch(req.params.id, res))) return;
  res.status(201).json(await deliver(req.params.id));
};
