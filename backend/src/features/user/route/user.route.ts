import { Router } from "express";
import { userController } from "../controller/user.controller";
import { authenticate } from "../../../middlewares/authenticate";
import { parseAvatarUpload } from "../../../middlewares/upload.middleware";

const router = Router();

router.use(authenticate);

router.get("/", userController.getUsers);
router.get("/export", userController.exportUsers);
router.get("/organizations", userController.getOrganizations);
router.patch("/bulk/status", userController.bulkUpdateStatus);
router.patch("/bulk/delete", userController.bulkDeleteUsers);
router.post("/me/avatar", parseAvatarUpload, userController.uploadAvatar);
router.delete("/me/avatar", userController.deleteAvatar);
router.post("/:userId/avatar", parseAvatarUpload, userController.uploadAvatar);
router.delete("/:userId/avatar", userController.deleteAvatar);
router.get("/:userId/avatar", userController.getAvatar);
router.patch("/me/password", userController.changePassword);
router.get("/:userId", userController.getDetailUser);
router.get("/:userId/classes", userController.getClasses);
router.post("/", userController.createUser);
router.put("/:userId", userController.updateUser);
router.patch("/:userId/status", userController.updateStatus);
router.delete("/:userId", userController.deleteUser);

export default router;
