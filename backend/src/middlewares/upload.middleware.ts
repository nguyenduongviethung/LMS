import multer from "multer";
import { RequestHandler } from "express";
import { BadRequestError } from "../common/errors/BadRequestError";

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

export const parseFileUpload: RequestHandler = (req, res, next) => {
  upload.single("file")(req, res, error => {
    if (error instanceof multer.MulterError) {
      next(new BadRequestError(
        error.code === "LIMIT_FILE_SIZE" ? "FILE.TOO_LARGE" : "FILE.UPLOAD_INVALID",
      ));
      return;
    }
    if (error) {
      next(error);
      return;
    }
    next();
  });
};

export const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      callback(new BadRequestError("USER.INVALID_AVATAR"));
      return;
    }
    callback(null, true);
  },
});

export const parseAvatarUpload: RequestHandler = (req, res, next) => {
  avatarUpload.single("avatar")(req, res, error => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      next(new BadRequestError("USER.AVATAR_TOO_LARGE"));
      return;
    }
    if (error) {
      next(error);
      return;
    }
    next();
  });
};
