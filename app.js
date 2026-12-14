const config = window.BISPADO_SUPABASE_CONFIG || {};
const status = document.querySelector("#app-status");
const accountStatus = document.querySelector("#account-status");
const authForm = document.querySelector("#auth-form");
const signedInControls = document.querySelector("#signed-in-controls");
const signedInName = document.querySelector("#signed-in-name");
const onboardingName = document.querySelector("#onboarding-name");
const onboardingWardSelect = document.querySelector("#onboarding-ward-select");
const accountNameInput = document.querySelector("#account-name-input");
const accountWardSelect = document.querySelector("#account-ward-select");
const accountWardStatus = document.querySelector("#account-ward-status");
const saveAccountWardButton = document.querySelector("#save-account-ward-button");
const startSessionButton = document.querySelector("#start-session-button");
const signOutButton = document.querySelector("#sign-out-button");
const savedAgendasStatus = document.querySelector("#saved-agendas-status");
const savedAgendasList = document.querySelector("#saved-agendas-list");
const savedAgendaDateFilter = document.querySelector("#saved-agenda-date-filter");
const saveAgendaButton = document.querySelector("#save-agenda-button");
const saveAgendaStatus = document.querySelector("#save-agenda-status");
const refreshAgendasButton = document.querySelector("#refresh-agendas-button");
const nameSuggestionFields = [
  { field: "president", list: "president-suggestions" },
  { field: "conducting", list: "conducting-suggestions" },
  { field: "regent", list: "regent-suggestions" },
  { field: "organist", list: "organist-suggestions" },
  { field: "receptionist", list: "receptionist-suggestions" }
];
const form = document.querySelector("#agenda-form");
const homeScreen = document.querySelector("#home-screen");
const createScreen = document.querySelector("#create-screen");
const agendaScreen = document.querySelector("#agenda-screen");
const preview = document.querySelector("#agenda-preview");
const placeholder = document.querySelector("#agenda-placeholder");
const previewContent = document.querySelector("#preview-content");
const previewContinuation = document.querySelector("#preview-continuation");
const agendaFirstPage = document.querySelector("#agenda-first-page");
const demoNotice = document.querySelector("#demo-notice");
const agendaSteps = [...form.querySelectorAll(".form-section")];
const agendaProgress = document.querySelector("#agenda-progress-steps");
const draftStatus = document.querySelector("#draft-status");
const previousStepButton = document.querySelector("#previous-step-button");
const nextStepButton = document.querySelector("#next-step-button");
const reviewAgendaButton = document.querySelector("#review-agenda-button");
const wardSelect = document.querySelector("#ward");
const wardCatalogStatus = document.querySelector("#ward-catalog-status");
const addWardToggle = document.querySelector("#add-ward-toggle");
const wardAddControls = document.querySelector("#ward-add-controls");
const newWardName = document.querySelector("#new-ward-name");
const saveWardButton = document.querySelector("#save-ward-button");
const cancelWardButton = document.querySelector("#cancel-ward-button");
const hymnSuggestions = document.querySelector("#hymn-catalog-options");
const hymnCatalog = Array.isArray(window.SECRETARIO_HYMN_CATALOG)
  ? window.SECRETARIO_HYMN_CATALOG
  : [];
const hymnFieldPairs = [
  ["opening-hymn-name", "opening-hymn-number"],
  ["sacramental-hymn", "sacramental-hymn-number"],
  ["special-hymn", "special-hymn-number"],
  ["closing-hymn", "closing-hymn-number"]
];
const anonymousDraftStorageKey = "bispado-manager-agenda-draft-v1";
let draftStorageKey = anonymousDraftStorageKey;
let activeAgendaStep = 0;
let draftStorageAvailable = true;
let currentUser = null;
let savedAgendaRecords = [];
let currentAgendaId = null;
let currentAgendaVersion = null;
let currentWardId = null;
let currentWardName = "";
let wardRecords = [];
let switchingAccount = false;

const supabaseUrl = typeof config.url === "string" ? config.url.trim() : "";
const supabaseAnonKey = typeof config.anonKey === "string" ? config.anonKey.trim() : "";

if (!supabaseUrl) {
  status.textContent = "Agenda disponível neste navegador. Supabase não configurado.";
} else if (!supabaseAnonKey) {
  status.textContent = "Agenda disponível neste navegador. Configure a chave pública do Supabase para sincronizar as alas.";
} else if (typeof window.supabase?.createClient !== "function") {
  status.textContent = "Agenda disponível, mas não foi possível carregar a biblioteca do Supabase.";
} else {
  window.bispadoSupabase = window.supabase.createClient(supabaseUrl, supabaseAnonKey);
  status.textContent = "Agenda disponível neste navegador. Cliente Supabase inicializado.";
}

function fieldValue(id) {
  return document.querySelector(`#${id}`).value.trim();
}

function getFormValues() {
  return Object.fromEntries(
    [...form.querySelectorAll("input[name], textarea[name], select[name]")]
      .map((field) => [field.name, field.value])
  );
}

function setFormValues(values) {
  for (const [name, value] of Object.entries(values)) {
    const field = form.elements.namedItem(name);
    if (
      (field instanceof HTMLInputElement
        || field instanceof HTMLTextAreaElement
        || field instanceof HTMLSelectElement)
      && typeof value === "string"
    ) {
      if (
        field instanceof HTMLSelectElement
        && value
        && ![...field.options].some((option) => option.value === value)
      ) {
        const draftOption = document.createElement("option");
        draftOption.value = value;
        draftOption.textContent = value;
        field.append(draftOption);
      }
      field.value = value;
    }
  }
}

function normalizeHymnTitle(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function findHymnByTitle(title) {
  const normalizedTitle = normalizeHymnTitle(title);
  return hymnCatalog.find((hymn) => normalizeHymnTitle(hymn.title) === normalizedTitle);
}

function findHymnByNumber(number) {
  const normalizedNumber = number.trim();
  if (!/^\d+$/.test(normalizedNumber)) {
    return undefined;
  }
  return hymnCatalog.find((hymn) => String(hymn.number) === String(Number(normalizedNumber)));
}

function syncHymnFields(nameField, numberField, source) {
  const hymn = source === "number"
    ? findHymnByNumber(numberField.value)
    : findHymnByTitle(nameField.value);

  if (hymn) {
    nameField.value = hymn.title;
    numberField.value = String(hymn.number);
  } else if (source === "number") {
    nameField.value = "";
  } else {
    numberField.value = "";
  }
}

function setupHymnFields() {
  if (hymnCatalog.length) {
    const options = hymnCatalog.map((hymn) => {
      const option = document.createElement("option");
      option.value = hymn.title;
      option.label = `${hymn.title} — nº ${hymn.number}`;
      return option;
    });
    hymnSuggestions.replaceChildren(...options);
  } else {
    console.error("O catálogo local de hinos não está disponível.");
  }

  for (const [nameId, numberId] of hymnFieldPairs) {
    const nameField = document.querySelector(`#${nameId}`);
    const numberField = document.querySelector(`#${numberId}`);
    nameField.addEventListener("input", () => syncHymnFields(nameField, numberField, "name"));
    numberField.addEventListener("input", () => syncHymnFields(nameField, numberField, "number"));
  }
}

function showScreen(screen) {
  const screens = {
    home: homeScreen,
    agenda: agendaScreen,
    create: createScreen
  };
  const activeScreen = screens[screen];

  if (!activeScreen) {
    throw new Error(`Tela desconhecida: ${screen}`);
  }

  for (const screenElement of Object.values(screens)) {
    screenElement.hidden = screenElement !== activeScreen;
  }

  const navigationScreen = screen === "create" ? "agenda" : screen;
  document.querySelectorAll(".primary-nav [data-screen]").forEach((link) => {
    if (link.dataset.screen === navigationScreen) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });

  activeScreen.querySelector("h1").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function addEntry(container, label, value, theme) {
  const entry = document.createElement("div");
  entry.className = "agenda-entry";

  const entryLabel = document.createElement("span");
  entryLabel.className = "agenda-entry-label";
  entryLabel.textContent = `${label}:`;

  const entryValue = document.createElement("p");
  entryValue.className = "agenda-entry-value";
  entryValue.textContent = value || "A definir";

  entry.append(entryLabel, entryValue);

  if (theme !== undefined) {
    const entryTheme = document.createElement("p");
    entryTheme.className = "agenda-entry-theme";
    entryTheme.textContent = `Tema: ${theme || "A definir"}`;
    entry.append(entryTheme);
  }

  container.append(entry);
}

function addEntryRow(container, entries, rowClass = "") {
  const row = document.createElement("div");
  row.className = entries.length === 3
    ? "agenda-entry-row agenda-entry-row-three"
    : "agenda-entry-row";
  if (rowClass) {
    row.classList.add(rowClass);
  }

  for (const entry of entries) {
    addEntry(row, entry.label, entry.value);
  }

  container.append(row);
}

function addGroup(container, title, entries) {
  const group = document.createElement("section");
  group.className = "agenda-group";

  const heading = document.createElement("h3");
  heading.textContent = title;
  group.append(heading);

  for (const entry of entries) {
    addEntry(group, entry.label, entry.value, entry.theme);
  }

  container.append(group);
}

function addDetailsCard(container, title, entries) {
  const card = document.createElement("section");
  card.className = "agenda-message-block agenda-details-card";

  const heading = document.createElement("h3");
  heading.textContent = title;
  card.append(heading);

  for (const entry of entries) {
    if (entry.hymnNumber !== undefined) {
      card.append(createHymnRow(entry.label, entry.value, entry.hymnNumber));
    } else {
      addEntry(card, entry.label, entry.value);
    }
  }

  container.append(card);
}

function addMessageBlock(container, title, message, blockClass = "") {
  const block = document.createElement("section");
  block.className = "agenda-message-block";
  if (blockClass) {
    block.classList.add(blockClass);
  }

  const heading = document.createElement("h3");
  heading.textContent = title;

  block.append(heading);
  if (message) {
    const paragraph = document.createElement("p");
    paragraph.textContent = message;
    block.append(paragraph);
  }
  container.append(block);
}

function addWelcomeBlock(container, ward, date, visitors) {
  const block = document.createElement("section");
  block.className = "agenda-message-block";

  const heading = document.createElement("h3");
  heading.textContent = "Boas-vindas";

  const greeting = document.createElement("p");
  const details = [
    ward ? `da Ala ${ward}` : "",
    date ? `em ${date}` : ""
  ].filter(Boolean);
  greeting.textContent = `Sejam todos bem-vindos à reunião sacramental${details.length ? ` ${details.join(", ")}` : ""}.`;
  block.append(heading, greeting);

  if (visitors) {
    const recognition = document.createElement("p");
    recognition.className = "agenda-welcome-recognition";
    recognition.textContent = `Reconhecemos e damos as boas-vindas nesta manhã a todos que nos visitam. Em especial ${visitors}.`;
    block.append(recognition);
  }

  container.append(block);
}

function addAnnouncementsBlock(container, announcements) {
  const block = document.createElement("section");
  block.className = "agenda-message-block agenda-announcements-block";

  const heading = document.createElement("h3");
  heading.textContent = "Anúncios";
  block.append(heading);

  if (announcements) {
    const paragraph = document.createElement("p");
    paragraph.textContent = announcements;
    block.append(paragraph);
  } else {
    const writingLines = document.createElement("div");
    writingLines.className = "agenda-writing-lines";
    writingLines.setAttribute("aria-label", "Espaço para escrever anúncios à mão");

    for (let line = 0; line < 3; line += 1) {
      writingLines.append(document.createElement("span"));
    }

    block.append(writingLines);
  }

  container.append(block);
}

function createHymnRow(label, hymnName, hymnNumber) {
  const hymnRow = document.createElement("div");
  hymnRow.className = "agenda-entry agenda-hymn-row";

  const hymnLabel = document.createElement("span");
  hymnLabel.className = "agenda-entry-label";
  hymnLabel.textContent = `${label}:`;

  const hymnTitle = document.createElement("p");
  hymnTitle.className = "agenda-entry-value";
  hymnTitle.textContent = hymnName || "A definir";

  const hymnNumberValue = document.createElement("span");
  hymnNumberValue.className = "agenda-hymn-number";
  hymnNumberValue.textContent = hymnNumber ? `nº ${hymnNumber}` : "";

  hymnRow.append(hymnLabel, hymnTitle, hymnNumberValue);
  return hymnRow;
}

function createAgendaWatermark() {
  const watermark = document.createElement("img");
  watermark.className = "agenda-watermark";
  watermark.src = "salt-lake-temple-watermark.jpg";
  watermark.alt = "";
  watermark.setAttribute("aria-hidden", "true");
  return watermark;
}

function addOpeningBlock(container, hymnName, hymnNumber, prayer) {
  const block = document.createElement("section");
  block.className = "agenda-message-block agenda-opening-block";

  const heading = document.createElement("h3");
  heading.textContent = "Abertura";
  block.append(heading, createHymnRow("Primeiro hino", hymnName, hymnNumber));
  const prayerRow = document.createElement("div");
  prayerRow.className = "agenda-entry agenda-prayer-row";

  const prayerLabel = document.createElement("span");
  prayerLabel.className = "agenda-entry-label";
  prayerLabel.textContent = "Primeira oração:";

  const prayerValue = document.createElement("p");
  prayerValue.className = "agenda-entry-value";
  prayerValue.textContent = prayer || "A definir";
  prayerRow.append(prayerLabel, prayerValue);

  block.append(prayerRow);
  container.append(block);
}

function addSacramentalBlock(container, hymnName, hymnNumber) {
  const block = document.createElement("section");
  block.className = "agenda-message-block agenda-sacramental-block";

  const heading = document.createElement("h3");
  heading.textContent = "Sacramento";
  block.append(heading, createHymnRow("Hino sacramental", hymnName, hymnNumber));

  const message = document.createElement("p");
  message.textContent = "O Sacramento será abençoado e distribuído a todos!";
  block.append(message);
  container.append(block);
}

function createAssignmentFormRows(prefix, sectionLabel, fields, count) {
  const rows = document.querySelector(`#${prefix}-entry-fields`);

  for (let index = 1; index <= count; index += 1) {
    const row = document.createElement("tr");

    for (const field of fields) {
      const cell = document.createElement("td");
      const input = document.createElement("input");
      input.id = `${prefix}-${field}-${index}`;
      input.name = input.id;
      input.type = "text";
      const fieldLabel = {
        name: "Nome",
        calling: "Chamado",
        type: "Tipo de ordenança",
        officiant: "Quem realiza",
        notes: "Observações"
      }[field];
      input.setAttribute("aria-label", `${sectionLabel} ${index} - ${fieldLabel}`);
      cell.append(input);
      row.append(cell);
    }

    rows.append(row);
  }
}

function getAssignmentEntries(prefix, fields, count) {
  return Array.from({ length: count }, (_, index) =>
    Object.fromEntries(fields.map((field) => [field, fieldValue(`${prefix}-${field}-${index + 1}`)]))
  );
}

function addAssignmentTable(container, entries, label, columns) {
  const table = document.createElement("table");
  table.className = "agenda-assignment-table";
  table.setAttribute("aria-label", label);
  table.setAttribute("role", "table");
  table.style.setProperty("--column-count", String(columns.length));
  table.style.setProperty("--row-count", String(entries.length));

  const header = document.createElement("thead");
  header.setAttribute("role", "rowgroup");
  const headerRow = document.createElement("tr");
  headerRow.setAttribute("role", "row");
  for (const title of columns.map((column) => column.label)) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.setAttribute("role", "columnheader");
    cell.textContent = title;
    headerRow.append(cell);
  }
  header.append(headerRow);
  table.append(header);

  const body = document.createElement("tbody");
  body.setAttribute("role", "rowgroup");
  for (const entry of entries) {
    const row = document.createElement("tr");
    row.setAttribute("role", "row");
    for (const column of columns) {
      const cell = document.createElement("td");
      cell.setAttribute("role", "cell");
      cell.textContent = entry[column.field];
      if (entry[column.field]) {
        cell.title = entry[column.field];
      }
      row.append(cell);
    }
    body.append(row);
  }
  table.append(body);
  container.append(table);
}

function addContinuationBlock(container, supportEntries, releaseEntries, ordinanceEntries) {
  const continuation = document.createElement("div");
  continuation.className = "agenda-continuation";
  continuation.append(createAgendaWatermark());

  const pageContent = document.createElement("div");
  pageContent.className = "agenda-page-content agenda-continuation-content";

  for (const { title, entries, columns } of [
    { title: "Apoios", entries: supportEntries, columns: [{ field: "name", label: "Nome" }, { field: "calling", label: "Chamado" }] },
    { title: "Desobrigações", entries: releaseEntries, columns: [{ field: "name", label: "Nome" }, { field: "calling", label: "Chamado" }] },
    { title: "Ordenanças", entries: ordinanceEntries, columns: [{ field: "type", label: "Tipo de ordenança" }, { field: "officiant", label: "Quem realiza" }, { field: "notes", label: "Observações" }] }
  ]) {
    const card = document.createElement("section");
    card.className = "agenda-message-block agenda-continuation-card";

    const heading = document.createElement("h3");
    heading.textContent = title;
    card.append(heading);
    addAssignmentTable(card, entries, title, columns);
    pageContent.append(card);
  }

  const testimonies = document.createElement("section");
  testimonies.className = "agenda-message-block agenda-continuation-card agenda-testimonies-card";
  const testimoniesHeading = document.createElement("h3");
  testimoniesHeading.textContent = "Testemunhos";
  testimonies.append(testimoniesHeading);

  const testimonyLines = document.createElement("table");
  testimonyLines.className = "agenda-testimony-lines";
  testimonyLines.setAttribute("aria-label", "Espaço para escrever testemunhos à mão");
  testimonyLines.setAttribute("role", "table");
  testimonyLines.style.setProperty("--row-count", "15");
  const testimonyBody = document.createElement("tbody");
  testimonyBody.setAttribute("role", "rowgroup");
  for (let line = 0; line < 15; line += 1) {
    const row = document.createElement("tr");
    row.setAttribute("role", "row");
    const cell = document.createElement("td");
    cell.setAttribute("role", "cell");
    row.append(cell);
    testimonyBody.append(row);
  }
  testimonyLines.append(testimonyBody);
  testimonies.append(testimonyLines);
  pageContent.append(testimonies);

  continuation.append(pageContent);
  container.append(continuation);
}

createAssignmentFormRows("support", "Apoio", ["name", "calling"], 10);
createAssignmentFormRows("release", "Desobrigação", ["name", "calling"], 10);
createAssignmentFormRows("ordinance", "Ordenança", ["type", "officiant", "notes"], 3);

function renderAgenda() {
  previewContent.replaceChildren();
  previewContinuation.replaceChildren();
  const date = fieldValue("meeting-date");
  const formattedDate = date
    ? new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", {
      day: "numeric",
      month: "long",
      year: "numeric"
    })
    : "";
  addWelcomeBlock(
    previewContent,
    fieldValue("ward"),
    formattedDate,
    fieldValue("leaders-present")
  );
  const assignments = document.createElement("section");
  assignments.className = "agenda-message-block agenda-assignments-block";
  const assignmentsHeading = document.createElement("h3");
  assignmentsHeading.textContent = "Designações";
  assignments.append(assignmentsHeading);
  for (const entry of [
    { label: "Presidida", value: fieldValue("president") },
    { label: "Dirigida", value: fieldValue("conducting") },
    { label: "Regente", value: fieldValue("regent") },
    { label: "Organista", value: fieldValue("organist") },
    { label: "Recepção", value: fieldValue("receptionist") }
  ]) {
    addEntry(assignments, entry.label, entry.value);
  }
  previewContent.append(assignments);
  addAnnouncementsBlock(previewContent, fieldValue("announcements"));
  const openingHymnName = fieldValue("opening-hymn-name");
  const openingHymnNumber = fieldValue("opening-hymn-number");
  const supportEntries = getAssignmentEntries("support", ["name", "calling"], 10);
  const releaseEntries = getAssignmentEntries("release", ["name", "calling"], 10);
  const ordinanceEntries = getAssignmentEntries("ordinance", ["type", "officiant", "notes"], 3);
  addOpeningBlock(
    previewContent,
    openingHymnName,
    openingHymnNumber,
    fieldValue("opening-prayer")
  );
  addSacramentalBlock(
    previewContent,
    fieldValue("sacramental-hymn"),
    fieldValue("sacramental-hymn-number")
  );
  addDetailsCard(previewContent, "Oradores", [
    {
      label: "Primeiro orador",
      value: fieldValue("speaker-1-name"),
      theme: fieldValue("speaker-1-topic")
    },
    {
      label: "Segundo orador",
      value: fieldValue("speaker-2-name"),
      theme: fieldValue("speaker-2-topic")
    },
    {
      label: "Hino especial",
      value: fieldValue("special-hymn"),
      hymnNumber: fieldValue("special-hymn-number")
    }
  ]);
  addDetailsCard(previewContent, "Encerramento", [
    {
      label: "Último orador",
      value: fieldValue("speaker-3-name"),
      theme: fieldValue("speaker-3-topic")
    },
    {
      label: "Último hino",
      value: fieldValue("closing-hymn"),
      hymnNumber: fieldValue("closing-hymn-number")
    },
    { label: "Última oração", value: fieldValue("closing-prayer") }
  ]);
  addContinuationBlock(previewContinuation, supportEntries, releaseEntries, ordinanceEntries);

  preview.hidden = false;
  placeholder.hidden = true;
}

const exampleValues = {
  president: "William Serafim Mesquita",
  conducting: "Geraldo Antônio Claret Mesquita",
  regent: "Inêz Gruchka",
  organist: "Elaine Aparecida de Oliveira Mesquita",
  receptionist: "Geraldo Donizetti da Silva",
  "meeting-date": "2026-12-30",
  ward: "Guararema",
  "leaders-present": "Presidente Exemplo e líderes convidados",
  announcements: "Mutirão da capela no sábado, às 9h.\nAtividade da ala na próxima sexta-feira.",
  "opening-hymn-name": "Vinde, Ó Santos",
  "opening-hymn-number": "20",
  "opening-prayer": "Irmã Exemplo",
  "sacramental-hymn": "Ó Deus Senhor Eterno",
  "sacramental-hymn-number": "98",
  "special-hymn": "Sou um Filho de Deus",
  "special-hymn-number": "193",
  "closing-hymn": "Comigo Habita",
  "closing-hymn-number": "97",
  "support-name-1": "Carlos Exemplo",
  "support-calling-1": "Professor",
  "release-name-1": "Pedro Exemplo",
  "release-calling-1": "Secretário",
  "ordinance-type-1": "Bênção",
  "ordinance-officiant-1": "Carlos Exemplo",
  "ordinance-notes-1": "Durante a reunião",
  "speaker-1-name": "Evaldo Lucas de souza",
  "speaker-1-topic": "A importância da oração diária",
  "speaker-2-name": "Eliene de jesus Santos",
  "speaker-2-topic": "Servir ao próximo com amor",
  "speaker-3-name": "Rafael Moroni Alves Mesquita",
  "speaker-3-topic": "Encontrar paz em Jesus Cristo",
  "closing-prayer": "Ariannys Milena Torres Valest"
};

for (const [id, value] of Object.entries(exampleValues)) {
  const field = document.querySelector(`#${id}`);
  if (field instanceof HTMLSelectElement && value) {
    const exampleOption = document.createElement("option");
    exampleOption.value = value;
    exampleOption.textContent = value;
    field.append(exampleOption);
  }
  field.value = value;
}

function updateAgendaStep(stepIndex, focusHeading = false) {
  activeAgendaStep = stepIndex;

  agendaSteps.forEach((section, index) => {
    section.hidden = index !== activeAgendaStep;
    const progressItem = agendaProgress.children[index];
    progressItem.classList.toggle("is-current", index === activeAgendaStep);
    progressItem.classList.toggle("is-complete", index < activeAgendaStep);
    if (index === activeAgendaStep) {
      progressItem.setAttribute("aria-current", "step");
    } else {
      progressItem.removeAttribute("aria-current");
    }
  });

  previousStepButton.disabled = activeAgendaStep === 0;
  nextStepButton.hidden = activeAgendaStep === agendaSteps.length - 1;
  reviewAgendaButton.hidden = activeAgendaStep !== agendaSteps.length - 1;
  draftStatus.textContent = `Etapa ${activeAgendaStep + 1} de ${agendaSteps.length}`;

  if (focusHeading) {
    const heading = agendaSteps[activeAgendaStep].querySelector("h2");
    heading.tabIndex = -1;
    heading.focus();
  }
}

for (const [index, section] of agendaSteps.entries()) {
  const item = document.createElement("li");
  item.textContent = section.querySelector("h2").textContent;
  item.setAttribute("aria-label", `Etapa ${index + 1}: ${item.textContent}`);
  agendaProgress.append(item);
}

function saveDraft() {
  if (!draftStorageAvailable) {
    return;
  }

  const values = getFormValues();

  try {
    window.localStorage.setItem(draftStorageKey, JSON.stringify(values));
    draftStatus.textContent = `Etapa ${activeAgendaStep + 1} de ${agendaSteps.length} · Rascunho salvo neste navegador`;
  } catch (error) {
    draftStorageAvailable = false;
    draftStatus.textContent = "Não foi possível salvar o rascunho neste navegador.";
    console.error("Falha ao salvar o rascunho da agenda.", error);
  }
}

function restoreDraft() {
  try {
    const serializedDraft = window.localStorage.getItem(draftStorageKey);
    if (!serializedDraft) {
      return false;
    }

    const values = JSON.parse(serializedDraft);
    if (!values || typeof values !== "object" || Array.isArray(values)) {
      throw new TypeError("O rascunho salvo não contém um objeto de campos válido.");
    }

    setFormValues(values);

    demoNotice.textContent = "Rascunho anterior recuperado deste navegador. Confira os dados antes de salvar.";
    draftStatus.textContent = "Rascunho recuperado deste navegador";
    return true;
  } catch (error) {
    draftStorageAvailable = false;
    draftStatus.textContent = "Não foi possível recuperar o rascunho salvo.";
    console.error("Falha ao recuperar o rascunho da agenda.", error);
    return false;
  }
}

function normalizePersonName(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function updateFrequentNameSuggestions() {
  for (const { field, list } of nameSuggestionFields) {
    const counts = new Map();
    if (currentUser && currentWardName) {
      for (const agenda of savedAgendaRecords) {
        if (normalizeWardName(agenda.ward) !== normalizeWardName(currentWardName)) {
          continue;
        }
        const name = agenda.form_data?.[field]?.trim();
        if (!name) {
          continue;
        }
        const key = normalizePersonName(name);
        const existing = counts.get(key);
        counts.set(key, { name: existing?.name || name, count: (existing?.count || 0) + 1 });
      }
    }

    const options = [...counts.values()]
      .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, "pt-BR"))
      .map(({ name }) => {
        const option = document.createElement("option");
        option.value = name;
        return option;
      });
    document.querySelector(`#${list}`).replaceChildren(...options);
  }
}

function updateAccountUI() {
  const isSignedIn = Boolean(currentUser);
  authForm.hidden = isSignedIn;
  signedInControls.hidden = !isSignedIn;
  const displayName = currentUser?.user_metadata?.display_name || currentUser?.email || "";
  signedInName.textContent = displayName ? `Olá, ${displayName}.` : "";
  wardSelect.disabled = Boolean(currentUser && currentWardId);
  if (isSignedIn) {
    accountStatus.textContent = currentWardName
      ? `A sessão está usando a ala ${currentWardName}.`
      : "Selecione e salve sua ala para consultar as agendas.";
  } else if (window.bispadoSupabase) {
    accountStatus.textContent = "Informe seu nome e ala para acessar as agendas compartilhadas.";
  } else {
    accountStatus.textContent = "Supabase indisponível: as agendas salvas na nuvem não podem ser acessadas.";
  }
}

function renderAccountWardOptions() {
  for (const select of [onboardingWardSelect, accountWardSelect]) {
    const prompt = document.createElement("option");
    prompt.value = "";
    prompt.textContent = "Selecione sua ala";
    select.replaceChildren(prompt);
    for (const ward of wardRecords) {
      const option = document.createElement("option");
      option.value = ward.id;
      option.textContent = ward.name;
      select.append(option);
    }
    select.value = currentWardId || "";
  }
}

function changeDraftScope(nextDraftKey) {
  if (draftStorageKey === nextDraftKey) {
    return;
  }
  switchingAccount = true;
  form.reset();
  switchingAccount = false;
  draftStorageKey = nextDraftKey;
  currentAgendaId = null;
  currentAgendaVersion = null;
  saveAgendaButton.disabled = false;
  saveAgendaButton.textContent = "Salvar agenda";
  saveAgendaStatus.textContent = "";
  const restoredDraft = restoreDraft();
  if (restoredDraft) {
    renderAgenda();
  } else {
    preview.hidden = true;
    placeholder.hidden = false;
    demoNotice.hidden = true;
  }
  updateAgendaStep(0);
}

async function loadCurrentUserWard() {
  currentWardId = null;
  currentWardName = "";
  wardSelect.disabled = false;
  renderAccountWardOptions();
  updateAccountUI();
  updateFrequentNameSuggestions();
  if (!currentUser) {
    return false;
  }

  const unassignedDraftKey = `${anonymousDraftStorageKey}-${currentUser.id}-unassigned`;
  accountWardStatus.textContent = "Carregando sua ala...";
  const { data, error } = await window.bispadoSupabase
    .from("user_ward_settings")
    .select("ward_id")
    .eq("user_id", currentUser.id)
    .maybeSingle();
  if (error) {
    changeDraftScope(unassignedDraftKey);
    accountWardStatus.textContent = "Não foi possível carregar sua ala. Verifique a migração e sua conexão.";
    console.error("Falha ao carregar a ala do perfil.", error);
    return false;
  }
  if (!data) {
    changeDraftScope(unassignedDraftKey);
    accountWardStatus.textContent = "Escolha sua ala. Você poderá alterá-la depois.";
    return false;
  }

  let ward = wardRecords.find((entry) => entry.id === data.ward_id);
  if (!ward) {
    const result = await window.bispadoSupabase
      .from("wards")
      .select("id, name")
      .eq("id", data.ward_id)
      .single();
    if (result.error) {
      changeDraftScope(unassignedDraftKey);
      accountWardStatus.textContent = "Não foi possível localizar a ala desta conta.";
      console.error("Falha ao localizar a ala da conta.", result.error);
      return false;
    }
    ward = result.data;
  }

  currentWardId = ward.id;
  currentWardName = ward.name;
  changeDraftScope(`${anonymousDraftStorageKey}-${currentUser.id}-${ward.id}`);
  accountWardSelect.value = currentWardId;
  onboardingWardSelect.value = currentWardId;
  wardSelect.value = currentWardName;
  wardSelect.disabled = true;
  accountWardStatus.textContent = "Nome e ala podem ser alterados neste painel.";
  updateAccountUI();
  updateFrequentNameSuggestions();
  return true;
}

async function saveCurrentUserProfile() {
  if (!currentUser) {
    accountWardStatus.textContent = "Informe seu nome e ala para continuar.";
    return;
  }
  const name = accountNameInput.value.trim();
  const ward = wardRecords.find((entry) => entry.id === accountWardSelect.value);
  if (!name) {
    accountWardStatus.textContent = "Informe seu nome.";
    accountNameInput.focus();
    return;
  }
  if (!ward) {
    accountWardStatus.textContent = "Selecione uma ala da lista.";
    return;
  }

  saveAccountWardButton.disabled = true;
  accountWardStatus.textContent = "Salvando seu nome e ala...";
  if (currentUser.user_metadata?.display_name !== name) {
    const { data: profileData, error: profileError } = await window.bispadoSupabase.auth.updateUser({
      data: { display_name: name }
    });
    if (profileError) {
      accountWardStatus.textContent = `Não foi possível salvar seu nome: ${profileError.message}`;
      console.error("Falha ao salvar o nome do perfil.", profileError);
      saveAccountWardButton.disabled = false;
      return;
    }
    currentUser = profileData.user;
  }

  const { error } = await window.bispadoSupabase
    .from("user_ward_settings")
    .upsert({ user_id: currentUser.id, ward_id: ward.id }, { onConflict: "user_id" });
  if (error) {
    accountWardStatus.textContent = `Nome salvo, mas não foi possível salvar a ala: ${error.message}`;
    console.error("Falha ao salvar a ala do perfil.", error);
    saveAccountWardButton.disabled = false;
    return;
  }

  currentWardId = ward.id;
  currentWardName = ward.name;
  changeDraftScope(`${anonymousDraftStorageKey}-${currentUser.id}-${ward.id}`);
  wardSelect.value = ward.name;
  wardSelect.disabled = true;
  savedAgendaRecords = [];
  savedAgendasList.replaceChildren();
  savedAgendasStatus.textContent = "Carregando agendas da ala selecionada...";
  accountStatus.textContent = `Nome e ala salvos. Agendas compartilhadas da ala ${ward.name}.`;
  accountWardStatus.textContent = `Nome salvo. Agendas e sugestões agora são da ala ${ward.name}.`;
  updateAccountUI();
  updateFrequentNameSuggestions();
  await refreshSavedAgendas();
  saveAccountWardButton.disabled = false;
}

async function startSession(event) {
  event.preventDefault();
  if (!window.bispadoSupabase) {
    accountStatus.textContent = "Não foi possível continuar: o Supabase não está configurado.";
    return;
  }

  const name = onboardingName.value.trim();
  const ward = wardRecords.find((entry) => entry.id === onboardingWardSelect.value);
  if (!name) {
    accountStatus.textContent = "Informe seu nome.";
    onboardingName.focus();
    return;
  }
  if (!ward) {
    accountStatus.textContent = "Selecione uma ala cadastrada.";
    onboardingWardSelect.focus();
    return;
  }

  startSessionButton.disabled = true;
  accountStatus.textContent = "Preparando suas agendas...";
  const { data, error } = await window.bispadoSupabase.auth.signInAnonymously({
    options: { data: { display_name: name } }
  });
  if (error) {
    accountStatus.textContent = `Não foi possível iniciar: ${error.message}. Confira se o provedor Anonymous está habilitado nas configurações de autenticação do Supabase.`;
    console.error("Falha ao iniciar uma sessão anônima.", error);
    startSessionButton.disabled = false;
    return;
  }
  currentUser = data.user;
  accountNameInput.value = name;
  accountWardSelect.value = ward.id;
  updateAccountUI();
  await saveCurrentUserProfile();
  startSessionButton.disabled = false;
}

async function signOut() {
  const { error } = await window.bispadoSupabase.auth.signOut();
  if (error) {
    accountStatus.textContent = `Não foi possível trocar a pessoa neste dispositivo: ${error.message}`;
    console.error("Falha ao encerrar a sessão.", error);
  }
}

function formatMeetingDate(date) {
  if (!date) {
    return "Data não informada";
  }
  return new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function openSavedAgenda(agenda) {
  setFormValues(agenda.form_data);
  currentAgendaId = agenda.id;
  currentAgendaVersion = agenda.version;
  saveAgendaButton.disabled = false;
  saveAgendaButton.textContent = "Salvar alterações";
  demoNotice.hidden = true;
  updateAgendaStep(0);
  renderAgenda();
  document.querySelector("#create-agenda-button").textContent = "Editar agenda";
  showScreen("agenda");
  saveAgendaStatus.textContent = `Agenda de ${formatMeetingDate(agenda.meeting_date)} carregada. Pessoas da mesma ala podem colaborar no preenchimento.`;
  updateFrequentNameSuggestions();
}

function renderSavedAgendas() {
  savedAgendasList.replaceChildren();
  if (!currentUser) {
    savedAgendasStatus.textContent = "Informe seu nome e ala para consultar as agendas.";
    return;
  }
  if (!savedAgendaRecords.length) {
    savedAgendasStatus.textContent = currentWardName
      ? `Ainda não há agendas salvas na ala ${currentWardName}.`
      : "Escolha e salve sua ala para consultar agendas.";
    return;
  }

  const selectedDate = savedAgendaDateFilter.value;
  const filteredAgendas = selectedDate
    ? savedAgendaRecords.filter((agenda) => agenda.meeting_date === selectedDate)
    : savedAgendaRecords;
  if (!filteredAgendas.length) {
    savedAgendasStatus.textContent = `Nenhuma agenda encontrada para ${formatMeetingDate(selectedDate)} na ala ${currentWardName}.`;
    return;
  }

  savedAgendasStatus.textContent = `${filteredAgendas.length} agenda(s) disponível(is) na ala ${currentWardName}${selectedDate ? ` para ${formatMeetingDate(selectedDate)}` : ""}.`;
  for (const agenda of filteredAgendas) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.className = "saved-agenda-item";
    button.type = "button";
    button.textContent = `${formatMeetingDate(agenda.meeting_date)} · ${agenda.ward}${agenda.user_id === currentUser.id ? " · iniciada por você" : ""}`;
    button.addEventListener("click", () => openSavedAgenda(agenda));
    item.append(button);
    savedAgendasList.append(item);
  }
}

async function refreshSavedAgendas() {
  if (!currentUser) {
    savedAgendaRecords = [];
    renderSavedAgendas();
    updateFrequentNameSuggestions();
    return;
  }
  if (!currentWardId || !currentWardName) {
    savedAgendaRecords = [];
    savedAgendasList.replaceChildren();
    savedAgendasStatus.textContent = "Escolha e salve sua ala no painel da conta para ver as agendas.";
    updateFrequentNameSuggestions();
    return;
  }

  savedAgendasStatus.textContent = "Carregando agendas salvas...";
  const pageSize = 500;
  const agendas = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await window.bispadoSupabase
      .from("sacramental_agendas")
      .select("id, user_id, ward, meeting_date, form_data, updated_at, version")
      .eq("ward", currentWardName)
      .order("meeting_date", { ascending: false })
      .order("updated_at", { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (error) {
      savedAgendasStatus.textContent = "Não foi possível carregar as agendas. Verifique a migração e sua conexão.";
      console.error("Falha ao carregar as agendas salvas.", error);
      return;
    }
    agendas.push(...data);
    if (data.length < pageSize) {
      break;
    }
  }

  savedAgendaRecords = agendas;
  renderSavedAgendas();
  updateFrequentNameSuggestions();
}

async function saveAgenda() {
  if (!currentUser) {
    saveAgendaStatus.textContent = "Informe seu nome e ala para salvar a agenda.";
    return;
  }
  if (!currentWardId || !currentWardName) {
    saveAgendaStatus.textContent = "Escolha e salve sua ala no painel da conta antes de salvar agendas.";
    return;
  }
  const ward = currentWardName;
  const meetingDate = fieldValue("meeting-date");
  if (!meetingDate) {
    saveAgendaStatus.textContent = "Informe a data antes de salvar.";
    updateAgendaStep(0, true);
    return;
  }

  saveAgendaButton.disabled = true;
  saveAgendaStatus.textContent = "Salvando agenda compartilhada da ala...";
  const agendaValues = getFormValues();
  const agendaData = currentAgendaId
    ? { meeting_date: meetingDate, form_data: agendaValues }
    : { user_id: currentUser.id, ward, meeting_date: meetingDate, form_data: agendaValues };
  const result = currentAgendaId
    ? await window.bispadoSupabase
      .from("sacramental_agendas")
      .update(agendaData)
      .eq("id", currentAgendaId)
      .eq("version", currentAgendaVersion)
      .select("id, updated_at, version")
      .single()
    : await window.bispadoSupabase
      .from("sacramental_agendas")
      .insert(agendaData)
      .select("id, updated_at, version")
      .single();

  if (result.error) {
    saveAgendaStatus.textContent = result.error.code === "23505"
      ? "Já existe uma agenda para esta ala e data. Atualize a lista e abra a agenda existente para colaborar."
      : result.error.code === "PGRST116"
        ? "Outra pessoa salvou enquanto você preenchia; suas alterações não foram enviadas. Copie o que digitou, atualize a lista, abra a versão mais recente e reaplique suas mudanças."
        : `Não foi possível salvar: ${result.error.message}`;
    console.error("Falha ao salvar uma agenda.", result.error);
  } else {
    currentAgendaId = result.data.id;
    currentAgendaVersion = result.data.version;
    saveAgendaButton.textContent = "Salvar alterações";
    saveAgendaStatus.textContent = `Alterações salvas na agenda da ala ${ward}.`;
    await refreshSavedAgendas();
  }
  saveAgendaButton.disabled = false;
}

function normalizeWardName(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function renderWardOptions(wards, selectedName = wardSelect.value) {
  const prompt = document.createElement("option");
  prompt.value = "";
  prompt.textContent = "Selecione uma ala";
  wardSelect.replaceChildren(prompt);

  for (const ward of wards) {
    const option = document.createElement("option");
    option.value = ward.name;
    option.textContent = ward.name;
    wardSelect.append(option);
  }

  const existingOption = [...wardSelect.options].find((option) =>
    normalizeWardName(option.value) === normalizeWardName(selectedName)
  );
  if (selectedName && !existingOption) {
    const draftOption = document.createElement("option");
    draftOption.value = selectedName;
    draftOption.textContent = `${selectedName} (não sincronizada)`;
    wardSelect.append(draftOption);
  }

  wardSelect.value = existingOption?.value || selectedName || "";
}

async function loadWardCatalog(selectedName) {
  const preferredName = selectedName ?? wardSelect.value;
  if (!window.bispadoSupabase) {
    wardCatalogStatus.textContent = "Configure a URL e a chave pública do Supabase para carregar e cadastrar alas.";
    renderWardOptions([], preferredName);
    return false;
  }

  wardCatalogStatus.textContent = "Carregando alas cadastradas...";
  const { data, error } = await window.bispadoSupabase
    .from("wards")
    .select("id, name")
    .order("name", { ascending: true });

  if (error) {
    wardCatalogStatus.textContent = "Não foi possível carregar as alas. Verifique a migração do banco e a conexão.";
    console.error("Falha ao carregar o catálogo de alas do Supabase.", error);
    renderWardOptions([], preferredName);
    return false;
  }

  wardRecords = data;
  renderWardOptions(data, currentWardName || preferredName);
  renderAccountWardOptions();
  wardCatalogStatus.textContent = `${data.length} ${data.length === 1 ? "ala cadastrada" : "alas cadastradas"}.`;
  return true;
}

async function addWard() {
  const name = newWardName.value.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) {
    wardCatalogStatus.textContent = "Informe um nome de ala entre 2 e 80 caracteres.";
    newWardName.focus();
    return;
  }

  if (!window.bispadoSupabase) {
    wardCatalogStatus.textContent = "Não foi possível cadastrar: configure a URL e a chave pública do Supabase.";
    return;
  }

  const alreadyListed = [...wardSelect.options].find((option) =>
    normalizeWardName(option.value) === normalizeWardName(name)
  );
  if (alreadyListed) {
    wardSelect.value = alreadyListed.value;
    wardCatalogStatus.textContent = "Essa ala já está na lista.";
    return;
  }

  saveWardButton.disabled = true;
  wardCatalogStatus.textContent = "Cadastrando ala...";
  const { error } = await window.bispadoSupabase.from("wards").insert({ name });
  if (error) {
    if (error.code === "23505") {
      await loadWardCatalog(name);
      wardCatalogStatus.textContent = "Essa ala já foi cadastrada.";
    } else {
      wardCatalogStatus.textContent = `Não foi possível cadastrar a ala: ${error.message}`;
      console.error("Falha ao cadastrar uma ala no Supabase.", error);
    }
    saveWardButton.disabled = false;
    return;
  }

  const loaded = await loadWardCatalog(name);
  if (loaded) {
    wardCatalogStatus.textContent = `Ala “${name}” cadastrada e selecionada.`;
    wardAddControls.hidden = true;
    addWardToggle.setAttribute("aria-expanded", "false");
    newWardName.value = "";
    wardSelect.dispatchEvent(new Event("input", { bubbles: true }));
  }
  saveWardButton.disabled = false;
}

setupHymnFields();
updateAgendaStep(0);
restoreDraft();
for (const [nameId, numberId] of hymnFieldPairs) {
  const nameField = document.querySelector(`#${nameId}`);
  const numberField = document.querySelector(`#${numberId}`);
  const titleMatch = findHymnByTitle(nameField.value);
  const numberMatch = findHymnByNumber(numberField.value);
  if (titleMatch) {
    syncHymnFields(nameField, numberField, "name");
  } else if (!nameField.value && numberMatch) {
    syncHymnFields(nameField, numberField, "number");
  }
}
void loadWardCatalog();
updateAccountUI();
updateFrequentNameSuggestions();

authForm.addEventListener("submit", (event) => {
  if (authForm.reportValidity()) {
    void startSession(event);
  } else {
    event.preventDefault();
  }
});
signOutButton.addEventListener("click", () => {
  void signOut();
});
saveAgendaButton.addEventListener("click", () => {
  void saveAgenda();
});
saveAccountWardButton.addEventListener("click", () => {
  void saveCurrentUserProfile();
});
savedAgendaDateFilter.addEventListener("input", renderSavedAgendas);
document.querySelector("#clear-saved-agenda-date-filter").addEventListener("click", () => {
  savedAgendaDateFilter.value = "";
  renderSavedAgendas();
});
refreshAgendasButton.addEventListener("click", () => {
  void refreshSavedAgendas();
});
document.querySelector("#new-agenda-button").addEventListener("click", () => {
  currentAgendaId = null;
  currentAgendaVersion = null;
  saveAgendaButton.disabled = false;
  saveAgendaButton.textContent = "Salvar agenda";
  form.reset();
  wardSelect.value = currentWardName;
  demoNotice.hidden = true;
  saveAgendaStatus.textContent = "";
  renderAgenda();
  document.querySelector("#create-agenda-button").textContent = "Criar agenda";
  updateAgendaStep(0);
  updateFrequentNameSuggestions();
  showScreen("create");
});
wardSelect.addEventListener("change", updateFrequentNameSuggestions);
wardSelect.addEventListener("input", updateFrequentNameSuggestions);

if (window.bispadoSupabase) {
  window.bispadoSupabase.auth.onAuthStateChange((_event, session) => {
    const nextUser = session?.user || null;
    if (currentUser?.id !== nextUser?.id) {
      currentUser = nextUser;
      accountNameInput.value = nextUser?.user_metadata?.display_name || "";
      onboardingName.value = nextUser?.user_metadata?.display_name || "";
      currentAgendaId = null;
      currentAgendaVersion = null;
      currentWardId = null;
      currentWardName = "";
      savedAgendaRecords = [];
      draftStorageKey = currentUser
        ? `${anonymousDraftStorageKey}-${currentUser.id}-unassigned`
        : anonymousDraftStorageKey;
      switchingAccount = true;
      form.reset();
      switchingAccount = false;
      const restoredDraft = restoreDraft();
      if (restoredDraft) {
        renderAgenda();
      } else {
        preview.hidden = true;
        placeholder.hidden = false;
        demoNotice.hidden = true;
      }
      saveAgendaStatus.textContent = "";
      updateAgendaStep(0);
      renderSavedAgendas();
      renderAccountWardOptions();
    } else {
      currentUser = nextUser;
    }
    updateAccountUI();
    if (currentUser) {
      window.setTimeout(async () => {
        await loadCurrentUserWard();
        await refreshSavedAgendas();
      }, 0);
    } else {
      savedAgendaRecords = [];
      currentAgendaId = null;
      currentAgendaVersion = null;
      currentWardId = null;
      currentWardName = "";
      savedAgendaDateFilter.value = "";
      renderAccountWardOptions();
      renderSavedAgendas();
      updateFrequentNameSuggestions();
    }
  });
}

addWardToggle.addEventListener("click", () => {
  wardAddControls.hidden = !wardAddControls.hidden;
  addWardToggle.setAttribute("aria-expanded", String(!wardAddControls.hidden));
  if (!wardAddControls.hidden) {
    newWardName.focus();
  }
});

cancelWardButton.addEventListener("click", () => {
  wardAddControls.hidden = true;
  addWardToggle.setAttribute("aria-expanded", "false");
  newWardName.value = "";
  wardCatalogStatus.textContent = "";
  addWardToggle.focus();
});

saveWardButton.addEventListener("click", () => {
  void addWard();
});

newWardName.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    void addWard();
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  demoNotice.hidden = true;
  renderAgenda();
  document.querySelector("#create-agenda-button").textContent = "Editar agenda";
  showScreen("agenda");
});

form.addEventListener("input", () => {
  demoNotice.hidden = true;
  saveDraft();
});

form.addEventListener("reset", () => {
  currentAgendaId = null;
  currentAgendaVersion = null;
  saveAgendaButton.disabled = false;
  saveAgendaButton.textContent = "Salvar agenda";
  demoNotice.hidden = true;
  saveAgendaStatus.textContent = "";
  if (!switchingAccount) {
    try {
      window.localStorage.removeItem(draftStorageKey);
      draftStatus.textContent = "Rascunho removido deste navegador";
    } catch (error) {
      draftStorageAvailable = false;
      draftStatus.textContent = "Não foi possível remover o rascunho salvo.";
      console.error("Falha ao remover o rascunho da agenda.", error);
    }
    if (currentWardName) {
      wardSelect.value = currentWardName;
    }
  }
  updateAgendaStep(0);
  window.setTimeout(updateFrequentNameSuggestions, 0);
});

previousStepButton.addEventListener("click", () => {
  if (activeAgendaStep > 0) {
    updateAgendaStep(activeAgendaStep - 1, true);
  }
});

nextStepButton.addEventListener("click", () => {
  if (activeAgendaStep < agendaSteps.length - 1) {
    updateAgendaStep(activeAgendaStep + 1, true);
  }
});

document.querySelector("#create-agenda-button").addEventListener("click", () => {
  updateAgendaStep(0);
  document.querySelector("#create-agenda-button").textContent = preview.hidden ? "Criar agenda" : "Editar agenda";
  showScreen("create");
});

document.querySelector("#open-agenda-button").addEventListener("click", () => {
  showScreen("agenda");
});

document.querySelectorAll(".primary-nav [data-screen]").forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    showScreen(link.dataset.screen);
  });
});

document.querySelector("#cancel-agenda-button").addEventListener("click", () => {
  showScreen("agenda");
});

document.querySelector("#print-agenda").addEventListener("click", () => {
  const printWindow = window.open("about:blank", "_blank");

  if (!printWindow) {
    status.textContent = "Permita pop-ups para abrir a impressão da ata.";
    return;
  }

  const printDocument = printWindow.document;
  printDocument.documentElement.lang = "pt-BR";
  printDocument.head.replaceChildren();

  const base = printDocument.createElement("base");
  base.href = document.baseURI;

  const title = printDocument.createElement("title");
  title.textContent = "Agenda sacramental";

  const stylesheet = printDocument.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = new URL("styles.css", document.baseURI).href;

  printDocument.head.append(base, title, stylesheet);

  const main = printDocument.createElement("main");
  const screen = printDocument.createElement("section");
  screen.id = "agenda-screen";
  const panel = printDocument.createElement("aside");
  panel.className = "preview-panel";
  const printPreview = printDocument.createElement("article");
  printPreview.id = "agenda-preview";
  printPreview.className = "agenda-preview";
  printPreview.append(
    agendaFirstPage.cloneNode(true),
    previewContinuation.cloneNode(true)
  );
  panel.append(printPreview);
  screen.append(panel);
  main.append(screen);
  printDocument.body.replaceChildren(main);

  stylesheet.addEventListener("load", async () => {
    try {
      await Promise.all(Array.from(printDocument.images, (image) => image.decode()));
      await printDocument.fonts.ready;

      const fitPageOne = () => {
        const root = printDocument.documentElement;
        const pageContent = printDocument.querySelector(".agenda-first-page > .agenda-page-content");
        let minimumScale = 0.5;
        let maximumScale = 1;
        root.style.setProperty("--print-font-size", "16px");

        if (pageContent.scrollHeight > pageContent.clientHeight + 1) {
          for (let attempt = 0; attempt < 14; attempt += 1) {
            const scale = (minimumScale + maximumScale) / 2;
            root.style.setProperty("--print-font-size", `${16 * scale}px`);

            if (pageContent.scrollHeight <= pageContent.clientHeight + 1) {
              minimumScale = scale;
            } else {
              maximumScale = scale;
            }
          }

          root.style.setProperty("--print-font-size", `${16 * minimumScale}px`);
        }
      };

      printWindow.addEventListener("beforeprint", () => {
        fitPageOne();
      }, { once: true });
      printWindow.addEventListener("afterprint", () => printWindow.close(), { once: true });
      printWindow.focus();
      printWindow.print();
    } catch (error) {
      printWindow.close();
      status.textContent = "Não foi possível preparar a impressão da ata.";
      console.error("Falha ao preparar a impressão da ata.", error);
    }
  }, { once: true });

  stylesheet.addEventListener("error", () => {
    printWindow.close();
    status.textContent = "Não foi possível carregar o estilo de impressão da ata.";
  }, { once: true });
});

window.addEventListener("beforeprint", () => {
  const root = document.documentElement;
  const agendaPageContent = agendaFirstPage.querySelector(".agenda-page-content");
  const baseFontSize = 16;
  const printableHeight = (297 - 24) * 96 / 25.4 - 12;
  let minimumFit = 0.5;
  let maximumFit = 1;

  root.style.setProperty("--print-font-size", `${baseFontSize}px`);

  if (agendaPageContent.getBoundingClientRect().height > printableHeight) {
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const fit = (minimumFit + maximumFit) / 2;
      root.style.setProperty("--print-font-size", `${baseFontSize * fit}px`);

      if (agendaPageContent.getBoundingClientRect().height <= printableHeight) {
        minimumFit = fit;
      } else {
        maximumFit = fit;
      }
    }

    root.style.setProperty("--print-font-size", `${baseFontSize * minimumFit}px`);
  }
});

window.addEventListener("afterprint", () => {
  document.documentElement.style.removeProperty("--print-font-size");
});

renderAgenda();
