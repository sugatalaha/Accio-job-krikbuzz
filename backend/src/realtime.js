import { pool } from "./db/index.js";

const clients = new Map();

export const hasViewers=(matchId)=>
{
  return (clients.get(matchId)?.size || 0)>0;
}

export const broadcast = (matchId, message) => {
  for (const client of clients.get(matchId) || []) {
    if (client.readyState === 1) client.send(JSON.stringify(message));
  }
};

export const registerWebSocket = async (ws, req) => {
  // Live score replay is public; authenticated actions remain protected by REST.

  const params = new URL(req.url, "http://localhost");
  const matchId = params.searchParams.get("matchId") || "demo";
  const since = Number(params.searchParams.get("since") || 0);
  if (!clients.has(matchId)) clients.set(matchId, new Set());
  clients.get(matchId).add(ws);
  const result = await pool.query(
    "SELECT * FROM balls WHERE match_id=$1 AND seq>$2 ORDER BY seq",
    [matchId, since],
  );
  for (const ball of result.rows)
    ws.send(JSON.stringify({ type: "ball", ...ball }));
  ws.on("close", () => clients.get(matchId)?.delete(ws));
};
