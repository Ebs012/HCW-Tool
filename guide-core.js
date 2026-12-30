export const CATEGORIES = ["All", "Equipment", "Contacts", "Facilities", "Everyday"];

export const STARTER_ENTRIES = [
  {
    id: "starter-equipment",
    title: "Where do I find or return shared equipment?",
    category: "Equipment",
    answer: "Template: add the location and return process confirmed by your team.",
  },
  {
    id: "starter-contacts",
    title: "Who can help with routine, non-clinical questions?",
    category: "Contacts",
    answer: "Template: add the appropriate role or approved contact route. Avoid personal phone numbers.",
  },
  {
    id: "starter-facilities",
    title: "Where are the staff facilities?",
    category: "Facilities",
    answer: "Template: add directions to facilities your team commonly needs.",
  },
  {
    id: "starter-everyday",
    title: "Where can I find the current local process?",
    category: "Everyday",
    answer: "Template: link or point to the official, current workplace source. Do not copy clinical policy into this guide.",
  },
];

const VALID_CATEGORIES = new Set(CATEGORIES.slice(1));

export function copyStarterEntries() {
  return STARTER_ENTRIES.map((entry) => ({ ...entry }));
}

export function validateEntry(input) {
  if (!input || typeof input !== "object") return "Enter a guide question and answer.";

  const title = typeof input.title === "string" ? input.title.trim() : "";
  const answer = typeof input.answer === "string" ? input.answer.trim() : "";
  const category = input.category;

  if (!title || title.length > 80) return "Question or topic must be between 1 and 80 characters.";
  if (!VALID_CATEGORIES.has(category)) return "Choose a valid category.";
  if (!answer || answer.length > 600) return "Approved local details must be between 1 and 600 characters.";
  return null;
}

export function filterEntries(entries, query = "", category = "All") {
  const needle = query.trim().toLocaleLowerCase();
  return entries.filter((entry) => {
    const categoryMatches = category === "All" || entry.category === category;
    const textMatches = !needle || `${entry.title} ${entry.answer} ${entry.category}`
      .toLocaleLowerCase()
      .includes(needle);
    return categoryMatches && textMatches;
  });
}

export function isEntryList(value) {
  if (!Array.isArray(value)) return false;
  const ids = new Set();
  return value.every((entry) => {
    if (!entry || typeof entry.id !== "string" || !entry.id.trim() || ids.has(entry.id)) return false;
    if (validateEntry(entry)) return false;
    ids.add(entry.id);
    return true;
  });
}

export function loadStoredEntries(storage, storageKey, legacyKey) {
  const stored = storage.getItem(storageKey);
  if (stored !== null) return parseStoredEntries(stored);

  const legacyStored = storage.getItem(legacyKey);
  if (legacyStored === null) return null;

  const entries = parseStoredEntries(legacyStored);
  storage.setItem(storageKey, legacyStored);
  storage.removeItem(legacyKey);
  return entries;
}

function parseStoredEntries(stored) {
  const entries = JSON.parse(stored);
  if (!isEntryList(entries)) throw new Error("Saved guide data has an unexpected format.");
  return entries;
}
