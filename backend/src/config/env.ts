import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

/**
 * Single, validated source of environment configuration.
 * Nothing else in the app reads `process.env` directly, so a missing/invalid
 * variable fails loudly at boot instead of mysteriously at runtime.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),

  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().min(1),

  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),

  // Optional: set to the parent domain in production so the refresh cookie is
  // shared across both dashboards' subdomains.
  COOKIE_DOMAIN: z.string().optional(),

  // AI Daily Digest background job.
  DIGEST_ENABLED: z.enum(["true", "false"]).default("true").transform((v) => v === "true"),
  DIGEST_INTERVAL_MINUTES: z.coerce.number().int().min(1).default(1440), // daily
  DIGEST_LOOKBACK_HOURS: z.coerce.number().int().min(1).default(24),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "❌ Invalid environment variables:\n",
    JSON.stringify(parsed.error.issues, null, 2)
  );
  process.exit(1);
}

export const env = parsed.data;
