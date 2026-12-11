// A person deleting their own account (decisions.md: "Account deletion: personal data wiped,
// approved contributions kept"). The calling server action runs requireRole("user") first.
//
// The users row stays, so submissions and assessments keep a valid link, but everything that
// identifies the person goes: name and email are replaced, and their sign-ins (password,
// Google link) and sessions are deleted, which signs them out everywhere.

import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, changeLog, sessions, users, verifications } from "@/db/schema";
import type { CurrentUser } from "./require-role";

/** A reason the account can't be deleted; its message is shown on the page. */
export class AccountError extends Error {}

const LAST_ADMIN = "You're the only admin. Make someone else admin first, so MOTIVAȚIE can still manage the app.";

export async function deleteOwnAccount(user: CurrentUser): Promise<void> {
  const db = getDb();
  const now = new Date();

  // Safety check, repeated inside the batch below: the last admin can't leave.
  const otherAdmins = sql`(SELECT count(*) FROM users WHERE role = 'admin' AND deleted_at IS NULL AND id <> ${user.id})`;
  const stillDeletable = sql`(SELECT 1 FROM users WHERE id = ${user.id} AND deleted_at IS NULL
    AND (role <> 'admin' OR ${otherAdmins} > 0))`;
  if (user.role === "admin") {
    const [row] = await db.all<{ n: number }>(sql`SELECT ${otherAdmins} AS n`);
    if (!row || row.n === 0) throw new AccountError(LAST_ADMIN);
  }

  try {
    await db.batch([
      // The log row goes first and acts as the guard: its table_name is only found while the
      // account may still be deleted; otherwise it's NULL, the NOT NULL rule fails, and D1
      // cancels the whole batch. It records THAT the account was deleted, not the name or
      // email (that would keep the very data being wiped).
      db.insert(changeLog).values({
        tableName: sql`(SELECT 'users' WHERE EXISTS ${stillDeletable})`,
        recordId: user.id,
        action: "update",
        oldRow: { role: user.role },
        newRow: { role: "user", deleted_at: now.getTime(), personal_data: "removed" },
        changedBy: user.id,
        changedAt: now,
      }),
      db
        .update(users)
        .set({
          name: "Cont șters",
          email: `deleted-${user.id}@deleted.invalid`, // unique and can never receive mail
          emailVerified: false,
          image: null,
          firstName: null,
          lastName: null,
          username: null, // frees the username; nothing public points to it
          displayUsername: null,
          role: "user", // a deleted account never counts as staff
          deletedAt: now,
          updatedAt: now,
        })
        .where(and(eq(users.id, user.id), isNull(users.deletedAt))),
      db.delete(sessions).where(eq(sessions.userId, user.id)),
      db.delete(accounts).where(eq(accounts.userId, user.id)),
      db.delete(verifications).where(eq(verifications.identifier, user.email)),
    ]);
  } catch (error) {
    const text = String(error instanceof Error ? `${error.message} ${error.cause ?? ""}` : error);
    if (/constraint/i.test(text)) throw new AccountError(LAST_ADMIN); // the guard stopped it
    throw error;
  }
}
