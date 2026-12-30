import mongoose from "mongoose";
import { File } from "../models/file.model.js";
import cloudinary from "../config/cloudinary.js";
import { withThumbnail } from "../utils/cloudinary.util.js";

const uploadBuffer = async (buffer, options) => {
    try {
        return await new Promise((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
                options,
                (error, result) => {
                    if (error) return reject(error);
                    resolve(result);
                }
            );

            uploadStream.end(buffer);
        });
    } catch (error) {
        error.statusCode = 502;
        error.code = "CLOUDINARY_UPLOAD_FAILED";
        throw error;
    }
};

const deleteCloudinaryAsset = (publicId, resourceType) =>
    new Promise((resolve, reject) => {
        cloudinary.uploader.destroy(
            publicId,
            { resource_type: resourceType },
            (error, result) => {
                if (error) return reject(error);
                resolve(result);
            }
        );
    });

const saveFileWithCleanup = async (fileData, cleanupFn) => {
    try {
        return await File.create(fileData);
    } catch (error) {
        try {
            await cleanupFn(fileData.publicId, fileData.resourceType);
        } catch (cleanupError) {
            console.error("Cloudinary cleanup failed after DB error:", cleanupError);
        }
        throw error;
    }
};

const uploadAndSaveFiles = async (files, ownerId) => {
    const savedEntries = [];

    try {
        for (const file of files) {
            const kind = file.detectedMime === "application/pdf" ? "document" : "image";
            const resourceType = kind === "document" ? "raw" : "image";
            const result = await uploadBuffer(file.buffer, {
                folder: `media-vault/${kind}s`,
                resource_type: resourceType,
            });
            const savedFile = await saveFileWithCleanup(
                {
                    owner: ownerId,
                    originalName: file.originalname,
                    publicId: result.public_id,
                    resourceType,
                    url: result.secure_url,
                    kind,
                    mimeType: file.detectedMime,
                    size: file.size,
                },
                deleteCloudinaryAsset
            );

            savedEntries.push({ savedFile, result, resourceType });
        }

        return savedEntries.map(({ savedFile }) => savedFile);
    } catch (error) {
        const cleanupTasks = savedEntries.flatMap(({ savedFile, result, resourceType }) => [
            File.deleteOne({ _id: savedFile._id, owner: ownerId }),
            deleteCloudinaryAsset(result.public_id, resourceType),
        ]);
        const cleanupResults = await Promise.allSettled(cleanupTasks);

        for (const cleanupResult of cleanupResults) {
            if (cleanupResult.status === "rejected") {
                console.error("Upload rollback cleanup failed:", cleanupResult.reason);
            }
        }

        throw error;
    }
};

export const uploadImage = async (req, res, next) => {
    try {
        const [file] = await uploadAndSaveFiles([req.file], req.user.id);

        return res.status(201).json({
            success: true,
            data: withThumbnail(file),
        });
    } catch (error) {
        next(error);
    }
};

export const uploadImages = async (req, res, next) => {
    try {
        const files = await uploadAndSaveFiles(req.files, req.user.id);

        return res.status(201).json({
            success: true,
            data: {
                count: files.length,
                files: files.map(withThumbnail),
            },
        });
    } catch (error) {
        if (error.code === "CLOUDINARY_UPLOAD_FAILED") {
            return res.status(502).json({
                success: false,
                error: {
                    code: "UPLOAD_FAILED",
                    message: "Batch upload failed and changes were rolled back.",
                },
            });
        }
        next(error);
    }
};

export const uploadProfile = async (req, res, next) => {
    try {
        const files = await uploadAndSaveFiles(
            [req.files.avatar[0], req.files.resume[0]],
            req.user.id
        );

        return res.status(201).json({
            success: true,
            data: {
                avatar: withThumbnail(files[0]),
                resume: withThumbnail(files[1]),
            },
        });
    } catch (error) {
        if (error.code === "CLOUDINARY_UPLOAD_FAILED") {
            return res.status(502).json({
                success: false,
                error: {
                    code: "UPLOAD_FAILED",
                    message: "Profile upload failed and changes were rolled back.",
                },
            });
        }
        next(error);
    }
};

// GET /api/v1/files?page=1&limit=10&type=image&search=invoice
export const listFiles = async (req, res, next) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
        const skip = (page - 1) * limit;

        const filter = { owner: req.user.id };

        // Filter by kind: image | document | video
        if (req.query.type) {
            filter.kind = req.query.type;
        }

        // Search by originalName (case-insensitive)
        if (req.query.search) {
            filter.originalName = { $regex: req.query.search.trim(), $options: "i" };
        }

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

        const file = await File.findOne({ _id: id, owner: req.user.id });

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