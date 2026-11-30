import { randomBytes } from "node:crypto";
import { put } from "@vercel/blob";
import { z } from "zod";
import { ApiError } from "../middlewares/error-handler.ts";

/** Image uploads for event covers, club logos and avatars. */

const MAX_BYTES = 4 * 1024 * 1024;

const EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

type ImageContentType = keyof typeof EXTENSIONS;

export const uploadQuerySchema = z.object({
  purpose: z.enum(["covers", "avatars", "logos"]).default("covers"),
  filename: z.string().trim().max(255).optional(),
});

export type UploadQuery = z.infer<typeof uploadQuerySchema>;

export type UploadResult = {
  url: string;
  pathname: string;
  contentType: string;
  size: number;
};

function isImageContentType(value: string): value is ImageContentType {
  return Object.hasOwn(EXTENSIONS, value);
}

/** Keeps the original name readable in the URL: ascii, lowercase, hyphenated. */
function sanitiseName(filename: string | undefined): string {
  const base = (filename ?? "").split(/[\\/]/).pop() ?? "";
  const slug = base
    .replace(/\.[^.]+$/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  return slug || "image";
}

export async function uploadImage(input: {
  bytes: unknown;
  contentType: string;
  query: UploadQuery;
}): Promise<UploadResult> {
  const contentType = input.contentType.split(";")[0]?.trim().toLowerCase() ?? "";

  if (!isImageContentType(contentType)) {
    throw new ApiError(
      400,
      "UPLOAD_INVALID_TYPE",
      "Content-Type must be image/jpeg, image/png or image/webp",
    );
  }

  if (!Buffer.isBuffer(input.bytes)) {
    throw new ApiError(400, "UPLOAD_INVALID_TYPE", "Request body must be the raw image");
  }

  if (input.bytes.length === 0) {
    throw new ApiError(400, "UPLOAD_EMPTY", "The uploaded file is empty");
  }

  if (input.bytes.length > MAX_BYTES) {
    throw new ApiError(413, "UPLOAD_TOO_LARGE", "Image must be 4 MB or smaller");
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    throw new ApiError(503, "UPLOAD_NOT_CONFIGURED", "Image storage is not configured");
  }

  const pathname = [
    input.query.purpose,
    String(new Date().getFullYear()),
    `${randomBytes(6).toString("hex")}-${sanitiseName(input.query.filename)}.${EXTENSIONS[contentType]}`,
  ].join("/");

  const blob = await put(pathname, input.bytes, {
    access: "public",
    addRandomSuffix: false,
    contentType,
    token,
  });

  return {
    url: blob.url,
    pathname: blob.pathname,
    contentType,
    size: input.bytes.length,
  };
}
