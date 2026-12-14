import { Router } from 'express';
import { sessionController } from '../controller/session.controller';
import { authenticate } from '../../../middlewares/authenticate';

const router = Router();

router.use(authenticate);

router.get('/:sessionId', sessionController.getSessions);
router.post('/', sessionController.createSession);
router.put('/:sessionId', sessionController.updateSession);
router.delete('/:sessionId', sessionController.deleteSession);
router.get('/:sessionId/attendance', sessionController.getAttendance);
router.patch('/:sessionId/attendance/bulk', sessionController.bulkAttendanceAction);
router.post("/:sessionId/attendance/ensure", sessionController.ensureAttendance);
router.put("/:sessionId/attendance/:userClassId", sessionController.updateAttendance);
router.delete("/:sessionId/attendance/:userClassId", sessionController.deleteAttendance);
router.get('/:sessionId/contents', sessionController.getContents);
router.get('/:sessionId/contents/:contentId/task-results', sessionController.getTaskResult);
router.post('/:sessionId/contents/:contentId/task-results/ensure', sessionController.ensureTaskResult);
router.delete('/:sessionId/contents/:contentId/task-results', sessionController.deleteTaskResults);
router.delete('/:sessionId/contents/:contentId/task-results/:userClassId', sessionController.deleteTaskResult);

export default router;