import fs from "fs";
import path from "path";
import multer from "multer";
import { fileTypeFromBuffer, fileTypeFromFile } from "file-type";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_PDF_TYPES = ["application/pdf"];
const ALLOWED_DOCUMENT_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm"];

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_SIZE = 50 * 1024 * 1024; // 50 MB
const TMP_UPLOAD_DIR = path.resolve("tmp/uploads");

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

// --- Level 2: Single Document (PDF / DOCX) ---
const documentFileFilter = (req, file, cb) => {
  if (!ALLOWED_DOCUMENT_TYPES.includes(file.mimetype)) {
    const err = new Error("Only PDF and DOCX documents are allowed");
    err.statusCode = 415;
    err.code = "UNSUPPORTED_MEDIA_TYPE";
    return cb(err, false);
  }
  cb(null, true);
};

export const uploadDocument = multer({
  storage,
  limits: { fileSize: MAX_DOCUMENT_SIZE, files: 1 },
  fileFilter: documentFileFilter,
}).single("file");

export const validateDocumentContent = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: {
          code: "NO_FILE",
          message: "No file uploaded. Please attach a document in the 'file' field.",
        },
      });
    }

    const detectedType = await fileTypeFromBuffer(req.file.buffer);
    if (!detectedType || !ALLOWED_DOCUMENT_TYPES.includes(detectedType.mime)) {
      return res.status(415).json({
        success: false,
        error: {
          code: "INVALID_FILE_CONTENT",
          message: "File content does not match a valid PDF or DOCX document.",
        },
      });
    }

    req.file.detectedMime = detectedType.mime;
    next();
  } catch (err) {
    next(err);
  }
};

// --- Level 2: Single Video (MP4 / WEBM, disk storage in tmp/uploads/) ---
const videoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(TMP_UPLOAD_DIR, { recursive: true });
    cb(null, TMP_UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-${safeName}`);
  },
});

const videoFileFilter = (req, file, cb) => {
  if (!ALLOWED_VIDEO_TYPES.includes(file.mimetype)) {
    const err = new Error("Only MP4 and WEBM videos are allowed");
    err.statusCode = 415;
    err.code = "UNSUPPORTED_MEDIA_TYPE";
    return cb(err, false);
  }
  cb(null, true);
};

export const uploadVideo = multer({
  storage: videoStorage,
  limits: { fileSize: MAX_VIDEO_SIZE, files: 1 },
  fileFilter: videoFileFilter,
}).single("file");

export const validateVideoContent = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: {
          code: "NO_FILE",
          message: "No file uploaded. Please attach a video in the 'file' field.",
        },
      });
    }

    const detectedType = await fileTypeFromFile(req.file.path);
    if (!detectedType || !ALLOWED_VIDEO_TYPES.includes(detectedType.mime)) {
      await fs.promises.unlink(req.file.path).catch((err) => {
        if (err.code !== "ENOENT") {
          console.error("Failed to remove invalid temp video:", err);
        }
      });
      return res.status(415).json({
        success: false,
        error: {
          code: "INVALID_FILE_CONTENT",
          message: "File content does not match a valid MP4 or WEBM video.",
        },
      });
    }

    req.file.detectedMime = detectedType.mime;
    next();
  } catch (err) {
    if (req.file?.path) {
      await fs.promises.unlink(req.file.path).catch(() => {});
    }
    next(err);
  }
};

// --- Level 3: Replace File (image, document, or video) ---
const ALLOWED_REPLACE_TYPES = [
  ...ALLOWED_IMAGE_TYPES,
  ...ALLOWED_DOCUMENT_TYPES,
  ...ALLOWED_VIDEO_TYPES,
];

const replaceFileFilter = (req, file, cb) => {
  if (!ALLOWED_REPLACE_TYPES.includes(file.mimetype)) {
    const err = new Error(
      "Only JPG, PNG, WEBP, PDF, DOCX, MP4, and WEBM files are allowed"
    );
    err.statusCode = 415;
    err.code = "UNSUPPORTED_MEDIA_TYPE";
    return cb(err, false);
  }
  cb(null, true);
};

export const uploadReplaceFile = multer({
  storage,
  limits: { fileSize: MAX_VIDEO_SIZE, files: 1 },
  fileFilter: replaceFileFilter,
}).single("file");

export const validateReplaceFileContent = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: {
          code: "NO_FILE",
          message: "No file uploaded. Please attach a replacement file in the 'file' field.",
        },
      });
    }

    const detectedType = await fileTypeFromBuffer(req.file.buffer);
    if (!detectedType || !ALLOWED_REPLACE_TYPES.includes(detectedType.mime)) {
      return res.status(415).json({
        success: false,
        error: {
          code: "INVALID_FILE_CONTENT",
          message: "File content does not match a supported image, document, or video type.",
        },
      });
    }

    const maxSize = ALLOWED_IMAGE_TYPES.includes(detectedType.mime)
      ? MAX_IMAGE_SIZE
      : ALLOWED_DOCUMENT_TYPES.includes(detectedType.mime)
        ? MAX_DOCUMENT_SIZE
        : MAX_VIDEO_SIZE;

    if (req.file.size > maxSize) {
      return res.status(413).json({
        success: false,
        error: {
          code: "LIMIT_FILE_SIZE",
          message: `File too large. Maximum allowed size for ${detectedType.mime} is ${maxSize / (1024 * 1024)} MB.`,
        },
      });
    }

    req.file.detectedMime = detectedType.mime;
    next();
  } catch (err) {
    next(err);
  }
};