import cookieParser from "cookie-parser";
import express from "express";
import http from "http";
import { WebSocketServer } from "ws";
import { deliver } from "./controllers/simulationController.js";
import { validateCookie } from "./middleware/auth.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { registerWebSocket } from "./realtime.js";
import authRoutes from "./routes/authRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";

const app = express();

app.use(express.json());
app.use(cookieParser());
app.use((req, res, next) => {
  res.setHeader(
    "Access-Control-Allow-Origin",
    process.env.FRONTEND_ORIGIN || "http://localhost:3000",
  );
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Cookie",
  );
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(validateCookie);

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use(errorHandler);

setInterval(() => deliver("demo").catch(console.error), 3000);

const server = http.createServer(app);
const webSocketServer = new WebSocketServer({ server, path: "/ws" });
webSocketServer.on("connection", (ws, req) => {
  registerWebSocket(ws, req).catch(() => ws.close());
});

server.listen(
  Number(process.env.PORT || process.env.BACKEND_PORT || 4000),
  () => {
    console.log("Krikbuzz backend listening");
  },
);
