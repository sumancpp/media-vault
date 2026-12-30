import mongoose from "mongoose";
import { File } from "../models/file.model.js";
import { withThumbnail } from "../utils/cloudinary.util.js";

/**
 * Helper to save file metadata to MongoDB.
 * If DB save fails, call the provided cleanupFn to delete the uploaded file from Cloudinary.
 */
export const saveFileWithCleanup = async (fileData, cleanupFn) => {
  try {
    const savedFile = await File.create(fileData);
    return savedFile;
  } catch (err) {
    if (typeof cleanupFn === "function") {
      try {
        await cleanupFn(fileData.publicId, fileData.resourceType);
      } catch (cleanupErr) {
        console.error("Cloudinary cleanup failed after DB error:", cleanupErr);
      }
    }
    throw err;
  }
};

// GET /api/v1/files?page=1&limit=10&type=image&search=invoice
export const listFiles = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
    const skip = (page - 1) * limit;

    const filter = {};

    // Filter by kind: image | document | video
    if (req.query.type) {
      filter.kind = req.query.type;
    }

    // Search by originalName (case-insensitive)
    if (req.query.search) {
      filter.originalName = { $regex: req.query.search.trim(), $options: "i" };
    }

    // In Level 4, we'll also filter by req.user.id (owner)

    const [files, total] = await Promise.all([
      File.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      File.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        items: files.map(withThumbnail),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/files/:id
export const getFileById = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Return 400 (not 500) for invalid MongoDB ObjectId like /files/abc
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: {
          code: "INVALID_ID",
          message: "Invalid file ID format.",
        },
      });
    }

    const file = await File.findById(id);

    if (!file) {
      return res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "File not found.",
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: withThumbnail(file),
    });
  } catch (err) {
    next(err);
  }
};