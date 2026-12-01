const CATEGORIES = [
  { key: "DAYTIME_ACTIVITY", label: "日中活動" },
  { key: "MEAL", label: "食事" },
  { key: "BATH", label: "入浴" },
  { key: "EXCRETION", label: "排泄" },
  { key: "HEALTH", label: "体調・バイタル" },
  { key: "MEDICATION", label: "服薬" },
  { key: "NIGHT", label: "夜間の様子" },
  { key: "CONTACT", label: "家族・外部との連絡" },
  { key: "OTHER", label: "その他" },
];

const ACTION_LABELS = { CREATED: "作成", UPDATED: "修正", CANCELLED: "取り消し" };

const FONT_SIZE_KEY = "fontSize";
const STAFF_NAME_KEY = "staffName";

const residentFilter = document.getElementById("resident-filter");
const dateInput = document.getElementById("record-date");
const staffInput = document.getElementById("staff-name");
const board = document.getElementById("record-board");
const toast = document.getElementById("toast");
const recordFormTemplate = document.getElementById("record-form-template");
const cancelFormTemplate = document.getElementById("cancel-form-template");
const historyDialog = document.getElementById("history-dialog");
const historyList = document.getElementById("history-list");

let residents = [];
const residentsById = new Map();
let currentRecords = [];
let currentDate = "";
let currentFilter = "";
let currentCategory = null;
let activeForm = null;
let isDirty = false;
let toastTimer = null;

// ---- ブラウザに覚えさせる ----

function saveSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    // 保存できない環境では、今の画面だけに反映する
  }
}

function loadSetting(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch (error) {
    return fallback;
  }
}

// ---- 文字の大きさ ----

function applyFontSize(size) {
  const html = document.documentElement;
  html.classList.remove("size-large", "size-xlarge");
  if (size !== "normal") {
    html.classList.add("size-" + size);
  }
  document.querySelectorAll(".font-size__button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.size === size);
  });
  saveSetting(FONT_SIZE_KEY, size);
}

// ---- 日付と時刻 ----

function twoDigits(number) {
  return String(number).padStart(2, "0");
}

function formatDate(date) {
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}

function currentTime() {
  const now = new Date();
  return `${twoDigits(now.getHours())}:${twoDigits(now.getMinutes())}`;
}

function formatDateTime(value) {
  const date = new Date(value.slice(0, 19));
  return `${date.getMonth() + 1}/${date.getDate()} ${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

// ---- 利用者 ----

function compareRooms(roomA, roomB) {
  return (roomA ?? "").localeCompare(roomB ?? "", "ja", { numeric: true });
}

function residentLabel(residentId) {
  const resident = residentsById.get(residentId);
  if (resident === undefined) {
    return "（不明な利用者）";
  }
  return `${resident.room ?? ""} ${resident.name}`.trim();
}

function residentName(residentId) {
  return residentsById.get(residentId)?.name ?? "不明な利用者";
}

// ---- 書きかけの確認 ----

function confirmDiscard() {
  if (!isDirty) {
    return true;
  }
  return window.confirm("まだ保存していない記録があります。保存せずに進みますか？");
}

function closeActiveForm() {
  if (activeForm === null) {
    return;
  }
  activeForm.form.remove();
  activeForm.hideTarget.hidden = false;
  activeForm = null;
  isDirty = false;
}

// ---- 日付と絞り込みの切り替え ----

function changeDate() {
  if (!confirmDiscard()) {
    dateInput.value = currentDate;
    return;
  }
  loadRecords();
}

function moveToDate(dateString) {
  if (!confirmDiscard()) {
    return;
  }
  dateInput.value = dateString;
  loadRecords();
}

function shiftDate(days) {
  const date = new Date(currentDate + "T00:00:00");
  date.setDate(date.getDate() + days);
  moveToDate(formatDate(date));
}

function changeFilter() {
  if (!confirmDiscard()) {
    residentFilter.value = currentFilter;
    return;
  }
  currentFilter = residentFilter.value;
  activeForm = null;
  isDirty = false;
  renderBoard();
}

// ---- サーバーからデータを取ってくる ----

async function loadResidents() {
  const response = await fetch("/api/residents");
  residents = await response.json();
  residents.sort((a, b) =>
    compareRooms(a.room, b.room) || (a.nameKana ?? "").localeCompare(b.nameKana ?? "", "ja"));

  residentsById.clear();
  for (const resident of residents) {
    residentsById.set(resident.id, resident);
    residentFilter.append(new Option(residentLabel(resident.id), resident.id));
  }
}

async function loadRecords() {
  if (!dateInput.value) {
    return;
  }
  currentDate = dateInput.value;
  loadDaySchedule(currentDate);
  activeForm = null;
  isDirty = false;

  try {
    const response = await fetch(`/api/records?date=${currentDate}`);
    if (!response.ok) {
      throw new Error();
    }
    currentRecords = await response.json();
    renderBoard();
  } catch (error) {
    board.textContent = "記録を読み込めませんでした。時間をおいてもう一度開いてください。";
  }
}

// ---- 部品を作る小さな道具 ----

function createSpan(className, text) {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;
  return span;
}

function createParagraph(className, text) {
  const paragraph = document.createElement("p");
  paragraph.className = className;
  paragraph.textContent = text;
  return paragraph;
}

function createButton(className, text, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = text;
  button.addEventListener("click", onClick);
  return button;
}

// ---- 画面に並べる ----

function visibleRecords() {
  const records = currentFilter === ""
    ? [...currentRecords]
    : currentRecords.filter((record) => record.residentId === currentFilter);
  records.sort((a, b) =>
    a.recordTime.localeCompare(b.recordTime) ||
    compareRooms(residentsById.get(a.residentId)?.room, residentsById.get(b.residentId)?.room));
  return records;
}
function renderBoard() {
  board.innerHTML = "";
  const records = visibleRecords();

  if (currentCategory === null) {
    renderCategoryMenu(records);
    return;
  }
  const category = CATEGORIES.find((item) => item.key === currentCategory);
  const items = records.filter((record) => record.category === category.key);
  renderCategoryDetail(category, items);
}

function openCategory(categoryKey) {
  if (!confirmDiscard()) {
    return;
  }
  currentCategory = categoryKey;
  activeForm = null;
  isDirty = false;
  renderBoard();
  window.scrollTo({ top: 0 });
}

function renderCategoryMenu(records) {
  const lead = createParagraph("category-menu__lead", "記録の種類を選んでください");

  const grid = document.createElement("div");
  grid.className = "category-menu";

  for (const category of CATEGORIES) {
    const items = records.filter((record) => record.category === category.key && !record.cancelled);
    const importantCount = items.filter((record) => record.important).length;

    const tile = createButton("category-tile", "", () => openCategory(category.key));
    tile.append(
      createSpan("category-tile__label", category.label),
      createSpan("category-tile__count", items.length === 0 ? "記録なし" : `${items.length}件`),
    );
    if (importantCount > 0) {
      tile.append(createSpan("category-tile__important", `●重要 ${importantCount}`));
    }
    grid.append(tile);
  }

  board.append(lead, grid);
}

function renderCategoryDetail(category, items) {
  const nav = document.createElement("div");
  nav.className = "category-nav";
  nav.append(createButton("category-nav__back", "← 種類の一覧に戻る", () => openCategory(null)));

  const switcher = document.createElement("div");
  switcher.className = "category-nav__switcher";
  for (const other of CATEGORIES) {
    const chip = createButton("category-nav__chip", other.label, () => openCategory(other.key));
    if (other.key === category.key) {
      chip.classList.add("is-current");
      chip.setAttribute("aria-current", "true");
    }
    switcher.append(chip);
  }
  nav.append(switcher);

  const section = document.createElement("section");
  section.className = "category";

  const header = document.createElement("div");
  header.className = "category__header";

  const title = document.createElement("h2");
  title.className = "category__title";
  title.textContent = category.label;

  const addButton = createButton("category__add", "＋ 記録を書く", () => {
    openCreateForm(category, header, addButton);
  });

  header.append(title, addButton);
  section.append(header);

  if (items.length === 0) {
    section.append(createParagraph("category__empty", "記録なし"));
  }
  for (const record of items) {
    section.append(renderRecord(record));
  }

  board.append(nav, section);
}

function renderRecord(record) {
  const article = document.createElement("article");
  article.className = "record";
  if (record.cancelled) {
    article.classList.add("record--cancelled");
  }

  const head = document.createElement("div");
  head.className = "record__head";
  head.append(
    createSpan("record__time", record.recordTime.slice(0, 5)),
    createSpan("record__resident", residentLabel(record.residentId)),
  );
  if (record.important) {
    head.append(createSpan("record__important", "●重要"));
  }
  head.append(createSpan("record__author", `${record.createdBy} 入力`));
  if (record.cancelled) {
    head.append(createSpan("record__badge", `取り消し済み（${record.cancelReason ?? "理由なし"}）`));
  } else if (record.updatedBy) {
    head.append(createButton("record__badge record__badge--button", `修正あり（${record.updatedBy}）`, () => {
      openHistory(record);
    }));
  }

  const content = createParagraph("record__content", record.content);

  const actions = document.createElement("div");
  actions.className = "record__actions";
  if (!record.cancelled) {
    actions.append(
      createButton("record__action", "直す", () => openEditForm(record, article)),
      createButton("record__action record__action--danger", "取り消す", () => openCancelForm(record, article, actions)),
    );
  }
  actions.append(createButton("record__action", "履歴", () => openHistory(record)));

  article.append(head, content, actions);
  return article;
}

// ---- 入力欄の共通の動き ----

function cloneTemplate(template) {
  return template.content.firstElementChild.cloneNode(true);
}

function mountForm(form, anchor, hideTarget) {
  hideTarget.hidden = true;
  anchor.after(form);
  activeForm = { form, hideTarget };
}

function setupCancelButton(form) {
  form.querySelector(".record-form__cancel").addEventListener("click", () => {
    if (!confirmDiscard()) {
      return;
    }
    closeActiveForm();
  });
}

function showFormError(form, message) {
  form.querySelector(".record-form__error").textContent = message;
}

function readStaffName(form) {
  const staffName = staffInput.value.trim();
  if (staffName === "") {
    showFormError(form, "上の「記入者」に名前を入れてください。");
    staffInput.focus();
    return null;
  }
  return staffName;
}

function readContent(form) {
  const content = form.elements.content.value.trim();
  if (content === "") {
    showFormError(form, "内容を入れてください。");
    form.elements.content.focus();
    return null;
  }
  return content;
}

// ---- 書く・直す・取り消す：入力欄を開く ----

function openCreateForm(category, header, addButton) {
  if (!confirmDiscard()) {
    return;
  }
  closeActiveForm();

  const form = cloneTemplate(recordFormTemplate);

  const residentSelect = form.elements.residentId;
  residentSelect.append(new Option("選んでください", ""));
  for (const resident of residents) {
    residentSelect.append(new Option(residentLabel(resident.id), resident.id));
  }
  residentSelect.value = currentFilter;

  form.elements.recordTime.value = currentTime();
  form.addEventListener("input", () => {
    isDirty = form.elements.content.value.trim() !== "";
  });
  setupCancelButton(form);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    createRecord(form, category);
  });

  mountForm(form, header, addButton);
  if (currentFilter === "") {
    residentSelect.focus();
  } else {
    form.elements.content.focus();
  }
}

function openEditForm(record, article) {
  if (!confirmDiscard()) {
    return;
  }
  closeActiveForm();

  const form = cloneTemplate(recordFormTemplate);
  form.querySelector(".record-form__resident").hidden = true;
  form.elements.recordTime.value = record.recordTime.slice(0, 5);
  form.elements.content.value = record.content;
  form.elements.important.checked = record.important;
  form.querySelector(".record-form__reason").hidden = false;
  form.querySelector(".record-form__save").textContent = `${residentName(record.residentId)}さんの記録を修正する`;

  form.addEventListener("input", () => {
    isDirty = true;
  });
  setupCancelButton(form);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    updateRecord(form, record);
  });

  mountForm(form, article, article);
  form.elements.content.focus();
}

function openCancelForm(record, article, actions) {
  if (!confirmDiscard()) {
    return;
  }
  closeActiveForm();

  const form = cloneTemplate(cancelFormTemplate);
  setupCancelButton(form);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    cancelRecord(form, record);
  });

  mountForm(form, article, actions);
  form.elements.reason.focus();
}

// ---- 書く・直す・取り消す：サーバーに送る ----

async function createRecord(form, category) {
  const residentId = form.elements.residentId.value;
  if (residentId === "") {
    showFormError(form, "利用者を選んでください。");
    form.elements.residentId.focus();
    return;
  }
  const staffName = readStaffName(form);
  if (staffName === null) {
    return;
  }
  const content = readContent(form);
  if (content === null) {
    return;
  }

  await sendForm(form, {
    url: "/api/records",
    method: "POST",
    body: {
      id: crypto.randomUUID(),
      residentId: residentId,
      recordDate: currentDate,
      recordTime: form.elements.recordTime.value,
      category: category.key,
      content: content,
      important: form.elements.important.checked,
      createdBy: staffName,
    },
  }, `${residentName(residentId)}さんの記録を保存しました（${currentTime()} ${staffName}）`);
}

async function updateRecord(form, record) {
  const staffName = readStaffName(form);
  if (staffName === null) {
    return;
  }
  const content = readContent(form);
  if (content === null) {
    return;
  }

  await sendForm(form, {
    url: `/api/records/${record.id}`,
    method: "PUT",
    body: {
      version: record.version,
      recordTime: form.elements.recordTime.value,
      category: record.category,
      content: content,
      important: form.elements.important.checked,
      updatedBy: staffName,
      reason: form.elements.reason.value || null,
    },
  }, `${residentName(record.residentId)}さんの記録を修正しました（${currentTime()} ${staffName}）`);
}

async function cancelRecord(form, record) {
  const staffName = readStaffName(form);
  if (staffName === null) {
    return;
  }
  const reason = form.elements.reason.value;
  if (reason === "") {
    showFormError(form, "取り消す理由を選んでください。");
    return;
  }

  await sendForm(form, {
    url: `/api/records/${record.id}/cancel`,
    method: "POST",
    body: {
      version: record.version,
      cancelledBy: staffName,
      reason: reason,
    },
  }, `${residentName(record.residentId)}さんの記録を取り消しました（${currentTime()} ${staffName}）`);
}

async function sendForm(form, request, successMessage) {
  const saveButton = form.querySelector(".record-form__save");
  const originalLabel = saveButton.textContent;
  saveButton.disabled = true;
  saveButton.textContent = "送っています…";
  showFormError(form, "");

  try {
    const response = await fetch(request.url, {
      method: request.method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request.body),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const error = new Error(data.message ?? "保存できませんでした。");
      error.status = response.status;
      throw error;
    }
    isDirty = false;
    showToast(successMessage);
    await loadRecords();
  } catch (error) {
    const message = error instanceof TypeError ? "サーバーにつながりませんでした。" : error.message;
    if (error.status === 409) {
      showConflict(form, message);
    } else {
      showFormError(form, `${message} 書いた内容は残っています。もう一度押してください。`);
    }
    saveButton.disabled = false;
    saveButton.textContent = originalLabel;
  }
}

function showConflict(form, message) {
  const errorArea = form.querySelector(".record-form__error");
  errorArea.textContent = `${message} 書いた内容が必要なら、コピーしてから下のボタンを押してください。`;
  errorArea.append(document.createElement("br"));
  errorArea.append(createButton("record-form__retry", "最新の内容を表示する", () => {
    isDirty = false;
    loadRecords();
  }));
}

// ---- 履歴 ----

async function openHistory(record) {
  historyList.innerHTML = "";
  historyList.append(createParagraph("history__note", "読み込んでいます…"));
  historyDialog.showModal();

  try {
    const response = await fetch(`/api/records/${record.id}/history`);
    if (!response.ok) {
      throw new Error();
    }
    renderHistory(await response.json());
  } catch (error) {
    historyList.innerHTML = "";
    historyList.append(createParagraph("history__note", "履歴を読み込めませんでした。"));
  }
}

function renderHistory(entries) {
  historyList.innerHTML = "";
  if (entries.length === 0) {
    historyList.append(createParagraph("history__note", "履歴はまだありません。"));
    return;
  }
  entries.forEach((entry, index) => {
    const previous = index > 0 ? entries[index - 1] : null;
    historyList.append(renderHistoryEntry(entry, previous));
  });
}

function renderHistoryEntry(entry, previous) {
  const item = document.createElement("li");
  item.className = `history__item history__item--${entry.action.toLowerCase()}`;

  const head = document.createElement("div");
  head.className = "history__head";
  head.append(
    createSpan("history__action", ACTION_LABELS[entry.action] ?? entry.action),
    createSpan("history__meta", `${formatDateTime(entry.changedAt)}　${entry.changedBy}　${entry.versionNumber}版`),
  );
  item.append(head);

  if (entry.reason) {
    item.append(createParagraph("history__reason", `理由：${entry.reason}`));
  }

  if (entry.action === "UPDATED" && previous !== null) {
    item.append(...renderChanges(previous, entry));
  } else {
    item.append(createParagraph("history__content", entry.content));
    if (entry.action === "UPDATED") {
      item.append(createParagraph("history__note", "修正前の内容は、履歴の仕組みを作る前の記録なので表示できません。"));
    }
  }
  return item;
}

function renderChanges(before, after) {
  const changes = [];
  if (before.recordTime !== after.recordTime) {
    changes.push(createChange("時刻", before.recordTime.slice(0, 5), after.recordTime.slice(0, 5)));
  }
  if (before.important !== after.important) {
    changes.push(createChange("●重要", before.important ? "あり" : "なし", after.important ? "あり" : "なし"));
  }
  if (before.content !== after.content) {
    changes.push(createChange("内容", before.content, after.content));
  }
  if (changes.length === 0) {
    changes.push(createParagraph("history__note", "内容の変更はありません。"));
  }
  return changes;
}

function createChange(label, beforeText, afterText) {
  const paragraph = document.createElement("p");
  paragraph.className = "history__change";
  const removed = document.createElement("del");
  removed.textContent = beforeText;
  const added = document.createElement("ins");
  added.textContent = afterText;
  paragraph.append(`${label}：`, removed, " → ", added);
  return paragraph;
}

// ---- お知らせ ----

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 4000);
}

// ---- 最初に動かす ----

async function init() {
  applyFontSize(loadSetting(FONT_SIZE_KEY, "normal"));
  staffInput.value = loadSetting(STAFF_NAME_KEY, "");
  dateInput.value = formatDate(new Date());

  document.querySelectorAll(".font-size__button").forEach((button) => {
    button.addEventListener("click", () => applyFontSize(button.dataset.size));
  });
  staffInput.addEventListener("change", () => saveSetting(STAFF_NAME_KEY, staffInput.value.trim()));
  residentFilter.addEventListener("change", changeFilter);
  dateInput.addEventListener("change", changeDate);
  document.getElementById("prev-day").addEventListener("click", () => shiftDate(-1));
  document.getElementById("next-day").addEventListener("click", () => shiftDate(1));
  document.getElementById("today").addEventListener("click", () => moveToDate(formatDate(new Date())));
  document.getElementById("history-close").addEventListener("click", () => historyDialog.close());

  window.addEventListener("beforeunload", (event) => {
    if (isDirty) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

  await loadResidents();
  await loadRecords();
}

init();