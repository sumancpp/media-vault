import multer from "multer";
import { fileTypeFromBuffer } from "file-type";

// Allowed image MIME types
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB

// Memory storage so file stays in req.file.buffer (not saved to disk)
const storage = multer.memoryStorage();

const imageFileFilter = (req, file, cb) => {
  if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
    const err = new Error("Only JPG, PNG, and WEBP images are allowed");
    err.statusCode = 415;
    err.code = "UNSUPPORTED_MEDIA_TYPE";
    return cb(err, false);
  }
  cb(null, true);
};

export const uploadSingleImage = multer({
  storage,
  limits: {
    fileSize: MAX_IMAGE_SIZE,
    files: 1,
  },
  fileFilter: imageFileFilter,
}).single("file");

// Check real file content using magic bytes (not trusting client Content-Type)
export const validateImageContent = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: {
          code: "NO_FILE",
          message: "No file uploaded. Please attach an image in the 'file' field.",
        },
      });
    }

    const detectedType = await fileTypeFromBuffer(req.file.buffer);

    if (!detectedType || !ALLOWED_IMAGE_TYPES.includes(detectedType.mime)) {
      return res.status(415).json({
        success: false,
        error: {
          code: "INVALID_FILE_CONTENT",
          message: "File content does not match a valid JPG, PNG, or WEBP image.",
        },
      });
    }

    // Attach verified MIME type for next handler/controller
    req.file.detectedMime = detectedType.mime;
    next();
  } catch (err) {
    next(err);
  }
};