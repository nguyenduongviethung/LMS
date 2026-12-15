import { Router } from "express";
import { classController } from "../controller/class.controller";
import { authenticate } from "../../../middlewares/authenticate";

const router = Router();

router.use(authenticate);

router.get("/", classController.getClasses);
router.get("/directory", classController.getClassDirectory);
router.get("/teacher-options", classController.getTeacherOptions);
router.get("/assistant-options", classController.getAssistantOptions);
router.get("/export", classController.exportClasses);
router.patch("/bulk/status", classController.bulkUpdateStatus);
router.patch("/bulk/delete", classController.bulkDeleteClasses);
router.get("/:classId/teachers", classController.getTeachers);
router.get("/:classId/teacher-assistants", classController.getTeacherAssistants);
router.get("/:classId/students", classController.getStudents);
router.get("/:classId/reviews", classController.getReviews);
router.get("/:classId/reviews/export", classController.exportReviews);
router.post("/:classId/schedules", classController.createSchedule);
router.put("/:classId/schedules/:scheduleId", classController.updateSchedule);
router.delete("/:classId/schedules/:scheduleId", classController.deleteSchedule);
router.get("/:classId", classController.getDetailClass);
router.get("/:classId/sessions/export", classController.exportSessions);
router.patch("/:classId/sessions/bulk/delete", classController.bulkDeleteSessions);
router.get("/:classId/sessions", classController.getSessions);
router.post("/", classController.createClass);
router.put("/:classId", classController.updateClass);
router.delete("/:classId", classController.deleteClass);

export default router;