import {
  CATEGORIES,
  copyStarterEntries,
  filterEntries,
  loadStoredEntries,
  validateEntry,
} from "./guide-core.js";

const STORAGE_KEY = "unittrove.guide.v1";
const LEGACY_STORAGE_KEY = "shiftready.guide.v1";
const elements = {
  search: document.querySelector("#search"),
  categories: document.querySelector("#categories"),
  grid: document.querySelector("#guide-grid"),
  count: document.querySelector("#entry-count"),
  dialog: document.querySelector("#entry-dialog"),
  form: document.querySelector("#entry-form"),
  dialogTitle: document.querySelector("#dialog-title"),
  id: document.querySelector("#entry-id"),
  title: document.querySelector("#entry-title"),
  category: document.querySelector("#entry-category"),
  answer: document.querySelector("#entry-answer"),
  formError: document.querySelector("#form-error"),
  delete: document.querySelector("#delete-entry"),
  storageMessage: document.querySelector("#storage-message"),
};

let persistenceBlocked = false;
let entries = loadEntries();
let activeCategory = "All";

function loadEntries() {
  try {
    return loadStoredEntries(localStorage, STORAGE_KEY, LEGACY_STORAGE_KEY) ?? copyStarterEntries();
  } catch (error) {
    persistenceBlocked = true;
    elements.storageMessage.textContent = "Could not read saved guide data. Check browser storage settings before making changes.";
    console.error("Unable to load the saved guide.", error);
    return copyStarterEntries();
  }
}

function saveEntries() {
  if (persistenceBlocked) {
    elements.storageMessage.textContent = "Saved data could not be read. Changes were not saved to avoid overwriting it.";
    return false;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    elements.storageMessage.textContent = "Changes saved on this device.";
    return true;
  } catch (error) {
    elements.storageMessage.textContent = "Could not save changes. Check that this device has available browser storage.";
    console.error("Unable to save the guide.", error);
    return false;
  }
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderCategories() {
  elements.categories.replaceChildren();
  for (const category of CATEGORIES) {
    const button = makeElement("button", "category-button", category);
    button.type = "button";
    button.setAttribute("aria-pressed", String(category === activeCategory));
    button.addEventListener("click", () => {
      activeCategory = category;
      render();
    });
    elements.categories.append(button);
  }
}

function renderEntries() {
  const visibleEntries = filterEntries(entries, elements.search.value, activeCategory);
  elements.grid.replaceChildren();
  elements.count.textContent = `${visibleEntries.length} ${visibleEntries.length === 1 ? "item" : "items"}`;

  if (visibleEntries.length === 0) {
    const empty = makeElement("div", "empty-state");
    empty.append(
      makeElement("span", "empty-icon", "⌕"),
      makeElement("h3", "", "No matching guides"),
      makeElement("p", "", "Try another search or add the answer your team needs.")
    );
    elements.grid.append(empty);
    return;
  }

  for (const entry of visibleEntries) {
    const card = makeElement("article", "guide-card");
    const meta = makeElement("div", "card-meta");
    meta.append(
      makeElement("span", "category-label", entry.category),
      makeElement("span", "card-dot", "·")
    );
    const title = makeElement("h3", "", entry.title);
    const answer = makeElement("p", "card-answer", entry.answer);
    const edit = makeElement("button", "edit-button", "Edit guide");
    edit.type = "button";
    edit.setAttribute("aria-label", `Edit ${entry.title}`);
    edit.addEventListener("click", () => openDialog(entry));
    card.append(meta, title, answer, edit);
    elements.grid.append(card);
  }
}

function render() {
  renderCategories();
  renderEntries();
}

function openDialog(entry) {
  elements.form.reset();
  elements.formError.textContent = "";
  elements.id.value = entry?.id ?? "";
  elements.title.value = entry?.title ?? "";
  elements.category.value = entry?.category ?? "Equipment";
  elements.answer.value = entry?.answer ?? "";
  elements.dialogTitle.textContent = entry ? "Edit your guide" : "Add a guide";
  elements.delete.hidden = !entry;
  elements.dialog.showModal();
  elements.title.focus();
}

function closeDialog() {
  elements.dialog.close();
}

document.querySelector("#add-entry").addEventListener("click", () => openDialog());
document.querySelector("#close-dialog").addEventListener("click", closeDialog);
document.querySelector("#cancel-dialog").addEventListener("click", closeDialog);
elements.search.addEventListener("input", renderEntries);

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const candidate = {
    title: elements.title.value,
    category: elements.category.value,
    answer: elements.answer.value,
  };
  const error = validateEntry(candidate);
  if (error) {
    elements.formError.textContent = error;
    return;
  }

  const existingIndex = entries.findIndex((entry) => entry.id === elements.id.value);
  const saved = {
    id: elements.id.value || crypto.randomUUID(),
    ...candidate,
    title: candidate.title.trim(),
    answer: candidate.answer.trim(),
  };
  if (existingIndex === -1) entries = [saved, ...entries];
  else entries = entries.map((entry, index) => index === existingIndex ? saved : entry);

  if (saveEntries()) {
    closeDialog();
    render();
  } else {
    elements.formError.textContent = elements.storageMessage.textContent;
    entries = loadEntries();
    render();
  }
});

elements.delete.addEventListener("click", () => {
  const id = elements.id.value;
  if (!id) return;
  if (!window.confirm("Delete this guide from this device?")) return;
  const previousEntries = entries;
  entries = entries.filter((entry) => entry.id !== id);
  if (saveEntries()) {
    closeDialog();
    render();
  } else {
    elements.formError.textContent = elements.storageMessage.textContent;
    entries = previousEntries;
    render();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !elements.dialog.open && document.activeElement !== elements.search) {
    event.preventDefault();
    elements.search.focus();
  }
  if (event.key === "Escape" && elements.dialog.open) closeDialog();
});

render();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("./sw.js").catch((error) => {
    console.error("Unable to register offline support.", error);
  });
}
