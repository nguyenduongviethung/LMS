import { Router } from "express";
import { authenticate } from "../../../middlewares/authenticate";
import { chatbotController } from "../controller/chatbot.controller";

const router = Router();

router.post("/sessions/:sessionId/chat", authenticate, chatbotController.streamSessionChat);

export default router;
