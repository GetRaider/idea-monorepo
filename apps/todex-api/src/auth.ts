import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { apiKey } from "@better-auth/api-key";
import { oauthProvider } from "@better-auth/oauth-provider";
import { jwt } from "better-auth/plugins";
import { and, eq, inArray } from "drizzle-orm";

import { ImageDataUrlSchema } from "@repo/api/todex";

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
import { workspaceMembers, workspaces } from "./db/schema";
import { env } from "./env/env";
import { mcpTokenPlugin } from "./mcp-token.plugin";

const secureCookies = env.api.baseUrl.startsWith("https://");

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
  onAPIError: {
    errorURL: `${env.web.baseUrl}/sign-in/restricted`,
  },
  disabledPaths: ["/token"],
  advanced: {
    useSecureCookies: secureCookies,
    cookiePrefix: "better-auth",
    cookies: {
      session_token: {
        attributes: {
          sameSite: env.auth.cookieSameSite,
          secure: secureCookies,
          httpOnly: true,
        },
      },
      session_data: {
        attributes: {
          sameSite: env.auth.cookieSameSite,
          secure: secureCookies,
          httpOnly: true,
        },
      },
    },
  },
  // Sign-up stays off while Todex is in development. Email login is for accounts that already exist.
  emailAndPassword: { enabled: true, disableSignUp: true },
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
    encryptOAuthTokens: true,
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
    },
  },
  user: {
    deleteUser: {
      enabled: true,
      beforeDelete: async (user) => {
        await db
          .delete(workspaces)
          .where(
            inArray(
              workspaces.id,
              db
                .select({ id: workspaceMembers.workspaceId })
                .from(workspaceMembers)
                .where(
                  and(
                    eq(workspaceMembers.userId, user.id),
                    eq(workspaceMembers.role, "owner"),
                  ),
                ),
            ),
          );
      },
    },
  },
  databaseHooks: {
    user: {
      update: {
        before: async (user) => {
          assertProfileImage(user.image);
        },
      },
      create: {
        before: async (user) => {
          assertAllowedEmail(user.email);
        },
        after: async (user) => {
          await ensureOwnerWorkspace(db, user.id, user.name);
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const [row] = await db
            .select({ email: users.email })
            .from(users)
            .where(eq(users.id, session.userId))
            .limit(1);
          assertAllowedEmail(row?.email);
        },
      },
    },
  },
});

/** A photo is a small data URL, or the address Google gave at sign-in. */
function assertProfileImage(image: unknown) {
  if (typeof image !== "string" || image.startsWith("https://")) return;
  if (ImageDataUrlSchema.safeParse(image).success) return;
  throw new APIError("BAD_REQUEST", { message: "This photo is too large." });
}

function assertAllowedEmail(email: string | null | undefined) {
  const normalized = email?.trim().toLowerCase() ?? "";
  if (env.auth.allowedEmails.has(normalized)) return;
  throw new APIError("FORBIDDEN", {
    code: "access_restricted",
    message: "This account is not allowed to sign in.",
  });
}
