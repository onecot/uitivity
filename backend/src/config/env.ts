import dotenv from "dotenv";
import { z } from "zod";

// Jest defines its own isolated values before loading modules. Loading the
// developer .env on top could accidentally point tests at the deployed database.
if (process.env.NODE_ENV !== "test") {
  dotenv.config();
}

/**
 * Everything the API needs to boot. Anything not listed here is not
 * configurable on purpose: no feature flags, no hidden defaults.
 */
const corsOriginSchema = z
  .string()
  .url("CORS_ORIGIN must be a valid URL")
  .refine((value) => new URL(value).origin === value, {
    message: "CORS_ORIGIN must be an exact origin without a path or trailing slash",
  });

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().max(65535).default(3000),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    // Required: the server must refuse to boot rather than sign with a weak or
    // missing secret. Token lifetime and bcrypt cost live in config/auth.ts.
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    // The Vercel origin. Local development relies on the Vite proxy instead.
    CORS_ORIGIN: corsOriginSchema.optional(),
    // PEM contents or an absolute/relative path to the managed MySQL CA bundle.
    DATABASE_SSL_CA: z.string().min(1, "DATABASE_SSL_CA cannot be empty").optional(),
  })
  .superRefine((value, context) => {
    if (value.NODE_ENV === "production" && !value.CORS_ORIGIN) {
      context.addIssue({
        code: "custom",
        path: ["CORS_ORIGIN"],
        message: "CORS_ORIGIN is required in production",
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:");
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
