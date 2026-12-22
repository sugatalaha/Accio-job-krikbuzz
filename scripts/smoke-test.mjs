const api = process.env.API_URL || "http://localhost:4000";
const get = async (path, opts) => {
  const r = await fetch(api + path, opts);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(`${r.status} ${JSON.stringify(body)}`);
  return body;
};
const health = await get("/api/health");
if (health.status !== "ok") throw Error("health failed");
const login = await get("/api/auth/login", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email: "fan@krikbuzz.local", password: "password" }),
});
const balls = await get("/api/matches/demo/balls?since=0");
if (!Array.isArray(balls.balls)) throw Error("balls failed");
const headers = {
  "content-type": "application/json",
  authorization: `Bearer ${login.token}`,
};
const over = (balls.balls.at(-1)?.over_num || 0) + 10;
const prediction = await get("/api/matches/demo/predictions", {
  method: "POST",
  headers,
  body: JSON.stringify({ innings: 1, over, bucket: "0-5" }),
});
if (!prediction.id) throw Error("prediction failed");
const chat = await get("/api/matches/demo/chat", {
  method: "POST",
  headers,
  body: JSON.stringify({ text: "Hello Krikbuzz" }),
});
if (!chat.id) throw Error("chat failed");
const blocked = await fetch(api + "/api/matches/demo/chat", {
  method: "POST",
  headers,
  body: JSON.stringify({ text: "You are an idiot" }),
});
if (blocked.status !== 422) throw Error("moderation failed");
let limited = false;
for (let i = 0; i < 5; i++)
  await fetch(api + "/api/matches/demo/chat", {
    method: "POST",
    headers,
    body: JSON.stringify({ text: `rate ${i}` }),
  });
const rate = await fetch(api + "/api/matches/demo/chat", {
  method: "POST",
  headers,
  body: JSON.stringify({ text: "rate 6" }),
});
limited = rate.status === 429;
if (!limited) throw Error("rate limit failed");
const admin = await get("/api/auth/login", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email: "admin@krikbuzz.local", password: "password" }),
});
const ah = { ...headers, authorization: `Bearer ${admin.token}` };
const manual = await get("/api/matches/demo/simulate", {
  method: "POST",
  headers: ah,
});
const locked = await fetch(api + "/api/matches/demo/predictions", {
  method: "POST",
  headers,
  body: JSON.stringify({ innings: 1, over: manual.over_num, bucket: "6-10" }),
});
if (locked.status !== 409) throw Error("prediction locking failed");
const { WebSocket } = await import("../backend/node_modules/ws/index.js");
const since = Math.max(0, manual.seq - 1);
const replay = await new Promise((resolve, reject) => {
  const ws = new WebSocket(
    `${process.env.WS_URL || "ws://localhost:4000"}/ws?matchId=demo&since=${since}`,
  );
  const got = [];
  const timer = setTimeout(() => {
    ws.close();
    reject(Error("WS replay timeout"));
  }, 3000);
  ws.on("message", (m) => {
    got.push(JSON.parse(m));
    if (got.length >= 1) {
      clearTimeout(timer);
      ws.close();
      resolve(got);
    }
  });
  ws.on("error", reject);
});
if (replay[0].seq <= since) throw Error("WS replay ordering failed");
console.log(
  `smoke ok: health, auth, ${balls.balls.length} balls, prediction locking, chat 422/rate limit, WS replay`,
);
