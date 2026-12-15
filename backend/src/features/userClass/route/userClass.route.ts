import { Router } from 'express';
import { userClassController } from '../controller/userClass.controller';
import { authenticate } from '../../../middlewares/authenticate';

const router = Router();

router.use(authenticate);

router.get('/:userClassId', userClassController.getUserClass);
router.get('/:userClassId/dashboard', userClassController.getDashboard);
router.get('/:userClassId/dashboard/export', userClassController.exportStudentDashboard);
router.post('/:userClassId/reviews', userClassController.createStudentReview);
router.put('/:userClassId/reviews/:reviewId', userClassController.updateStudentReview);
router.delete('/:userClassId/reviews/:reviewId', userClassController.deleteStudentReview);
router.get('/:userClassId/attendance', userClassController.getAttendance);
router.put('/:userClassId/sessions/:sessionId/support', userClassController.updateSessionSupport);
router.post('/', userClassController.createUserClass);
router.put('/:userClassId', userClassController.updateUserClass);
router.delete('/:userClassId', userClassController.deleteUserClass);

export default router;