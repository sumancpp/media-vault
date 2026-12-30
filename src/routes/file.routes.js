import express from "express";
import {
  uploadSingleImage,
  validateImageContent,
} from "../middleware/upload.middleware.js";

const router = express.Router();

// POST /api/v1/files/image
router.post(
  "/image",
  (req, res, next) => {
    uploadSingleImage(req, res, (err) => {
      if (err) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({
            success: false,
            error: {
              code: "LIMIT_FILE_SIZE",
              message: "File too large. Maximum allowed size is 5 MB.",
            },
          });
        }
        if (err.code === "LIMIT_UNEXPECTED_FILE") {
          return res.status(400).json({
            success: false,
            error: {
              code: "INVALID_FIELD_NAME",
              message: "Unexpected field name. Use 'file' as the field name.",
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
      }
      next();
    });
  },
  validateImageContent,
  (req, res) => {
    // Temporary response until Mehfooz adds Cloudinary streaming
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

export default router;