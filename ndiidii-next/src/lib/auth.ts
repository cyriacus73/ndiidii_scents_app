import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { getDb } from '../db';
import * as schema from '../db/schema';

/**
 * Better Auth (email/password + optional Google OAuth), backed by Postgres via
 * the Drizzle adapter. `users`/`session`/`account`/`verification` live in
 * src/db/schema.ts.
 *
 * Google is wired only when GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET are set, so
 * the app runs email/password-only until the client creates the OAuth creds.
 */
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

export const auth = betterAuth({
  database: drizzleAdapter(getDb(), { provider: 'pg', schema }),
  emailAndPassword: { enabled: true },
  ...(googleClientId && googleClientSecret
    ? { socialProviders: { google: { clientId: googleClientId, clientSecret: googleClientSecret } } }
    : {}),
});
