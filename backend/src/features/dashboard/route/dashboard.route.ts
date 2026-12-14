import { Router } from "express";
import { authenticate } from "../../../middlewares/authenticate";
import { dashboardController } from "../controller/dashboard.controller";

const router = Router();

router.use(authenticate);
router.get("/overview", dashboardController.getOverview);

export default router;
