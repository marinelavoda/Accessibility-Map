// Username and name rules, shared by the sign-up form (to explain), the sign-in library and the
// "complete your profile" page (to enforce). No imports, so tests and the browser can load it.
//
// Usernames may be shown publicly one day (e.g. a contributors list), so they're checked here:
// 3–20 characters, letters (a–z), digits, "." and "_", starting with a letter or digit;
// unique ignoring capital letters ("Ana" and "ana" are the same); some names are reserved.

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const NAME_MAX = 50;

/** Names that could be mistaken for the organisation or the staff. */
const RESERVED = [
  "admin", "administrator", "root", "system", "support", "staff", "moderator", "reviewer", "evaluator",
  "motivatie", "harta", "hartaaccesibilitatii", "anonymous", "anonim", "null", "undefined", "deleted", "sters",
];

/** What's stored and compared: no spaces around, lower case. */
export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

/** Null if the username is fine, otherwise an English message (a key into src/lib/i18n.ts). */
export function usernameProblem(value: string): string | null {
  const u = normalizeUsername(value);
  if (u.length < USERNAME_MIN || u.length > USERNAME_MAX) return "The username must be 3 to 20 characters long.";
  if (!/^[a-z0-9][a-z0-9._]*$/.test(u)) {
    return "The username can only contain letters without diacritics, digits, “.” and “_”, and must start with a letter or digit.";
  }
  if (RESERVED.includes(u.replace(/[._]/g, ""))) return "This username isn't available. Choose another one.";
  return null;
}

/** Null if a first or last name is fine, otherwise an English message. */
export function nameProblem(value: string): string | null {
  const n = value.trim();
  if (n.length === 0) return "Write your first and last name.";
  if (n.length > NAME_MAX) return "A name can be at most 50 characters.";
  return null;
}

/** "Ana Popescu": what goes in the users.name column (used by the dashboard). */
export function fullName(firstName: string, lastName: string): string {
  return `${firstName.trim()} ${lastName.trim()}`;
}
