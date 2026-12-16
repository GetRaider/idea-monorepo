import { config } from "dotenv";
import { resolve } from "node:path";
import { z } from "zod";

import { MIN_PASSWORD_LENGTH } from "@repo/evolin-shared";

const localEnvPath = resolve(process.cwd(), ".env.local");
config({
  path:
    (process.env.NODE_ENV ?? "development") === "development"
      ? [localEnvPath, resolve(process.cwd(), ".env")]
      : localEnvPath,
});

const parsedEnv = z
  .object({
    PORT: z.coerce.number().int().positive().default(8092),
    DATABASE_URL: z
      .string()
      .url()
      .default("postgresql://postgres:password@localhost:5435/evolin"),
    WEB_ORIGIN: z.string().url().default("http://localhost:8081"),
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
    EVOLIN_DEV_LOGIN: z.enum(["true", "false"]).default("false"),
    EVOLIN_DEV_EMAIL: z
      .string()
      .trim()
      .toLowerCase()
      .email()
      .max(200)
      .default("dev@evolin.test"),
    EVOLIN_DEV_PASSWORD: z.string().optional(),
  })
  .parse(process.env);

const devLoginEnabled = parsedEnv.EVOLIN_DEV_LOGIN === "true";
const devPassword = parsedEnv.EVOLIN_DEV_PASSWORD ?? "";
if (devLoginEnabled && parsedEnv.NODE_ENV === "production") {
  throw new Error("EVOLIN_DEV_LOGIN must not be enabled in production.");
}
if (
  devLoginEnabled &&
  (devPassword.length < MIN_PASSWORD_LENGTH || devPassword.length > 200)
) {
  throw new Error("EVOLIN_DEV_PASSWORD must be 8–200 characters.");
}

export const env = {
  port: parsedEnv.PORT,
  databaseUrl: parsedEnv.DATABASE_URL,
  webOrigin: parsedEnv.WEB_ORIGIN,
  nodeEnv: parsedEnv.NODE_ENV,
  devAccount: devLoginEnabled
    ? { email: parsedEnv.EVOLIN_DEV_EMAIL, password: devPassword }
    : null,
};
