import { Router } from 'express';
import { sessionContentController } from '../controller/sessionContent.controller';
import { authenticate } from '../../../middlewares/authenticate';

const router = Router();

router.use(authenticate);

router.post('/', sessionContentController.createSessionContent);
router.put('/:sessionId/order', sessionContentController.reorderSessionContents);
router.delete('/:sessionId/:contentId', sessionContentController.deleteSessionContent);

export default router;