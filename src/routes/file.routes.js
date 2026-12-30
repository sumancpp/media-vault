import express from "express";
import {
  uploadSingleImage,
  validateImageContent,
  uploadMultipleImages,
  validateMultipleImagesContent,
  uploadProfileFiles,
  validateProfileContent,
} from "../middleware/upload.middleware.js";

import { listFiles, getFileById } from "../controllers/file.controller.js";

import { requireAuth } from "../middleware/auth.middleware.js";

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
  (req, res) => {
    return res.status(201).json({
      success: true,
      data: {
        originalName: req.file.originalname,
        detectedMime: req.file.detectedMime,
        size: req.file.size,
        message: "Image validated successfully (ready for Cloudinary upload)",
      },
    });
  }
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
  async (req, res) => {
    const uploadedPublicIds = []; // Mehfooz will push Cloudinary public_id here

    try {
      const results = req.files.map((file) => ({
        originalName: file.originalname,
        detectedMime: file.detectedMime,
        size: file.size,
      }));

      return res.status(201).json({
        success: true,
        data: {
          count: results.length,
          files: results,
          message: "All images validated successfully (ready for Cloudinary batch upload)",
        },
      });
    } catch (err) {
      // Batch rollback: if any upload fails, delete already uploaded files
      if (uploadedPublicIds.length > 0) {
        // TODO (with Mehfooz's Cloudinary service):
        // await Promise.allSettled(uploadedPublicIds.map((id) => deleteFromCloudinary(id)));
      }
      return res.status(502).json({
        success: false,
        error: {
          code: "UPLOAD_FAILED",
          message: "Batch upload failed and changes were rolled back.",
        },
      });
    }
  }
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
  (req, res) => {
    const avatar = req.files.avatar[0];
    const resume = req.files.resume[0];

    return res.status(201).json({
      success: true,
      data: {
        avatar: {
          originalName: avatar.originalname,
          detectedMime: avatar.detectedMime,
          size: avatar.size,
        },
        resume: {
          originalName: resume.originalname,
          detectedMime: resume.detectedMime,
          size: resume.size,
        },
        message: "Profile files validated successfully (ready for Cloudinary upload)",
      },
    });
  }
);

// GET /api/v1/files (Level 3 - List with pagination, filter & search)
router.get("/", listFiles);

// GET /api/v1/files/:id (Level 3 - Get one file)
router.get("/:id", getFileById);

export default router;