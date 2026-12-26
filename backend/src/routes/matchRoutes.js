import { Router } from "express";
import {
  askMatch,
  createChatMessage,
  createPrediction,
  getLeaderboard,
  listChatMessages,
  listBalls,
  listMatches,
} from "../controllers/matchController.js";
import { simulate } from "../controllers/simulationController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.get("/", listMatches);
router.get("/:id/balls", listBalls);
router.post("/:id/predictions", requireAuth, createPrediction);
router.get("/:id/leaderboard", getLeaderboard);
router.get("/:id/chat", listChatMessages);
router.post("/:id/chat", requireAuth, createChatMessage);
router.post("/:id/ask", requireAuth, askMatch);
router.post("/:id/simulate", requireRole("admin"), simulate);
export default router;
