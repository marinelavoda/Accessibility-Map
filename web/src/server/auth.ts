// Better Auth setup: who you are (authentication).
// What you may do (authorization) is decided by requireRole() in ./require-role.ts.
//
// Settings come from environment variables:
//   locally   -> web/.dev.vars (never committed; copy .dev.vars.example)
//   live      -> `wrangler secret put <NAME>` (secrets) and "vars" in wrangler.jsonc
//
// The database binding only exists while a request is being handled, so the auth
// object is created inside each request by getAuth() instead of once at startup.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { username } from "better-auth/plugins/username";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { fullName, nameProblem, usernameProblem, USERNAME_MAX, USERNAME_MIN } from "@/lib/username";
import { hashPassword, verifyPassword } from "./password";

export function getAuth() {
  const { env } = getCloudflareContext();
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), {
      provider: "sqlite",
      usePlural: true, // our tables are "users", "sessions", ... (see schema.ts)
      schema,
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      // Lighter hashing that fits the Workers free plan; see ./password.ts.
      password: { hash: hashPassword, verify: verifyPassword },
    },
    // "Sign in with Google" switches on once both Google settings exist.
    socialProviders:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
        : {},
    user: {
      additionalFields: {
        // input: false = a person can't choose their own role or deletion date when signing up.
        role: { type: "string", defaultValue: "user", input: false },
        deletedAt: { type: "date", required: false, input: false },
        // Asked on sign-up; empty for Google sign-ins until "Complete your profile" (/account/complete).
        firstName: { type: "string", required: false, input: true },
        lastName: { type: "string", required: false, input: true },
      },
    },
    // Usernames (stored lower case, unique) and signing in with username OR email.
    // The rules are ours (src/lib/username.ts), so the form and the server agree.
    plugins: [
      username({
        minUsernameLength: USERNAME_MIN,
        maxUsernameLength: USERNAME_MAX,
        usernameValidator: (value) => usernameProblem(value) === null,
      }),
    ],
    hooks: {
      // Email sign-up must come with a valid first name, last name and username: the form checks,
      // but anyone can call /api/auth/sign-up/email directly, so the server checks again here.
      // It also writes "First Last" into `name`, which the dashboard shows.
      before: createAuthMiddleware(async (ctx) => {
        // The library's own "update my account" endpoint would skip these checks: profile changes
        // go through /account/complete instead, and usernames can't be changed for now.
        if (ctx.path === "/update-user") {
          const body = (ctx.body ?? {}) as Record<string, unknown>;
          for (const field of ["username", "displayUsername", "firstName", "lastName", "name"]) {
            if (field in body) throw new APIError("BAD_REQUEST", { message: "This can't be changed here." });
          }
          return;
        }
        if (ctx.path !== "/sign-up/email") return;
        const body = (ctx.body ?? {}) as Record<string, unknown>;
        const first = String(body.firstName ?? "");
        const last = String(body.lastName ?? "");
        const problem = nameProblem(first) ?? nameProblem(last) ?? usernameProblem(String(body.username ?? ""));
        if (problem) throw new APIError("BAD_REQUEST", { message: problem });
        return { context: { ...ctx, body: { ...body, firstName: first.trim(), lastName: last.trim(), name: fullName(first, last) } } };
      }),
    },
    advanced: {
      // Same kind of IDs as the rest of the database (schema.ts conventions).
      database: { generateId: () => crypto.randomUUID() },
    },
    telemetry: { enabled: false },
  });
}

export function isGoogleSignInEnabled(): boolean {
  const { env } = getCloudflareContext();
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}
