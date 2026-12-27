
import { pool } from "../db/index.js";
import { broadcast, hasViewers } from "../realtime.js";
import {GoogleGenAI} from "@google/genai";

const client = process.env.AI_API_KEY ? new GoogleGenAI({apiKey: process.env.AI_API_KEY}):null;

function fallbackCommentary(ball) {
  if (ball.wicket) return `${ball.batter} is dismissed by ${ball.bowler}.`;
  if (ball.runs === 6) return `${ball.batter} launches ${ball.bowler} for six.`;
  if (ball.runs === 4) return `${ball.batter} finds the boundary off ${ball.bowler}.`;
  return `${ball.batter} takes ${ball.runs} run${ball.runs === 1 ? "" : "s"} off ${ball.bowler}.`;
}

export async function generateCommentary(ball) {
  if (!client) return fallbackCommentary(ball);
  const response = await client.models.generateContent({
    model: process.env.AI_MODEL || "gemini-3.8-flash",
    contents: JSON.stringify({
      batter: ball.batter,
      bowler: ball.bowler,
      runs: ball.runs,
      wicket: ball.wicket,
      over: `${ball.over_num}.${ball.ball_num}`,
    }),
    config: {
      systemInstruction:
        "You are a cricket commentator. Write exactly one concise, exciting sentence about the delivery. Use only the supplied facts. Do not invent shot types, fielders, score context, or outcomes. Return plain text only, with no quotes or labels.",
      maxOutputTokens: 60,
    },
  });

  const commentary = response.text?.trim().replace(/\s+/g, " ");
  return commentary || fallbackCommentary(ball);
}

export async function enrichCommentary(ball) {
  let commentary;
  try {
    if(!hasViewers(ball.match_id))
    {
      commentry=fallbackCommentary(ball);
    }
    else commentary = await generateCommentary(ball);
  } catch (error) {
    console.error("AI commentary failed; using fallback:", error.message);
    commentary = fallbackCommentary(ball);
  }

  await pool.query(
    "UPDATE balls SET commentary=$1 WHERE match_id=$2 AND seq=$3",
    [commentary, ball.match_id, ball.seq],
  );
  broadcast(ball.match_id, { type: "commentary", seq: ball.seq, commentary });
}
