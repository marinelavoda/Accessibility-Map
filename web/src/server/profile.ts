// "Complete your profile": first name, last name and username for accounts that don't have them
// yet (made before usernames existed, or through Google). Only ever called from the page's server
// action, AFTER requireRole("user"), with the signed-in person.
//
// One batch with its change_log row (hard rules 4 and 5). The username is set only while it's still
// empty (it can't be changed here), and the database's unique rule refuses one that's taken.

import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { changeLog, users } from "@/db/schema";
import { fullName, nameProblem, normalizeUsername, usernameProblem } from "@/lib/username";
import type { CurrentUser } from "./require-role";

export class ProfileError extends Error {}

export async function completeProfile(user: CurrentUser, input: { firstName: string; lastName: string; username: string }) {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const problem = nameProblem(firstName) ?? nameProblem(lastName) ?? (user.username ? null : usernameProblem(input.username));
  if (problem) throw new ProfileError(problem);

  const db = getDb();
  const now = new Date();
  const name = fullName(firstName, lastName);
  const setUsername = user.username ? {} : { username: normalizeUsername(input.username), displayUsername: input.username.trim() };

  try {
    await db.batch([
      db
        .update(users)
        .set({ firstName, lastName, name, ...setUsername, updatedAt: now })
        // A username is only ever filled in once here, never replaced.
        .where(user.username ? eq(users.id, user.id) : and(eq(users.id, user.id), isNull(users.username))),
      db.insert(changeLog).values({
        tableName: "users",
        recordId: user.id,
        action: "update",
        // Only which fields were filled in, not their values (personal data stays in one place).
        oldRow: { profile: "incomplete" },
        newRow: { profile: "completed", fields: ["first_name", "last_name", ...(user.username ? [] : ["username"])] },
        changedBy: user.id,
        changedAt: now,
      }),
    ]);
  } catch (error) {
    if (/unique|constraint/i.test(String(error instanceof Error ? `${error.message} ${error.cause ?? ""}` : error))) {
      throw new ProfileError("This username is already taken. Choose another one.");
    }
    throw error;
  }
}
