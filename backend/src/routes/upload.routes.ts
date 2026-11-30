import express, { Router, type RequestHandler } from "express";
import { uploadImageHandler } from "../controllers/upload.controller.ts";
import { authenticate } from "../middlewares/auth.ts";
import { ApiError } from "../middlewares/error-handler.ts";
import { validate } from "../middlewares/validate.ts";
import { uploadQuerySchema } from "../services/upload.service.ts";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const rawImage = express.raw({ type: IMAGE_TYPES, limit: "4mb" });

/**
 * Body-parser answers an oversized body with its own error, which the shared
 * error handler would turn into a generic 500. Map it to the API code instead.
 */
const readRawImage: RequestHandler = (req, res, next) => {
  rawImage(req, res, (error?: unknown) => {
    if (error) {
      const status = (error as { status?: number }).status;
      next(
        status === 413
          ? new ApiError(413, "UPLOAD_TOO_LARGE", "Image must be 4 MB or smaller")
          : error,
      );
      return;
    }
    next();
  });
};

/** `/uploads` — raw image body, any signed-in account. */
export const uploadRouter = Router();

uploadRouter.post(
  "/",
  authenticate,
  validate({ query: uploadQuerySchema }),
  readRawImage,
  uploadImageHandler,
);
