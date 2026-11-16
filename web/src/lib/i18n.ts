// Dashboard texts in Romanian. The English text is the key, so a string that is not translated
// yet simply shows in English instead of breaking. Criteria, questions, answer options and
// categories are not here: they are stored bilingual in the database ({"ro": …, "en": …}) and
// read with pick(). No imports, so the tests can load this file directly.

export type Lang = "ro" | "en";

/** MOTIVAȚIE staff see Romanian unless they switch. */
export const DEFAULT_LANG: Lang = "ro";

/** The cookie that remembers the choice (one year). */
export const LANG_COOKIE = "lang";

export function toLang(value: string | undefined | null): Lang {
  return value === "en" ? "en" : DEFAULT_LANG;
}

/** A label stored in the database as {"ro": …, "en": …}. Falls back to English. */
export function pick(lang: Lang, label: { ro?: string; en: string }): string {
  return (lang === "ro" && label.ro) || label.en;
}

/**
 * Nouns that get counted ("3 places"): Romanian singular and plural.
 * Romanian puts "de" between the number and the noun from 20 up: "20 de locuri".
 */
const RO_NOUNS: Record<string, [string, string]> = {
  place: ["loc", "locuri"],
  "hidden place": ["loc ascuns", "locuri ascunse"],
  submission: ["evaluare", "evaluări"],
  day: ["zi", "zile"],
  photo: ["fotografie", "fotografii"],
  minute: ["minut", "minute"],
  hour: ["oră", "ore"],
  account: ["cont", "conturi"],
  change: ["modificare", "modificări"],
};

/** "1 place", "2 places" / "1 loc", "2 locuri", "20 de locuri". */
export function countNoun(lang: Lang, n: number, noun: string): string {
  if (lang === "en" || !RO_NOUNS[noun]) return `${n} ${noun}${n === 1 ? "" : "s"}`;
  const [one, many] = RO_NOUNS[noun];
  if (n === 1) return `1 ${one}`;
  const de = n % 100 === 0 || n % 100 >= 20 ? " de" : "";
  return `${n}${de} ${many}`;
}

/** English text -> Romanian. Keep the keys exactly as written in the pages. */
const RO: Record<string, string> = {
  // --- Shared ---
  "Harta Accesibilității": "Harta Accesibilității",
  "Staff dashboard": "Panoul echipei",
  "Public map": "Harta publică",
  "Show or hide the menu": "Arată sau ascunde meniul",
  "Sign out": "Deconectare",
  Language: "Limba",
  user: "utilizator",
  reviewer: "verificator",
  admin: "administrator",
  Accessible: "Accesibil",
  "Partially accessible": "Parțial accesibil",
  Inaccessible: "Inaccesibil",
  "Not yet rated": "Neevaluat încă",
  "Not applicable": "Nu se aplică",
  Update: "Actualizare",
  "First assessment": "Prima evaluare",
  Approved: "Aprobată",
  Rejected: "Respinsă",
  "Waiting for review": "În așteptare",
  "by {name} on {date}": "de {name}, {date}",
  History: "Istoric",
  Level: "Nivel",
  Notes: "Note",
  Name: "Nume",
  Category: "Categorie",
  Status: "Stare",
  Source: "Sursă",
  OpenStreetMap: "OpenStreetMap",
  "Added by admin": "Adăugat de administrator",
  "Added by an admin": "Adăugat de un administrator",
  "just now": "chiar acum",
  "{time} ago": "acum {time}",
  "on {date}": "la {date}",

  // --- Menu ---
  Overview: "Prezentare generală",
  "Review queue": "Evaluări de verificat",
  Places: "Locuri",
  "Users & roles": "Utilizatori și roluri",
  "Change history": "Istoricul modificărilor",
  "Export data": "Export de date",

  // --- Sign-in / sign-up ---
  "Sign in": "Autentificare",
  "Create an account": "Creează un cont",
  "Harta Accesibilității — staff dashboard": "Harta Accesibilității — panoul echipei",
  Email: "E-mail",
  Password: "Parolă",
  "At least 10 characters.": "Cel puțin 10 caractere.",
  "Create account": "Creează contul",
  "Continue with Google": "Continuă cu Google",
  "Already have an account?": "Ai deja un cont?",
  "No account yet?": "Nu ai cont încă?",
  "Create one": "Creează unul",
  "Something went wrong. Please try again.": "Ceva nu a mers. Încearcă din nou.",

  // --- No access ---
  "You don't have access to this page": "Nu ai acces la această pagină",
  "You're signed in as {email} with the role “{role}”.": "Ești autentificat(ă) ca {email}, cu rolul „{role}”.",
  "The dashboard is for MOTIVAȚIE reviewers and admins. If you work with MOTIVAȚIE, ask an admin to give your account the right role.":
    "Panoul este pentru verificatorii și administratorii MOTIVAȚIE. Dacă lucrezi cu MOTIVAȚIE, roagă un administrator să îți dea rolul potrivit.",
  "Back to the dashboard": "Înapoi la panou",
  "Go to the public map": "Mergi la harta publică",

  // --- Overview ---
  "Welcome, {name}.": "Bun venit, {name}.",
  "Needs attention": "Necesită atenție",
  "Nothing waiting for review: all caught up ✓": "Nimic de verificat: totul este la zi ✓",
  "{submissions} waiting for review": "{submissions} în așteptare",
  "Waiting over {days} days.": "Așteaptă de peste {days} de zile.",
  "Oldest waiting since today": "Cea mai veche: de azi",
  "Oldest waiting {days}": "Cea mai veche așteaptă de {days}",
  "(since {date})": "(din {date})",
  "Review now": "Verifică acum",
  Coverage: "Acoperire",
  "Places shown in the app.": "Locurile afișate în aplicație.",
  of: "din",
  "rated ({percent}%)": "evaluate ({percent}%)",
  "last verified over {months} months ago": "verificate ultima dată acum peste {months} de luni",
  Also: "De asemenea,",
  ", not counted above.": ", nenumărate mai sus.",
  "This week": "Săptămâna aceasta",
  "The last {days} days.": "Ultimele {days} zile.",
  "Submissions received": "Evaluări primite",
  "Submissions decided": "Evaluări decise",
  "Decided by you": "Decise de tine",

  // --- Review queue ---
  "Approved and published on the map.": "Aprobată și publicată pe hartă.",
  "Approved. The place stays “Not yet rated” until the publishing rule is met.":
    "Aprobată. Locul rămâne „Neevaluat încă” până se îndeplinește regula de publicare.",
  "Approved. The answers are saved, but the place stays “Not yet rated” until the publishing rule is met.":
    "Aprobată. Răspunsurile sunt salvate, dar locul rămâne „Neevaluat încă” până se îndeplinește regula de publicare.",
  "Rejected. Nothing was published.": "Respinsă. Nu s-a publicat nimic.",
  "The queue is empty now.": "Coada este goală acum.",
  "{submissions} waiting, oldest first.": "{submissions} în așteptare, cele mai vechi primele.",
  Place: "Loc",
  Type: "Tip",
  "Suggested level": "Nivel sugerat",
  "Submitted by": "Trimisă de",
  Submitted: "Trimisă la",
  "Opened by": "Deschisă de",
  "Nothing to review.": "Nimic de verificat.",
  "Recently decided": "Decise recent",

  // --- One submission ---
  "Previous submission: done": "Evaluarea anterioară: gata",
  "This is the next one in the queue.": "Aceasta este următoarea din coadă.",
  "On the map now: {level}": "Pe hartă acum: {level}",
  "Another reviewer has this open": "Un alt verificator are această evaluare deschisă",
  "Opened by {name} {ago}. Check with them before you decide.":
    "Deschisă de {name} {ago}. Vorbește cu persoana respectivă înainte să decizi.",
  "{status} by {name} on {date}": "{status} de {name}, {date}",
  " (with corrections)": " (cu corecturi)",
  "Reason: {reason}": "Motiv: {reason}",
  Mandatory: "Obligatoriu",
  Corrected: "Corectat",
  "Submitted (you can correct it)": "Trimis (poți corecta)",
  "Saved answers": "Răspunsuri salvate",
  "(submitted)": "(trimis)",
  "(published)": "(publicat)",
  "No photos.": "Fără fotografii.",
  "{photos} — viewing photos comes with photo storage (R2).":
    "{photos} — vizualizarea fotografiilor vine odată cu stocarea foto (R2).",
  "Published now": "Publicat acum",
  "Level only: {level}": "Doar nivelul: {level}",
  "Not assessed yet.": "Neevaluat încă.",
  "Kept from the current assessment on approval (not part of this submission): {n} other criteria.":
    "Păstrate din evaluarea curentă la aprobare (nu fac parte din această trimitere): {n} alte criterii.",
  "Suggested level (rules)": "Nivel sugerat (reguli)",
  "Because: {reasons}.": "Motiv: {reasons}.",
  "Before your corrections: {level}.": "Înainte de corecturile tale: {level}.",
  Approve: "Aprobă",
  "You have the final say on the level.": "Tu decizi nivelul final.",
  " (suggested)": " (sugerat)",
  "Your corrections are saved with the approval.": "Corecturile tale se salvează odată cu aprobarea.",
  "Approving…": "Se aprobă…",
  Reject: "Respinge",
  "Nothing is published. The reason is saved for the contributor.":
    "Nu se publică nimic. Motivul se salvează pentru contribuitor.",
  "Reason (required)": "Motiv (obligatoriu)",
  "Not rejected": "Nu s-a respins",
  "Rejecting…": "Se respinge…",
  "{name}: main answer": "{name}: răspunsul principal",
  "Choose the level to publish.": "Alege nivelul de publicat.",
  "The answers couldn't be read. Reload the page and try again.":
    "Răspunsurile nu au putut fi citite. Reîncarcă pagina și încearcă din nou.",
  // Errors thrown in src/server/review.ts
  "This submission doesn't exist.": "Această evaluare nu există.",
  "Write a reason: the contributor will see it.": "Scrie un motiv: contribuitorul îl va vedea.",
  "The reason can be at most 1000 characters.": "Motivul poate avea cel mult 1000 de caractere.",
  "The note can be at most 1000 characters.": "Nota poate avea cel mult 1000 de caractere.",
  "This place no longer exists.": "Acest loc nu mai există.",
  "This place's assessment changed since you opened the page (an approval or another edit). Reload the page and check.":
    "Evaluarea acestui loc s-a schimbat de când ai deschis pagina (o aprobare sau altă modificare). Reîncarcă pagina și verifică.",
  "Nothing changed: no answer or level is different from what's published.":
    "Nimic nu s-a schimbat: niciun răspuns sau nivel nu diferă de ce este publicat.",

  // --- Scoring rules (keys are SUGGESTION_LABELS in src/lib/scoring.ts) ---
  "another barrier on the way to the entrance": "o altă barieră pe drumul spre intrare",
  "stairs or a curb and no ramp": "scări sau bordură și fără rampă",
  "the way to the entrance isn't accessible": "drumul spre intrare nu este accesibil",
  "narrow entrance doors": "uși de intrare înguste",
  "the interior isn't accessible": "interiorul nu este accesibil",
  "no adapted toilet": "fără toaletă adaptată",
  "no elevator": "fără lift",
  "narrow interior doors": "uși interioare înguste",
  "no accessible checkout counter": "fără ghișeu sau casă accesibilă",
  "No designated parking": "Fără parcare rezervată",
  "Ramp makes the entrance passable — check the photo": "Rampa face intrarea accesibilă — verifică fotografia",
  "Answers contradict each other": "Răspunsurile se contrazic",
  "“Other” barrier — read the notes": "Barieră „Altele” — citește notele",
  "Ramp with metal wheel tracks": "Rampă cu șine metalice",
  "Not enough to publish: the place stays “Not yet rated” after approval":
    "Insuficient pentru publicare: locul rămâne „Neevaluat încă” după aprobare",

  // --- Places list (keys for the filters are in src/lib/place-filters.ts) ---
  "Every place, including hidden ones.": "Toate locurile, inclusiv cele ascunse.",
  "Add a missing place": "Adaugă un loc lipsă",
  "Search and filter places": "Caută și filtrează locuri",
  "Search by name or address": "Caută după nume sau adresă",
  "e.g. farmacia, or stefan cel mare 83 (diacritics optional)": "ex. farmacia, sau stefan cel mare 83 (diacriticele sunt opționale)",
  "All categories": "Toate categoriile",
  "Level on the map": "Nivel pe hartă",
  "Any level": "Orice nivel",
  "Any status": "Orice stare",
  "Last verified": "Ultima verificare",
  "Any time": "Oricând",
  "Sort by": "Sortează după",
  Search: "Caută",
  "Clear filters": "Șterge filtrele",
  "No places match.": "Niciun loc nu corespunde.",
  "There are only {total} matching places; this page is past the end.":
    "Există doar {total} locuri care corespund; această pagină este după sfârșit.",
  "Showing {first}–{last} of {places}{match}.": "Se afișează {first}–{last} din {places}{match}.",
  " that match": " care corespund",
  Active: "Activ",
  Hidden: "Ascuns",
  "Gone from OSM": "Dispărut din OSM",
  "Previous page": "Pagina anterioară",
  "Page {page} of {last}": "Pagina {page} din {last}",
  "Next page": "Pagina următoare",
  "Place deleted. The change history keeps a record of it.": "Loc șters. Istoricul modificărilor păstrează o înregistrare.",
  Pages: "Pagini",
  "Shown in the app": "Afișat în aplicație",
  "Gone from OpenStreetMap": "Dispărut din OpenStreetMap",
  "Over 24 months ago": "Acum peste 24 de luni",
  "Longest since last verified": "Cele mai demult verificate",
  "Name (A–Z)": "Nume (A–Z)",
  "Recently added": "Adăugate recent",
};

/**
 * t("Review now") -> "Verifică acum"; t("Welcome, {name}.", { name }) fills the placeholders.
 * t.n(3, "place") -> "3 places" / "3 locuri". t.pick(label) reads a bilingual database label.
 */
export function makeT(lang: Lang) {
  const t = (text: string, vars?: Record<string, string | number>) => {
    let out = lang === "ro" ? (RO[text] ?? text) : text;
    if (vars) for (const [key, value] of Object.entries(vars)) out = out.replaceAll(`{${key}}`, String(value));
    return out;
  };
  return Object.assign(t, {
    lang,
    n: (count: number, noun: string) => countNoun(lang, count, noun),
    pick: (label: { ro?: string; en: string }) => pick(lang, label),
  });
}

export type T = ReturnType<typeof makeT>;
