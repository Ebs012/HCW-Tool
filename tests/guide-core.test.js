import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  copyStarterEntries,
  filterEntries,
  isEntryList,
  loadStoredEntries,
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

  it("rejects malformed persisted entry collections", () => {
    assert.equal(isEntryList(entries), true);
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
});

describe("saved guide migration", () => {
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
