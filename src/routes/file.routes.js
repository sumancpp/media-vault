
import express from "express";
import {
  uploadSingleImage,
  validateImageContent,
  uploadMultipleImages,
  validateMultipleImagesContent,
  uploadProfileFiles,
  validateProfileContent,
  uploadDocument as uploadDocumentMiddleware,
  validateDocumentContent,
  uploadVideo as uploadVideoMiddleware,
  validateVideoContent,
  uploadReplaceFile,
  validateReplaceFileContent,
} from "../middleware/upload.middleware.js";

import { requireAuth } from "../middleware/auth.middleware.js";
import {
  listFiles,
  getFileById,
  uploadImage,
  uploadImages,
  uploadProfile,
  uploadDocument,
  uploadVideo,
  replaceFile,
  deleteFile,
} from "../controllers/file.controller.js";

const router = express.Router();

router.use(requireAuth);

// Helper for multer errors
const handleMulterError = (err, res, fieldHint = "file") => {
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      success: false,
      error: {
        code: "LIMIT_FILE_SIZE",
        message: "File too large.",
      },
    });
  }
  if (err.code === "LIMIT_FILE_COUNT") {
    return res.status(400).json({
      success: false,
      error: {
        code: "LIMIT_FILE_COUNT",
        message: "Too many files uploaded. Maximum allowed is 5.",
      },
    });
  }
  if (err.code === "LIMIT_UNEXPECTED_FILE") {
    return res.status(400).json({
      success: false,
      error: {
        code: "INVALID_FIELD_NAME",
        message: `Unexpected field name or too many files. Expected field: '${fieldHint}'.`,
      },
    });
  }
  return res.status(err.statusCode || 400).json({
    success: false,
    error: {
      code: err.code || "UPLOAD_ERROR",
      message: err.message,
    },
  });
};

// POST /api/v1/files/image (Level 1)
router.post(
  "/image",
  (req, res, next) => {
    uploadSingleImage(req, res, (err) => {
      if (err) return handleMulterError(err, res, "file");
      next();
    });
  },
  validateImageContent,
  uploadImage
);

// POST /api/v1/files/images (Level 2 - Multiple images with rollback support)
router.post(
  "/images",
  (req, res, next) => {
    uploadMultipleImages(req, res, (err) => {
      if (err) return handleMulterError(err, res, "files");
      next();
    });
  },
  validateMultipleImagesContent,
  uploadImages
);

// POST /api/v1/files/profile (Level 2 - Avatar + Resume)
router.post(
  "/profile",
  (req, res, next) => {
    uploadProfileFiles(req, res, (err) => {
      if (err) return handleMulterError(err, res, "avatar, resume");
      next();
    });
  },
  validateProfileContent,
  uploadProfile
);

// POST /api/v1/files/document (Level 2 - Single document)
router.post(
  "/document",
  (req, res, next) => {
    uploadDocumentMiddleware(req, res, (err) => {
      if (err) return handleMulterError(err, res, "file");
      next();
    });
  },
  validateDocumentContent,
  uploadDocument
);

// POST /api/v1/files/video (Level 2 - Single video with disk temp cleanup)
router.post(
  "/video",
  (req, res, next) => {
    uploadVideoMiddleware(req, res, (err) => {
      if (err) return handleMulterError(err, res, "file");
      next();
    });
  },
  validateVideoContent,
  uploadVideo
);

// GET /api/v1/files (Level 3 - List with pagination, filter & search)
router.get("/", listFiles);

// GET /api/v1/files/:id (Level 3 - Get one file)
router.get("/:id", getFileById);

// PUT /api/v1/files/:id (Level 3 - Replace one file)
router.put(
  "/:id",
  (req, res, next) => {
    uploadReplaceFile(req, res, (err) => {
      if (err) return handleMulterError(err, res, "file");
      next();
    });
  },
  validateReplaceFileContent,
  replaceFile
);

// DELETE /api/v1/files/:id (Level 3 - Delete one file)
router.delete("/:id", deleteFile);

export default router;
