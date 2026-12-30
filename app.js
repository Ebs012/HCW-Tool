import {
  CATEGORIES,
  copyStarterEntries,
  filterEntries,
  loadStoredEntries,
  validateCategoryFields,
  validateEntry,
} from "./guide-core.js";

const STORAGE_KEY = "unittrove.guide.v1";
const LEGACY_STORAGE_KEY = "shiftready.guide.v1";
const ADD_NEW_EQUIPMENT = "__new_equipment__";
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
  titleLabel: document.querySelector("#entry-title-label"),
  category: document.querySelector("#entry-category"),
  equipmentFields: document.querySelector("#equipment-fields"),
  equipment: document.querySelector("#entry-equipment"),
  newEquipmentField: document.querySelector("#new-equipment-field"),
  newEquipment: document.querySelector("#new-equipment"),
  locationField: document.querySelector("#location-field"),
  locationLabel: document.querySelector("#location-label"),
  location: document.querySelector("#entry-location"),
  answer: document.querySelector("#entry-answer"),
  answerLabel: document.querySelector("#entry-answer-label"),
  formError: document.querySelector("#form-error"),
  delete: document.querySelector("#delete-entry"),
  storageMessage: document.querySelector("#storage-message"),
};

let persistenceBlocked = false;
let entries = loadEntries();
let activeCategory = "All";

const CATEGORY_FORM_COPY = {
  Equipment: {
    titleLabel: "Guide question",
    titlePlaceholder: "e.g. Where can I find this item?",
    answerLabel: "Additional approved details",
    answerPlaceholder: "Add confirmed use or return details. Do not include patient information.",
    locationLabel: "Equipment location",
  },
  Contacts: {
    titleLabel: "Role or service",
    titlePlaceholder: "e.g. Unit coordinator or equipment desk",
    answerLabel: "Approved contact method",
    answerPlaceholder: "Use a team-approved role-based route; do not enter personal phone numbers.",
  },
  Facilities: {
    titleLabel: "Facility name",
    titlePlaceholder: "e.g. Staff lounge",
    answerLabel: "Additional approved details",
    answerPlaceholder: "Add relevant access notes or other approved details.",
    locationLabel: "Location or directions",
  },
  Everyday: {
    titleLabel: "Topic",
    titlePlaceholder: "e.g. Restocking supplies",
    answerLabel: "Approved details or official source",
    answerPlaceholder: "Add verified details or identify the current approved source.",
  },
};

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
    const details = [];
    if (entry.equipment) details.push(makeElement("p", "card-context", `Equipment: ${entry.equipment}`));
    if (entry.location) details.push(makeElement("p", "card-context", `Location: ${entry.location}`));
    const edit = makeElement("button", "edit-button", "Edit guide");
    edit.type = "button";
    edit.setAttribute("aria-label", `Edit ${entry.title}`);
    edit.addEventListener("click", () => openDialog(entry));
    card.append(meta, title, ...details, answer, edit);
    elements.grid.append(card);
  }
}

function render() {
  renderCategories();
  renderEntries();
}

function renderEquipmentOptions(selectedEquipment = elements.equipment.value) {
  const savedEquipment = [...new Set(entries
    .map((entry) => typeof entry.equipment === "string" ? entry.equipment.trim() : "")
    .filter(Boolean))].sort((left, right) => left.localeCompare(right));
  elements.equipment.replaceChildren();

  for (const name of savedEquipment) {
    const option = makeElement("option", "", name);
    option.value = name;
    elements.equipment.append(option);
  }

  const addOption = makeElement("option", "", "Add a new equipment type…");
  addOption.value = ADD_NEW_EQUIPMENT;
  elements.equipment.append(addOption);
  elements.equipment.value = savedEquipment.includes(selectedEquipment)
    ? selectedEquipment
    : ADD_NEW_EQUIPMENT;
  updateNewEquipmentField();
}

function updateNewEquipmentField() {
  const addingNew = elements.equipment.value === ADD_NEW_EQUIPMENT;
  elements.newEquipmentField.hidden = !addingNew;
  elements.newEquipment.required = addingNew && elements.category.value === "Equipment";
}

function updateCategoryFields(selectedEquipment) {
  const category = elements.category.value;
  const copy = CATEGORY_FORM_COPY[category];
  const needsEquipment = category === "Equipment";
  const needsLocation = category === "Equipment" || category === "Facilities";

  elements.titleLabel.textContent = copy.titleLabel;
  elements.title.placeholder = copy.titlePlaceholder;
  elements.answerLabel.textContent = copy.answerLabel;
  elements.answer.placeholder = copy.answerPlaceholder;
  elements.equipmentFields.hidden = !needsEquipment;
  elements.equipment.required = false;
  elements.locationField.hidden = !needsLocation;
  elements.locationLabel.textContent = copy.locationLabel ?? "";
  elements.location.placeholder = category === "Equipment"
    ? "Enter the team-approved location"
    : "Enter the team-approved location or directions";
  elements.location.required = needsLocation;

  if (needsEquipment) renderEquipmentOptions(selectedEquipment);
  else updateNewEquipmentField();
}

function openDialog(entry) {
  elements.form.reset();
  elements.formError.textContent = "";
  elements.id.value = entry?.id ?? "";
  elements.title.value = entry?.title ?? "";
  elements.category.value = entry?.category ?? "Equipment";
  elements.location.value = entry?.location ?? "";
  elements.newEquipment.value = "";
  elements.answer.value = entry?.answer ?? "";
  elements.dialogTitle.textContent = entry ? "Edit your guide" : "Add a guide";
  elements.delete.hidden = !entry;
  updateCategoryFields(entry?.equipment ?? "");
  elements.dialog.showModal();
  (elements.category.value === "Equipment" ? elements.equipment : elements.title).focus();
}

function closeDialog() {
  elements.dialog.close();
}

document.querySelector("#add-entry").addEventListener("click", () => openDialog());
document.querySelector("#close-dialog").addEventListener("click", closeDialog);
document.querySelector("#cancel-dialog").addEventListener("click", closeDialog);
elements.search.addEventListener("input", renderEntries);
elements.category.addEventListener("change", () => updateCategoryFields());
elements.equipment.addEventListener("change", updateNewEquipmentField);

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const candidate = {
    title: elements.title.value,
    category: elements.category.value,
    answer: elements.answer.value,
  };
  if (candidate.category === "Equipment") {
    candidate.equipment = elements.equipment.value === ADD_NEW_EQUIPMENT
      ? elements.newEquipment.value.trim()
      : elements.equipment.value;
    candidate.location = elements.location.value;
  } else if (candidate.category === "Facilities") {
    candidate.location = elements.location.value;
  }
  const error = validateEntry(candidate) ?? validateCategoryFields(candidate);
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
    ...(candidate.equipment && { equipment: candidate.equipment.trim() }),
    ...(candidate.location && { location: candidate.location.trim() }),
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
