export const CATEGORIES = ["All", "Equipment", "Contacts", "Facilities", "Everyday"];

export const STARTER_ENTRIES = [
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

export function validateCategoryFields(input) {
  if (!input || typeof input !== "object") return "Enter category details.";
  if (input.location !== undefined && typeof input.location !== "string") {
    return "Locations must be text.";
  }
  if (input.equipment !== undefined && typeof input.equipment !== "string") {
    return "Equipment names must be text.";
  }
  if (input.category === "Equipment") {
    if (typeof input.equipment !== "string" || !input.equipment.trim()) return "Choose or add an equipment item.";
    if (typeof input.location !== "string" || !input.location.trim()) return "Enter the equipment location.";
    if (input.equipment.trim().length > 80) return "Equipment names must be 80 characters or fewer.";
  }
  if (input.category === "Facilities" &&
      (typeof input.location !== "string" || !input.location.trim())) {
    return "Enter the facility location or directions.";
  }
  if (input.location?.trim().length > 160) return "Locations must be 160 characters or fewer.";
  return null;
}

export function filterEntries(entries, query = "", category = "All") {
  const needle = query.trim().toLocaleLowerCase();
  return entries.filter((entry) => {
    const categoryMatches = category === "All" || entry.category === category;
    const textMatches = !needle || `${entry.title} ${entry.answer} ${entry.category} ${entry.equipment ?? ""} ${entry.location ?? ""}`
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
  if (stored !== null) {
    const entries = parseStoredEntries(stored);
    const cleanedEntries = removeObsoleteEquipmentStarter(entries);
    if (cleanedEntries.length !== entries.length) {
      storage.setItem(storageKey, JSON.stringify(cleanedEntries));
    }
    return cleanedEntries;
  }

  const legacyStored = storage.getItem(legacyKey);
  if (legacyStored === null) return null;

  const entries = removeObsoleteEquipmentStarter(parseStoredEntries(legacyStored));
  storage.setItem(storageKey, JSON.stringify(entries));
  storage.removeItem(legacyKey);
  return entries;
}

function removeObsoleteEquipmentStarter(entries) {
  return entries.filter((entry) => !(
    entry.id === "starter-equipment" &&
    entry.title === "Where do I find or return shared equipment?" &&
    entry.category === "Equipment" &&
    entry.answer === "Template: add the location and return process confirmed by your team." &&
    Object.keys(entry).length === 4
  ));
}

function parseStoredEntries(stored) {
  const entries = JSON.parse(stored);
  if (!isEntryList(entries)) throw new Error("Saved guide data has an unexpected format.");
  return entries;
}
