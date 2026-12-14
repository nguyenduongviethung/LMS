import { Router } from "express";
import { contentController } from "../controller/content.controller";
import { authenticate } from "../../../middlewares/authenticate";

const router = Router();

router.use(authenticate);

router.post("/", contentController.createContent);
router.post("/:contentId/files", contentController.addContentFile);
router.delete("/:contentId/files/:fileId", contentController.deleteContentFile);
router.put("/:contentId", contentController.updateContent);
router.put("/:contentId/students/:studentId/task-result", contentController.updateTaskResult);

export default router;