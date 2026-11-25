import type { RequestHandler } from "express";
import { ApiError } from "../middlewares/error-handler.ts";
import { uploadImage, type UploadQuery } from "../services/upload.service.ts";

/** POST /api/v1/uploads */
export const uploadImageHandler: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }

  const data = await uploadImage({
    bytes: req.body,
    contentType: req.get("content-type") ?? "",
    query: req.query as unknown as UploadQuery,
  });

  res.status(201).json({ data });
};
