import { Router } from "express";
import userRoute from "../features/user/route/user.route";
import authenticationRoute from "../features/authentication/route/authentication.route";
import classRoute from "../features/class/route/class.route";
import userClassRoute from "../features/userClass/route/userClass.route";
import sessionRoute from "../features/session/route/session.route";
import contentRoute from "../features/content/route/content.route";
import sessionContentRoute from "../features/sessionContent/route/sessionContent.route";
import fileRoute from "../features/file/route/file.route";
import dashboardRoute from "../features/dashboard/route/dashboard.route";
import chatbotRoute from "../features/chatbot/route/chatbot.route";

const router = Router();

router.use("/users", userRoute);
router.use("/auth", authenticationRoute);
router.use("/classes", classRoute);
router.use(chatbotRoute);
router.use("/sessions", sessionRoute);
router.use("/contents", contentRoute)
router.use("/session-contents", sessionContentRoute);
router.use("/user-classes", userClassRoute);
router.use("/files", fileRoute);
router.use("/dashboard", dashboardRoute);

export default router;
