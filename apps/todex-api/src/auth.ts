import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { apiKey } from "@better-auth/api-key";
import { oauthProvider } from "@better-auth/oauth-provider";
import { jwt } from "better-auth/plugins";

import { db } from "./db/client";
import {
  accounts,
  apikeys,
  jwkss,
  oauthAccessTokens,
  oauthClientAssertions,
  oauthClientResources,
  oauthClients,
  oauthConsents,
  oauthRefreshTokens,
  oauthResources,
  sessions,
  users,
  verifications,
} from "./db/auth-schema";
import { ensureOwnerWorkspace } from "./db/ensure-workspace";
import { env } from "./env/env";
import { mcpTokenPlugin } from "./mcp-token.plugin";

const isDevelopment = env.nodeEnv !== "production";
const crossSiteSession = env.api.baseUrl.startsWith("https://");

export const MCP_RESOURCE = `${env.api.baseUrl}/mcp`;

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    usePlural: true,
    schema: {
      users,
      sessions,
      accounts,
      verifications,
      jwkss,
      oauthClients,
      oauthClientResources,
      oauthClientAssertions,
      oauthResources,
      oauthAccessTokens,
      oauthRefreshTokens,
      oauthConsents,
      apikeys,
    },
  }),
  baseURL: env.api.baseUrl,
  secret: env.auth.secret,
  trustedOrigins: [env.web.baseUrl],
  basePath: "/api/auth",
  disabledPaths: ["/token"],
  advanced: {
    useSecureCookies: crossSiteSession,
    cookiePrefix: "better-auth",
    cookies: {
      session_token: {
        attributes: {
          sameSite: crossSiteSession ? "none" : "lax",
          secure: crossSiteSession,
          httpOnly: true,
        },
      },
      session_data: {
        attributes: {
          sameSite: crossSiteSession ? "none" : "lax",
          secure: crossSiteSession,
          httpOnly: true,
        },
      },
    },
  },
  // Local-only email login for seeded test users (see dev-users.ts). Sign-up stays disabled.
  emailAndPassword: { enabled: env.auth.devLogin, disableSignUp: true },
  plugins: [
    jwt(),
    oauthProvider({
      loginPage: `${env.web.baseUrl}/sign-in`,
      consentPage: `${env.web.baseUrl}/oauth/consent`,
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
      // MCP clients (Claude, Cursor) send loopback callbacks without application_type.
      clientRegistrationDefaultApplicationType: "infer",
      // Link new clients to the MCP resource so their token requests for it pass.
      clientRegistrationDefaultResources: [MCP_RESOURCE],
      grantTypes: ["authorization_code", "refresh_token"],
      resources: [MCP_RESOURCE],
      scopes: [
        "openid",
        "profile",
        "email",
        "offline_access",
        "todex:read",
        "todex:write",
      ],
    }),
    apiKey({
      defaultPrefix: "tdx_",
      requireName: true,
      enableSessionForAPIKeys: false,
      rateLimit: { enabled: false },
      keyExpiration: {
        defaultExpiresIn: 90 * 24 * 60 * 60,
      },
      permissions: {
        defaultPermissions: { mcp: ["read"] },
      },
    }),
    mcpTokenPlugin(),
  ],
  account: {
    accountLinking: {
      trustedProviders: ["google"],
    },
  },
  socialProviders: {
    google: {
      clientId: env.google.clientId,
      clientSecret: env.google.clientSecret,
      accessType: "offline",
      prompt: "select_account consent",
      scope: ["https://www.googleapis.com/auth/calendar.events"],
      ...(isDevelopment ? {} : { disableSignUp: true }),
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await ensureOwnerWorkspace(db, user.id, user.name);
        },
      },
    },
  },
});
