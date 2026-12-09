import { z } from "zod";
import { config } from "dotenv";
import { resolve } from "path";

loadEnvFile();

const envSchema = z.object({
  WEB_BASE_URL: z.string().url(),
  API_BASE_URL: z.string().url(),
  PORT: z.string().optional().default("8091"),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(1),
  AUTH_COOKIE_SAMESITE: z.enum(["lax", "none"]).optional().default("lax"),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().min(1).optional().default("redis://localhost:6379"),
  AI_MODEL: z.string().min(1).optional().default("llama3.1:8b"),
  AI_EMBEDDING_MODEL: z.string().min(1).optional().default("nomic-embed-text"),
  AI_BASE_URL: z.string().url().optional(),
  AI_PROVIDER: z.enum(["ollama", "openai"]).optional().default("ollama"),
  AI_OPENAI_API_KEY: z.string().optional(),
  AI_WEB_SEARCH: z.enum(["native", "tool", "none"]).optional(),
  AI_NATIVE_SEARCH_MODELS: z.string().optional().default("gpt-5.5"),
  AI_PRICE_JSON: z.string().optional(),
  AI_USER_DAILY_USD: z.coerce.number().nonnegative().optional().default(2),
  AI_WORKSPACE_DAILY_USD: z.coerce.number().nonnegative().optional().default(5),
  SEARXNG_BASE_URL: z.string().url().optional(),
  SEARXNG_TIMEOUT_MS: z.coerce.number().int().positive().optional().default(8000),
  SEARXNG_MAX_RESULTS: z.coerce.number().int().positive().optional().default(5),
  SEARXNG_MAX_SNIPPET_CHARS: z.coerce.number().int().positive().optional().default(500),
  SEARXNG_MAX_QUERY_CHARS: z.coerce.number().int().positive().optional().default(400),
  AGENT_MAX_WEB_SEARCH_CALLS: z.coerce.number().int().positive().optional().default(3),
  MCP_SERVER_URL: z.string().url().optional(),
  AGENT_MAX_ITERATIONS: z.coerce.number().int().positive().optional().default(8),
  AGENT_MAX_DURATION_MS: z.coerce
    .number()
    .int()
    .positive()
    .optional()
    .default(120_000),
  AGENT_MAX_TOKENS: z.coerce.number().int().positive().optional().default(8000),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .optional()
    .default("development"),
  TODEX_DEV_LOGIN: z
    .string()
    .optional()
    .transform((value) => value?.toLowerCase() === "true"),
  TODEX_DEV_PASSWORD: z.string().optional(),
  TODEX_ALLOWED_EMAILS: z.string().optional().default(""),
});

const parsedEnv = envSchema.parse(process.env);
assertTodexAiConfig(parsedEnv);
assertDevLoginConfig(parsedEnv);
assertProductionConfig(parsedEnv);

export const env = {
  nodeEnv: parsedEnv.NODE_ENV,
  web: {
    baseUrl: parsedEnv.WEB_BASE_URL,
  },
  api: {
    baseUrl: parsedEnv.API_BASE_URL,
  },
  port: parsedEnv.PORT,
  google: {
    clientId: parsedEnv.GOOGLE_CLIENT_ID,
    clientSecret: parsedEnv.GOOGLE_CLIENT_SECRET,
  },
  auth: {
    secret: parsedEnv.BETTER_AUTH_SECRET,
    cookieSameSite: parsedEnv.AUTH_COOKIE_SAMESITE,
    devLogin: parsedEnv.TODEX_DEV_LOGIN === true,
    devPassword: parsedEnv.TODEX_DEV_PASSWORD ?? "",
    allowedEmails: parseAllowedEmails(parsedEnv.TODEX_ALLOWED_EMAILS),
  },
  db: {
    connectionString: parsedEnv.DATABASE_URL,
  },
  redis: {
    url: parsedEnv.REDIS_URL,
  },
  ai: {
    model: parsedEnv.AI_MODEL,
    embeddingModel: parsedEnv.AI_EMBEDDING_MODEL,
    baseUrl: resolveAiBaseUrl(parsedEnv),
    provider: parsedEnv.AI_PROVIDER,
    openaiApiKey: parsedEnv.AI_OPENAI_API_KEY ?? "",
    webSearch: parsedEnv.AI_WEB_SEARCH,
    nativeSearchModels: parsedEnv.AI_NATIVE_SEARCH_MODELS,
    priceJson: parsedEnv.AI_PRICE_JSON,
    userDailyUsd: parsedEnv.AI_USER_DAILY_USD,
    workspaceDailyUsd: parsedEnv.AI_WORKSPACE_DAILY_USD,
    searxngBaseUrl: parsedEnv.SEARXNG_BASE_URL,
    searxngTimeoutMs: parsedEnv.SEARXNG_TIMEOUT_MS,
    searxngMaxResults: parsedEnv.SEARXNG_MAX_RESULTS,
    searxngMaxSnippetChars: parsedEnv.SEARXNG_MAX_SNIPPET_CHARS,
    searxngMaxQueryChars: parsedEnv.SEARXNG_MAX_QUERY_CHARS,
    maxWebSearchCalls: parsedEnv.AGENT_MAX_WEB_SEARCH_CALLS,
    mcpServerUrl: parsedEnv.MCP_SERVER_URL,
  },
  agent: {
    maxIterations: parsedEnv.AGENT_MAX_ITERATIONS,
    maxDurationMs: parsedEnv.AGENT_MAX_DURATION_MS,
    maxTokens: parsedEnv.AGENT_MAX_TOKENS,
  },
};

function parseAllowedEmails(value: string) {
  return new Set(
    value
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter((email) => email.length > 0),
  );
}

function resolveAiBaseUrl(parsed: z.infer<typeof envSchema>): string {
  return parsed.AI_BASE_URL ?? "http://localhost:11434/v1";
}

export function assertTodexAiConfig(parsed: {
  AI_PROVIDER: "ollama" | "openai";
  AI_OPENAI_API_KEY?: string;
  AI_WEB_SEARCH?: "native" | "tool" | "none";
  SEARXNG_BASE_URL?: string;
}): void {
  if (parsed.AI_PROVIDER === "openai" && !parsed.AI_OPENAI_API_KEY?.trim()) {
    throw new Error("AI_OPENAI_API_KEY is required when AI_PROVIDER=openai");
  }
  if (parsed.AI_WEB_SEARCH === "native" && parsed.AI_PROVIDER !== "openai") {
    throw new Error("AI_WEB_SEARCH=native requires AI_PROVIDER=openai");
  }
  if (parsed.AI_WEB_SEARCH === "tool" && parsed.AI_PROVIDER !== "ollama") {
    throw new Error("AI_WEB_SEARCH=tool requires AI_PROVIDER=ollama");
  }
  if (parsed.AI_WEB_SEARCH === "tool" && !parsed.SEARXNG_BASE_URL) {
    throw new Error("SEARXNG_BASE_URL is required when AI_WEB_SEARCH=tool");
  }
}

export function assertProductionConfig(parsed: {
  NODE_ENV: "development" | "production" | "test";
  BETTER_AUTH_SECRET: string;
  API_BASE_URL: string;
  WEB_BASE_URL: string;
  TODEX_ALLOWED_EMAILS: string;
  DATABASE_URL: string;
  AUTH_COOKIE_SAMESITE: "lax" | "none";
}): void {
  if (parsed.NODE_ENV !== "production") return;
  const secret = parsed.BETTER_AUTH_SECRET;
  if (
    secret.length < 32 ||
    secret.includes("replace-with") ||
    secret.includes("your_random")
  ) {
    throw new Error(
      'BETTER_AUTH_SECRET must be at least 32 characters and must not include "replace-with" or "your_random"',
    );
  }
  if (!parsed.API_BASE_URL.startsWith("https://")) {
    throw new Error("API_BASE_URL must start with https://");
  }
  if (!parsed.WEB_BASE_URL.startsWith("https://")) {
    throw new Error("WEB_BASE_URL must start with https://");
  }
  if (parseAllowedEmails(parsed.TODEX_ALLOWED_EMAILS).size === 0) {
    throw new Error("TODEX_ALLOWED_EMAILS must list at least one address");
  }
  if (parsed.DATABASE_URL.includes(":password@")) {
    throw new Error('DATABASE_URL must not include ":password@"');
  }
  if (parsed.AUTH_COOKIE_SAMESITE === "none") {
    console.warn(
      "AUTH_COOKIE_SAMESITE=none leaves the Origin check as the only CSRF defense. Prefer one registrable domain and lax.",
    );
  }
}

export function assertDevLoginConfig(parsed: {
  NODE_ENV: "development" | "production" | "test";
  TODEX_DEV_LOGIN?: boolean;
  TODEX_DEV_PASSWORD?: string;
}): void {
  if (!parsed.TODEX_DEV_LOGIN) return;
  if (parsed.NODE_ENV === "production") {
    throw new Error("TODEX_DEV_LOGIN must not be enabled in production");
  }
  if ((parsed.TODEX_DEV_PASSWORD ?? "").length < 8) {
    throw new Error("TODEX_DEV_PASSWORD (8+ chars) is required when TODEX_DEV_LOGIN=true");
  }
}

function loadEnvFile(): void {
  const nodeEnv = process.env.NODE_ENV || "development";
  const envFileName =
    nodeEnv === "production" ? ".env.production" : ".env.local";
  const path = resolve(process.cwd(), envFileName);
  config({ path });
}
