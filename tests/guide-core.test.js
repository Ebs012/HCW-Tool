import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  copyStarterEntries,
  filterEntries,
  isEntryList,
  loadStoredEntries,
  validateCategoryFields,
  validateEntry,
} from "../guide-core.js";

const entries = [
  { id: "one", title: "Shared equipment", category: "Equipment", answer: "Return the pump to storage." },
  { id: "two", title: "Staff contact", category: "Contacts", answer: "Ask the coordinator." },
];

describe("guide search and filtering", () => {
  it("filters entries by case-insensitive text in title and answer", () => {
    assert.deepEqual(filterEntries(entries, "PUMP"), [entries[0]]);
    assert.deepEqual(filterEntries(entries, "staff"), [entries[1]]);
  });

  it("combines category and text filters", () => {
    assert.deepEqual(filterEntries(entries, "storage", "Contacts"), []);
    assert.deepEqual(filterEntries(entries, "storage", "Equipment"), [entries[0]]);
  });

  it("returns all entries for an empty or whitespace-only query", () => {
    assert.deepEqual(filterEntries(entries), entries);
    assert.deepEqual(filterEntries(entries, "  "), entries);
  });

  it("searches equipment names and locations", () => {
    const equipmentEntry = { ...entries[0], equipment: "Portable monitor", location: "Clean supply room" };

    assert.deepEqual(filterEntries([equipmentEntry], "monitor"), [equipmentEntry]);
    assert.deepEqual(filterEntries([equipmentEntry], "supply room"), [equipmentEntry]);
  });
});

describe("guide validation", () => {
  it("validates required fields, supported category, and maximum lengths", () => {
    assert.equal(validateEntry(entries[0]), null);
    assert.match(validateEntry({ ...entries[0], title: " " }), /between 1 and 80/);
    assert.match(validateEntry({ ...entries[0], category: "Clinical advice" }), /valid category/);
    assert.match(validateEntry({ ...entries[0], answer: "x".repeat(601) }), /between 1 and 600/);
  });

  it("rejects non-object input and non-string fields", () => {
    assert.match(validateEntry(null), /Enter a guide question and answer/);
    assert.match(validateEntry("not an entry"), /Enter a guide question and answer/);
    assert.match(validateEntry({ ...entries[0], title: 42 }), /between 1 and 80/);
    assert.match(validateEntry({ ...entries[0], answer: 42 }), /between 1 and 600/);
  });

  it("requires equipment and facility locations", () => {
    assert.match(validateCategoryFields(null), /Enter category details/);
    assert.match(validateCategoryFields({ category: "Equipment" }), /Choose or add an equipment item/);
    assert.match(validateCategoryFields({
      category: "Equipment",
      equipment: 42,
      location: "Clean supply room",
    }), /Equipment names must be text/);
    assert.match(validateCategoryFields({
      category: "Equipment",
      equipment: "x".repeat(81),
      location: "Clean supply room",
    }), /80 characters or fewer/);
    assert.match(validateCategoryFields({
      category: "Equipment",
      equipment: "Portable monitor",
      location: " ",
    }), /equipment location/);
    assert.equal(validateCategoryFields({
      category: "Equipment",
      equipment: "Portable monitor",
      location: "Clean supply room",
    }), null);
    assert.match(validateCategoryFields({ category: "Facilities" }), /facility location or directions/);
    assert.match(validateCategoryFields({ category: "Facilities", location: 42 }), /Locations must be text/);
    assert.equal(validateCategoryFields({ category: "Facilities", location: "Ground floor" }), null);
    assert.match(validateCategoryFields({
      category: "Everyday",
      location: "x".repeat(161),
    }), /160 characters or fewer/);
    assert.equal(validateCategoryFields({ category: "Contacts" }), null);
  });

  it("rejects malformed persisted entry collections", () => {
    assert.equal(isEntryList(entries), true);
    assert.equal(isEntryList([{
      ...entries[0],
      equipment: "Portable monitor",
      location: "Clean supply room",
    }]), true);
    assert.equal(isEntryList([{ ...entries[0], category: "Unknown" }]), false);
    assert.equal(isEntryList([{ ...entries[0], answer: "" }]), false);
    assert.equal(isEntryList([entries[0], entries[0]]), false);
    assert.equal(isEntryList({}), false);
  });
});

describe("starter guide cards", () => {
  it("returns independent copies", () => {
    const first = copyStarterEntries();
    first[0].title = "Changed locally";
    assert.notEqual(copyStarterEntries()[0].title, "Changed locally");
  });

  it("does not seed a generic equipment placeholder", () => {
    assert.equal(copyStarterEntries().some((entry) => entry.category === "Equipment"), false);
  });
});

describe("saved guide migration", () => {
  const obsoleteEquipmentStarter = {
    id: "starter-equipment",
    title: "Where do I find or return shared equipment?",
    category: "Equipment",
    answer: "Template: add the location and return process confirmed by your team.",
  };

  it("removes the unchanged equipment placeholder from saved data", () => {
    const values = new Map([["new-key", JSON.stringify([obsoleteEquipmentStarter, ...entries])]]);
    const storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    };

    assert.deepEqual(loadStoredEntries(storage, "new-key", "old-key"), entries);
    assert.deepEqual(JSON.parse(values.get("new-key")), entries);
  });

  it("preserves a customized version of the equipment starter", () => {
    const customizedStarter = {
      ...obsoleteEquipmentStarter,
      equipment: "Portable monitor",
      location: "Clean supply room",
    };
    const values = new Map([["new-key", JSON.stringify([customizedStarter])]]);
    const storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    };

    assert.deepEqual(loadStoredEntries(storage, "new-key", "old-key"), [customizedStarter]);
  });

  it("loads entries from the current storage key", () => {
    const storedEntries = JSON.stringify(entries);
    const storage = { getItem: (key) => key === "new-key" ? storedEntries : null };

    assert.deepEqual(loadStoredEntries(storage, "new-key", "old-key"), entries);
  });

  it("returns null when neither storage key has entries", () => {
    const storage = { getItem: () => null };

    assert.equal(loadStoredEntries(storage, "new-key", "old-key"), null);
  });

  it("migrates valid entries from the previous local-storage key", () => {
    const values = new Map([["old-key", JSON.stringify(entries)]]);
    const storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    };

    assert.deepEqual(loadStoredEntries(storage, "new-key", "old-key"), entries);
    assert.equal(values.has("old-key"), false);
    assert.deepEqual(JSON.parse(values.get("new-key")), entries);
  });

  it("preserves malformed legacy data instead of migrating it", () => {
    const values = new Map([["old-key", JSON.stringify([{ ...entries[0], answer: "" }])]]);
    const storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    };

    assert.throws(() => loadStoredEntries(storage, "new-key", "old-key"), /unexpected format/);
    assert.equal(values.has("new-key"), false);
    assert.equal(values.has("old-key"), true);
  });
});
