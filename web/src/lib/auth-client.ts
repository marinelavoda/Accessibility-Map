// The browser side of Better Auth: used by the sign-in / sign-up forms and the sign-out button.
// It talks to /api/auth/... on the same site, so it needs no settings.
// usernameClient adds signIn.username and isUsernameAvailable; inferAdditionalFields tells the
// browser about our extra sign-up fields (first and last name). See src/server/auth.ts.

import { inferAdditionalFields, usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [
    usernameClient(),
    inferAdditionalFields({ user: { firstName: { type: "string", required: false }, lastName: { type: "string", required: false } } }),
  ],
});
