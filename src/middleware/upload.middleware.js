import multer from "multer";
import { fileTypeFromBuffer } from "file-type";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_PDF_TYPES = ["application/pdf"];

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024; // 10 MB

const storage = multer.memoryStorage();

// --- Level 1: Single Image ---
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
  limits: { fileSize: MAX_IMAGE_SIZE, files: 1 },
  fileFilter: imageFileFilter,
}).single("file");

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

    req.file.detectedMime = detectedType.mime;
    next();
  } catch (err) {
    next(err);
  }
};

// --- Level 2: Multiple Images (up to 5) ---
export const uploadMultipleImages = multer({
  storage,
  limits: { fileSize: MAX_IMAGE_SIZE, files: 5 },
  fileFilter: imageFileFilter,
}).array("files", 5);

export const validateMultipleImagesContent = async (req, res, next) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: "NO_FILES",
          message: "No files uploaded. Please attach 1 to 5 images in the 'files' field.",
        },
      });
    }

    // Validate every file's real magic bytes before proceeding
    for (const file of req.files) {
      const detectedType = await fileTypeFromBuffer(file.buffer);
      if (!detectedType || !ALLOWED_IMAGE_TYPES.includes(detectedType.mime)) {
        return res.status(415).json({
          success: false,
          error: {
            code: "INVALID_FILE_CONTENT",
            message: `Invalid image content in '${file.originalname}'. Only JPG, PNG, and WEBP are allowed.`,
          },
        });
      }
      file.detectedMime = detectedType.mime;
    }

    next();
  } catch (err) {
    next(err);
  }
};

// --- Level 2: Profile Form (avatar + resume) ---
const profileFileFilter = (req, file, cb) => {
  if (file.fieldname === "avatar") {
    if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
      const err = new Error("Avatar must be a JPG, PNG, or WEBP image");
      err.statusCode = 415;
      err.code = "UNSUPPORTED_MEDIA_TYPE";
      return cb(err, false);
    }
    return cb(null, true);
  }

  if (file.fieldname === "resume") {
    if (!ALLOWED_PDF_TYPES.includes(file.mimetype)) {
      const err = new Error("Resume must be a PDF file");
      err.statusCode = 415;
      err.code = "UNSUPPORTED_MEDIA_TYPE";
      return cb(err, false);
    }
    return cb(null, true);
  }

  const err = new Error("Unexpected field name. Use 'avatar' and 'resume'.");
  err.statusCode = 400;
  err.code = "INVALID_FIELD_NAME";
  return cb(err, false);
};

export const uploadProfileFiles = multer({
  storage,
  limits: { fileSize: MAX_DOCUMENT_SIZE }, // Enforce 5 MB for avatar manually in validator
  fileFilter: profileFileFilter,
}).fields([
  { name: "avatar", maxCount: 1 },
  { name: "resume", maxCount: 1 },
]);

export const validateProfileContent = async (req, res, next) => {
  try {
    const avatar = req.files?.avatar?.[0];
    const resume = req.files?.resume?.[0];

    if (!avatar || !resume) {
      return res.status(400).json({
        success: false,
        error: {
          code: "MISSING_PROFILE_FILES",
          message: "Both 'avatar' (image) and 'resume' (PDF) files are required.",
        },
      });
    }

    if (avatar.size > MAX_IMAGE_SIZE) {
      return res.status(413).json({
        success: false,
        error: {
          code: "LIMIT_FILE_SIZE",
          message: "Avatar too large. Maximum allowed size is 5 MB.",
        },
      });
    }

    const avatarType = await fileTypeFromBuffer(avatar.buffer);
    if (!avatarType || !ALLOWED_IMAGE_TYPES.includes(avatarType.mime)) {
      return res.status(415).json({
        success: false,
        error: {
          code: "INVALID_FILE_CONTENT",
          message: "Avatar content does not match a valid JPG, PNG, or WEBP image.",
        },
      });
    }

    const resumeType = await fileTypeFromBuffer(resume.buffer);
    if (!resumeType || !ALLOWED_PDF_TYPES.includes(resumeType.mime)) {
      return res.status(415).json({
        success: false,
        error: {
          code: "INVALID_FILE_CONTENT",
          message: "Resume content does not match a valid PDF document.",
        },
      });
    }

    avatar.detectedMime = avatarType.mime;
    resume.detectedMime = resumeType.mime;
    next();
  } catch (err) {
    next(err);
  }
};