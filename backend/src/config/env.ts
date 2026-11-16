import "dotenv/config";
import { z } from "zod";

/**
 * Everything the API needs to boot. Anything not listed here is not
 * configurable on purpose: no feature flags, no hidden defaults.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().max(65535).default(3000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  // Required: the server must refuse to boot rather than sign with a weak or
  // missing secret. Token lifetime and bcrypt cost live in config/auth.ts.
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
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
