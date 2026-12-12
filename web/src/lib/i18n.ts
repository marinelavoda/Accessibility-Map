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
  result: ["rezultat", "rezultate"],
  criterion: ["criteriu", "criterii"],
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

  // --- One place ---
  "Saved.": "Salvat.",
  "Hidden. The place no longer appears in the app; everything about it is kept.":
    "Ascuns. Locul nu mai apare în aplicație; totul despre el se păstrează.",
  "The place appears in the app again.": "Locul apare din nou în aplicație.",
  "Saved. The new assessment is published on the map.": "Salvat. Noua evaluare este publicată pe hartă.",
  "Saved. The answers are kept, but the level isn't shown on the map until the publishing rule is met (see Edit accessibility).":
    "Salvat. Răspunsurile se păstrează, dar nivelul nu apare pe hartă până se îndeplinește regula de publicare (vezi Editează accesibilitatea).",
  "Someone changed this place at the same time. Check it and try again.":
    "Altcineva a modificat acest loc în același timp. Verifică și încearcă din nou.",
  "On the map: {level}": "Pe hartă: {level}",
  "Edit details": "Editează detaliile",
  "Edit accessibility": "Editează accesibilitatea",
  "Show in the app again": "Arată din nou în aplicație",
  "Hide from the app": "Ascunde din aplicație",
  Details: "Detalii",
  "Other names": "Alte denumiri",
  Location: "Locație",
  "Change history for this place": "Istoricul modificărilor pentru acest loc",
  "Published assessment": "Evaluarea publicată",
  "No approved assessment yet.": "Nicio evaluare aprobată încă.",
  "Verified {date}. Levels change by approving a submission{edit}.":
    "Verificat la {date}. Nivelurile se schimbă prin aprobarea unei evaluări trimise{edit}.",
  ", or with Edit accessibility": " sau prin Editează accesibilitatea",
  Submissions: "Evaluări trimise",
  "Nobody has submitted an assessment of this place yet.": "Nimeni nu a trimis încă o evaluare pentru acest loc.",
  Delete: "Șterge",
  "Delete place…": "Șterge locul…",
  "Delete {name} for good? Use this only for a place added by mistake. The change history keeps a record of it.":
    "Ștergi definitiv {name}? Folosește asta doar pentru un loc adăugat din greșeală. Istoricul modificărilor păstrează o înregistrare.",
  "Deleting…": "Se șterge…",
  "Yes, delete it": "Da, șterge-l",
  Cancel: "Anulează",
  "This place has assessments, so it can't be deleted. Hide it instead: its history is kept.":
    "Acest loc are evaluări, deci nu poate fi șters. Ascunde-l în schimb: istoricul se păstrează.",
  "Someone changed this place since you opened it. Reload the page to see the latest version.":
    "Altcineva a modificat acest loc de când l-ai deschis. Reîncarcă pagina ca să vezi ultima versiune.",

  // --- Add / edit a place ---
  "Only for places that aren't on the list yet. It appears in the app right away as “Not yet rated”, so people can assess it.":
    "Doar pentru locuri care nu sunt încă în listă. Apare imediat în aplicație ca „Neevaluat încă”, ca oamenii să îl poată evalua.",
  "Edit place": "Editează locul",
  "Find the location": "Găsește locația",
  "Search OpenStreetMap for an address or place name in Chișinău, then pick the right result. It fills in the location and address below.":
    "Caută în OpenStreetMap o adresă sau un nume de loc din Chișinău, apoi alege rezultatul potrivit. Completează locația și adresa de mai jos.",
  "e.g. Ștefan cel Mare 83": "ex. Ștefan cel Mare 83",
  "Searching…": "Se caută…",
  Find: "Găsește",
  "Search results": "Rezultatele căutării",
  "This place comes from OpenStreetMap. If its name or location is wrong there too, consider fixing it on openstreetmap.org as well, so everyone's maps get the correction.":
    "Acest loc provine din OpenStreetMap. Dacă numele sau locația sunt greșite și acolo, corectează-le și pe openstreetmap.org, ca toate hărțile să primească corectura.",
  "Other names (optional)": "Alte denumiri (opțional)",
  "One per line: old names, names in Russian, what people call it. Search finds these too.":
    "Câte una pe rând: denumiri vechi, în rusă, cum îi spun oamenii. Căutarea le găsește și pe acestea.",
  "Choose a category": "Alege o categorie",
  Latitude: "Latitudine",
  Longitude: "Longitudine",
  "Check this location on OpenStreetMap (opens in a new tab)": "Verifică această locație pe OpenStreetMap (se deschide într-o filă nouă)",
  "Address (optional)": "Adresă (opțional)",
  "Is it one of these?": "Este unul dintre acestea?",
  "These places are already within about 100 m. If yours is one of them, open it instead of adding it again.":
    "Aceste locuri sunt deja la circa 100 m. Dacă al tău este unul dintre ele, deschide-l în loc să îl adaugi din nou.",
  "It's a different place. Add it.": "Este un loc diferit. Adaugă-l.",
  "Saving…": "Se salvează…",
  "Save changes": "Salvează modificările",
  "Add place": "Adaugă locul",
  "Type at least 3 characters.": "Scrie cel puțin 3 caractere.",
  "That's too long to search for.": "Textul este prea lung pentru căutare.",
  "Nothing found in Chișinău. Try the street and number only.": "Nimic găsit în Chișinău. Încearcă doar strada și numărul.",
  "The address search isn't answering right now. You can type the location by hand.":
    "Căutarea adreselor nu răspunde acum. Poți scrie locația manual.",
  "Check the highlighted fields.": "Verifică câmpurile evidențiate.",
  "Enter the place's name.": "Scrie numele locului.",
  "Choose a category.": "Alege o categorie.",
  "Enter the latitude and longitude as numbers, e.g. 47.0262 and 28.8355.":
    "Scrie latitudinea și longitudinea ca numere, ex. 47.0262 și 28.8355.",
  "This location is outside Moldova. Check the numbers (latitude comes first, about 47).":
    "Această locație este în afara Moldovei. Verifică numerele (latitudinea e prima, circa 47).",

  // --- Edit accessibility ---
  "Last verified {date}": "Ultima verificare: {date}",
  "For corrections by MOTIVAȚIE staff. Changes are published as soon as you save, without review, and are recorded in the change history with your name. To check someone else's information, use the review queue instead.":
    "Pentru corecturi făcute de echipa MOTIVAȚIE. Modificările se publică imediat ce salvezi, fără verificare, și se înregistrează în istoricul modificărilor cu numele tău. Pentru a verifica informațiile altcuiva, folosește coada de verificare.",
  "Not accessible": "Inaccesibil",
  Changed: "Modificat",
  " · imported with a level only, no answers": " · importat doar cu nivel, fără răspunsuri",
  "Published now: {value}": "Publicat acum: {value}",
  "not assessed": "neevaluat",
  "Not assessed": "Neevaluat",
  "Undo changes to {name}": "Anulează modificările la {name}",
  Undo: "Anulează",
  "Edit answer for {name}": "Editează răspunsul pentru {name}",
  "Edit answer": "Editează răspunsul",
  Done: "Gata",
  Criteria: "Criterii",
  "No answer changes yet": "Niciun răspuns modificat încă",
  "Publishing saves a new assessment; the current one is kept in the history.":
    "Publicarea salvează o evaluare nouă; cea curentă se păstrează în istoric.",
  "This place has no assessment yet; this will be its first.": "Acest loc nu are încă o evaluare; aceasta va fi prima.",
  Changes: "Modificări",
  "notes changed": "note modificate",
  "notes removed": "note șterse",
  "not rated": "neevaluat",
  "not rated yet (see below)": "neevaluat încă (vezi mai jos)",
  "Suggested level:": "Nivel sugerat:",
  "Level to publish": "Nivelul de publicat",
  " (published now)": " (publicat acum)",
  "This would take the place off the map (“Not yet rated”). ": "Asta ar scoate locul de pe hartă („Neevaluat încă”). ",
  "To show “Inaccessible”, the entry path (access, ramp, entrance doors) must be answered.":
    "Pentru a afișa „Inaccesibil”, trebuie răspuns la calea de intrare (acces, rampă, uși de intrare).",
  "To show “{level}”, all 6 mandatory criteria must be answered.":
    "Pentru a afișa „{level}”, trebuie răspuns la toate cele 6 criterii obligatorii.",
  "The answers are still saved.": "Răspunsurile se salvează oricum.",
  "Someone checked the place in person.": "Cineva a verificat locul la fața locului.",
  "Sets “last verified” to today. Leave it unticked for a desk correction.":
    "Setează „ultima verificare” la azi. Lasă nebifat pentru o corectură de la birou.",
  "Why the change? (optional, kept in the change history)": "De ce modificarea? (opțional, se păstrează în istoric)",
  "Press Done (or Cancel) on the criteria you're editing first.":
    "Apasă mai întâi Gata (sau Anulează) la criteriile pe care le editezi.",
  "Publishing…": "Se publică…",
  "Publish changes": "Publică modificările",

  "This place comes from OpenStreetMap and the next import would add it back. Hide it instead.":
    "Acest loc provine din OpenStreetMap și următorul import l-ar adăuga înapoi. Ascunde-l în schimb.",

  // --- Users & roles ---
  "Unknown role.": "Rol necunoscut.",
  "You can't change your own role.": "Nu îți poți schimba propriul rol.",
  "This account no longer exists.": "Acest cont nu mai există.",
  "No change.": "Nicio modificare.",
  "Role changed to {role}.": "Rolul a fost schimbat în {role}.",
  "can submit assessments (in the app).": "poate trimite evaluări (în aplicație).",
  "can also use this dashboard and review submissions.": "poate folosi și acest panou și verifica evaluările trimise.",
  "can also manage places and roles.": "poate administra și locurile și rolurile.",
  "{accounts}, of which {staff} reviewers or admins.": "{accounts}, dintre care {staff} verificatori sau administratori.",
  Joined: "Înregistrat la",
  Role: "Rol",
  "{role} (you)": "{role} (tu)",
  "Role for {name}": "Rolul pentru {name}",
  Save: "Salvează",

  // --- Export ---
  "Download the data as CSV files, which open in Excel and Google Sheets. Files include pending, rejected and hidden data. People appear only as user IDs, never names or emails.":
    "Descarcă datele ca fișiere CSV, care se deschid în Excel și Google Sheets. Fișierele includ și datele în așteptare, respinse și ascunse. Persoanele apar doar ca ID-uri de utilizator, niciodată nume sau e-mailuri.",

  // Titles and descriptions are in src/server/export.ts
  "Every place, including hidden ones, with its published level and location.":
    "Toate locurile, inclusiv cele ascunse, cu nivelul publicat și locația.",
  "Every assessment of every place: current, older, pending and rejected.":
    "Toate evaluările tuturor locurilor: curente, mai vechi, în așteptare și respinse.",
  Answers: "Răspunsuri",
  "One row per answer: criterion, level, and the answer in Romanian and English.":
    "Un rând per răspuns: criteriu, nivel și răspunsul în română și engleză.",
  "Every submission and the review decision, with the suggested level.":
    "Toate evaluările trimise și decizia de verificare, cu nivelul sugerat.",
  Photos: "Fotografii",
  "Which photo belongs to which criterion. Links are added once photo storage is set up.":
    "Care fotografie aparține cărui criteriu. Linkurile se adaugă după configurarea stocării foto.",
  "Every change to the data: what, when, and the ID of who made it.":
    "Fiecare modificare a datelor: ce, când și ID-ul celui care a făcut-o.",

  // --- Change history ---
  "Every change to the data, newest first. Only admins can see this page.":
    "Fiecare modificare a datelor, cele mai noi primele. Doar administratorii văd această pagină.",
  "What changed": "Ce s-a modificat",
  Everything: "Tot",
  Assessments: "Evaluări",
  Users: "Utilizatori",
  "Changed by": "Modificat de",
  Anyone: "Oricine",
  "System (imports, scripts)": "Sistem (importuri, scripturi)",
  Filter: "Filtrează",
  "Showing changes for {place} only.": "Se afișează doar modificările pentru {place}.",
  "an unknown place": "un loc necunoscut",
  "Show all places": "Arată toate locurile",
  When: "Când",
  Who: "Cine",
  What: "Ce",
  About: "Despre",
  Change: "Modificare",
  System: "Sistem",
  "Former user": "Fost utilizator",
  Added: "Adăugat",
  Deleted: "Șters",
  "A place": "Un loc",
  "(deleted)": "(șters)",
  removed: "eliminat",
  "No changes match these filters.": "Nicio modificare nu corespunde acestor filtre.",
  "More changes": "Mai multe modificări",
  "Back to newest": "Înapoi la cele mai noi",
  "Older changes": "Modificări mai vechi",

  // --- Public website: map and place page ---
  "Map of places in Chișinău": "Harta locurilor din Chișinău",
  Legend: "Legendă",
  "Other places: not yet rated": "Celelalte locuri: neevaluate încă",
  Close: "Închide",
  "Link to this place": "Link către acest loc",
  "Show on the map": "Arată pe hartă",
  Directions: "Cum ajung",
  OK: "Accesibil",
  Partly: "Parțial",
  Barrier: "Obstacol",
  "Nobody has assessed this place yet. Been there? You can be the first.":
    "Nimeni nu a evaluat încă acest loc. Ați fost acolo? Puteți fi primul care îl evaluează.",
  "This place isn't on the map yet.": "Acest loc nu este încă pe hartă.",
  "Search for a place": "Caută un loc",
  "Search: pharmacy, hospital, street…": "Caută: farmacie, spital, stradă…",
  "No places found.": "Nu am găsit niciun loc.",

  // --- Public website: assess a place ---
  "Assess this place": "Evaluează acest loc",
  "Below is what the map shows now. Open only the criteria that are different from what you saw, and correct them.":
    "Mai jos este ce arată harta acum. Deschideți doar criteriile care diferă de ce ați văzut și corectați-le.",
  "Answer the criteria you checked; you can leave the others out. The way in (the first three) matters most.":
    "Răspundeți la criteriile pe care le-ați verificat; pe celelalte le puteți lăsa. Cel mai important este accesul (primele trei).",
  "A MOTIVAȚIE reviewer checks every assessment before it appears on the map.":
    "Un evaluator MOTIVAȚIE verifică fiecare evaluare înainte să apară pe hartă.",
  "Getting in": "Intrare",
  Inside: "Interior",
  Parking: "Parcare",
  Answered: "Completat",
  "Not answered": "Fără răspuns",
  "On the map now: {value}": "Pe hartă acum: {value}",
  Answer: "Răspunde",
  "Change answer": "Modifică",
  "Undo my answer": "Renunță la răspuns",
  "(on the map now)": "(pe hartă acum)",
  "Press Done (or Cancel) on the criteria you're answering first.":
    "Apăsați mai întâi Gata (sau Anulează) la criteriile pe care le completați.",
  "Nothing to send yet.": "Nimic de trimis încă.",
  "Criteria to send: {count}": "Criterii de trimis: {count}",
  "Sending…": "Se trimite…",
  "Send for review": "Trimite spre verificare",
  "Thank you!": "Mulțumim!",
  "Your assessment of {place} was sent.": "Evaluarea pentru {place} a fost trimisă.",
  "A MOTIVAȚIE reviewer will check the answers. The map changes only after they're approved.":
    "Un evaluator MOTIVAȚIE va verifica răspunsurile. Harta se schimbă doar după aprobare.",
  "Back to the place": "Înapoi la loc",
  "You already sent an assessment of this place. It's waiting for review; you can send another once it's checked.":
    "Ați trimis deja o evaluare pentru acest loc. Așteaptă verificarea; puteți trimite alta după ce este verificată.",
  "You already sent an assessment of this place. It's waiting for review.":
    "Ați trimis deja o evaluare pentru acest loc. Așteaptă verificarea.",
  "You have many assessments waiting for review. You can send more once some are checked.":
    "Aveți multe evaluări care așteaptă verificarea. Veți putea trimite altele după ce unele sunt verificate.",
  "This place can't be assessed: it isn't on the map.": "Acest loc nu poate fi evaluat: nu este pe hartă.",
  "One of the criteria can't be answered any more. Reload the page and try again.":
    "Unul dintre criterii nu mai poate fi completat. Reîncărcați pagina și încercați din nou.",
  "Your answers are the same as the ones we already have for this place. Change at least one answer before sending.":
    "Răspunsurile sunt la fel cu cele pe care le avem deja pentru acest loc. Modificați cel puțin un răspuns înainte de trimitere.",
  "Answer at least one criterion before sending.": "Completați cel puțin un criteriu înainte de trimitere.",
  "Choose an answer for every criterion.": "Alegeți un răspuns pentru fiecare criteriu.",
  "Unknown checkbox answer.": "Răspuns necunoscut la o casetă de bifat.",
  "Notes can be at most 2000 characters.": "Notițele pot avea cel mult 2000 de caractere.",
  "Photos (optional, up to 3): they help reviewers check your answer faster. Please don't photograph people.":
    "Fotografii (opțional, cel mult 3): îi ajută pe evaluatori să verifice mai repede. Vă rugăm să nu fotografiați persoane.",
  "You can assess the whole place or only part of it, for example only the entrance. Photos are optional, but they help us check your answers faster.":
    "Puteți evalua tot locul sau doar o parte, de exemplu doar intrarea. Fotografiile sunt opționale, dar ne ajută să verificăm mai repede răspunsurile.",
  "No photos": "Fără fotografii",
  "Demo data: the ratings on this map are made up, for demonstration only. MOTIVAȚIE's real data will replace them.":
    "Date demonstrative: evaluările de pe hartă sunt inventate, doar pentru prezentare. Vor fi înlocuite cu datele reale ale MOTIVAȚIE.",
  "Photo {n} for {name}": "Fotografia {n} pentru {name}",
  "Remove photo {n} for {name}": "Șterge fotografia {n} pentru {name}",
  "Preparing photo…": "Se pregătește fotografia…",
  "Add photos": "Adaugă fotografii",
  "Add another photo": "Adaugă încă o fotografie",
  "This photo couldn't be read. Try another one, or take a new photo.":
    "Fotografia nu a putut fi citită. Încercați alta sau faceți o fotografie nouă.",
  "At most 3 photos per criterion.": "Cel mult 3 fotografii pentru un criteriu.",
  "Some photos belong to a criterion you didn't change. Remove them, or change that answer.":
    "Unele fotografii țin de un criteriu pe care nu l-ați modificat. Ștergeți-le sau modificați răspunsul.",
  "Each photo can be at most 3 MB.": "Fiecare fotografie poate avea cel mult 3 MB.",
  "Only photos (JPEG, PNG or WebP) can be added.": "Se pot adăuga doar fotografii (JPEG, PNG sau WebP).",

  // --- Public website: find a place to assess, my assessments ---
  "+ Assess a place": "+ Evaluează un loc",
  "Assess a place": "Evaluează un loc",
  "Which place are you at? Find it near you, or search for it.": "La ce loc vă aflați? Găsiți-l în apropiere sau căutați-l.",
  "Can't find the place? Only places already on the map can be assessed. Tell MOTIVAȚIE which place is missing, and they'll add it.":
    "Nu găsiți locul? Pot fi evaluate doar locurile care sunt deja pe hartă. Spuneți-i echipei MOTIVAȚIE ce loc lipsește și îl va adăuga.",
  "📍 Places near me": "📍 Locuri lângă mine",
  "Places near me": "Locuri lângă mine",
  "Finding your location…": "Se caută locația…",
  "Or search": "Sau căutați",
  "This browser can't share your location. Search for the place instead.": "Acest browser nu poate trimite locația. Căutați locul mai jos.",
  "You seem to be outside Chișinău. Search for the place instead.": "Se pare că sunteți în afara Chișinăului. Căutați locul mai jos.",
  "No places found near you. Search for the place instead.": "Nu am găsit locuri în apropiere. Căutați locul mai jos.",
  "Your location isn't available (permission denied or no signal). Search for the place instead.":
    "Locația nu este disponibilă (permisiune refuzată sau fără semnal). Căutați locul mai jos.",
  "You haven't assessed any place yet.": "Nu ați evaluat încă niciun loc.",
  "Reason:": "Motiv:",
  "A MOTIVAȚIE reviewer will check it soon.": "Un evaluator MOTIVAȚIE o va verifica în curând.",
  "Approved on {date}. Thank you!": "Aprobată pe {date}. Mulțumim!",
  "See the place on the map": "Vezi locul pe hartă",
  "See my assessments": "Vezi evaluările mele",
  "Assess another place": "Evaluează alt loc",

  // --- Sign-up fields, usernames, complete your profile ---
  "First name": "Prenume",
  "Last name": "Nume",
  Username: "Nume de utilizator",
  "Email or username": "Email sau nume de utilizator",
  "3–20 characters: letters, digits, “.” or “_”. It may be shown publicly in the future, so it doesn't have to be your real name.":
    "3–20 caractere: litere, cifre, „.” sau „_”. Poate fi afișat public în viitor, deci nu trebuie să fie numele real.",
  "Available.": "Disponibil.",
  "This can't be changed here.": "Acest lucru nu poate fi schimbat aici.",
  "This username is already taken. Choose another one.": "Acest nume de utilizator este deja folosit. Alegeți altul.",
  "Username is already taken. Please try another.": "Acest nume de utilizator este deja folosit. Alegeți altul.",
  "Invalid username or password": "Nume de utilizator sau parolă greșită",
  "Invalid email or password": "Email sau parolă greșită",
  "The username must be 3 to 20 characters long.": "Numele de utilizator trebuie să aibă între 3 și 20 de caractere.",
  "The username can only contain letters without diacritics, digits, “.” and “_”, and must start with a letter or digit.":
    "Numele de utilizator poate conține doar litere fără diacritice, cifre, „.” și „_” și trebuie să înceapă cu o literă sau o cifră.",
  "This username isn't available. Choose another one.": "Acest nume de utilizator nu este disponibil. Alegeți altul.",
  "Write your first and last name.": "Scrieți prenumele și numele.",
  "A name can be at most 50 characters.": "Un nume poate avea cel mult 50 de caractere.",
  "Complete your profile": "Completează profilul",
  "Before you assess places, please add your first and last name and choose a username.":
    "Înainte de a evalua locuri, vă rugăm să adăugați prenumele și numele și să alegeți un nume de utilizator.",
  "Complete your profile first (first name, last name, username).": "Completați mai întâi profilul (prenume, nume, nume de utilizator).",
  "Complete your profile (first name, last name, username) to assess places.":
    "Completați profilul (prenume, nume, nume de utilizator) pentru a putea evalua locuri.",

  // --- Public website: account ---
  "← Back to the map": "← Înapoi la hartă",
  "My account": "Contul meu",
  "My assessments": "Evaluările mele",
  "Delete my account": "Șterge contul meu",
  "Your name and email are removed and you're signed out everywhere. Assessments you sent stay on the map, without your name. This can't be undone.":
    "Numele și adresa de email vor fi șterse, iar contul va fi deconectat peste tot. Evaluările trimise rămân pe hartă, fără numele dumneavoastră. Acțiunea nu poate fi anulată.",
  "To confirm, type your email: {email}": "Pentru confirmare, scrieți adresa de email: {email}",
  "Type your email exactly as shown to confirm.": "Scrieți adresa de email exact cum apare mai sus, pentru confirmare.",
  "You're the only admin. Make someone else admin first, so MOTIVAȚIE can still manage the app.":
    "Sunteți singurul administrator. Numiți mai întâi pe altcineva administrator, ca MOTIVAȚIE să poată gestiona în continuare aplicația.",
  "Your account has been deleted": "Contul a fost șters",
  "Your name and email were removed. Thank you for helping make Chișinău easier to get around.":
    "Numele și adresa de email au fost șterse. Vă mulțumim că ați contribuit la un Chișinău mai accesibil.",
  "Go to the map": "Mergi la hartă",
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
