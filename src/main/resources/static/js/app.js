import {
  apiFetch,
  compareRooms,
  createButton,
  createElement,
  currentStaffName,
  currentTime,
  errorMessage,
  formatDate,
  formatJapaneseDate,
  formatDateTime,
  parseDate,
  readErrorMessage,
  setupAccount,
  setupFontSize,
  showToast,
  todayString,
} from "./common.js";
import { loadDaySchedule } from "./today-schedule.js";

const ALL_RESIDENTS = "all";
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

const residentFilter = document.getElementById("resident-filter");
const dateInput = document.getElementById("record-date");
const board = document.getElementById("record-board");
const recordFormTemplate = document.getElementById("record-form-template");
const cancelFormTemplate = document.getElementById("cancel-form-template");
const historyDialog = document.getElementById("history-dialog");
const scheduleDialog = document.getElementById("schedule-dialog");
const scheduleList = document.getElementById("schedule-dialog-list");
const historyList = document.getElementById("history-list");

let residents = [];
const residentsById = new Map();
let currentRecords = [];
let currentDate = "";
let currentFilter = "";
let currentCategory = null;
let activeForm = null;
let isDirty = false;

// ---- 利用者 ----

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
  const date = parseDate(currentDate);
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
  const response = await apiFetch("/api/residents");
  residents = await response.json();
  residents.sort((a, b) =>
    compareRooms(a.room, b.room) || (a.nameKana ?? "").localeCompare(b.nameKana ?? "", "ja"));

  residentsById.clear();
  for (const resident of residents) {
    residentsById.set(resident.id, resident);
    if (resident.active) {
      residentFilter.append(new Option(residentLabel(resident.id), resident.id));
    }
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
    const response = await apiFetch(`/api/records?date=${currentDate}`);
    if (!response.ok) {
      throw new Error(`記録を取得できませんでした（${response.status}）`);
    }
    currentRecords = await response.json();
    renderBoard();
  } catch (error) {
    console.error(error);
    board.textContent = "記録を読み込めませんでした。時間をおいてもう一度開いてください。";
  }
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
  const lead = createElement("p", "category-menu__lead", "記録の種類を選んでください");
  const grid = createElement("div", "category-menu");

  for (const category of CATEGORIES) {
    const items = records.filter((record) => record.category === category.key && !record.cancelled);
    const importantCount = items.filter((record) => record.important).length;

    const tile = createButton("category-tile", "", () => openCategory(category.key));
    tile.append(
      createElement("span", "category-tile__label", category.label),
      createElement("span", "category-tile__count", items.length === 0 ? "記録なし" : `${items.length}件`),
    );
    if (importantCount > 0) {
      tile.append(createElement("span", "category-tile__important", `●重要 ${importantCount}`));
    }
    grid.append(tile);
  }

  board.append(lead, grid);
}

function renderCategoryDetail(category, items) {
  const nav = createElement("div", "category-nav");
  nav.append(createButton("category-nav__back", "← 種類の一覧に戻る", () => openCategory(null)));

  const switcher = createElement("div", "category-nav__switcher");
  for (const other of CATEGORIES) {
    const chip = createButton("category-nav__chip", other.label, () => openCategory(other.key));
    if (other.key === category.key) {
      chip.classList.add("is-current");
      chip.setAttribute("aria-current", "true");
    }
    switcher.append(chip);
  }
  nav.append(switcher);

  const section = createElement("section", "category");
  const header = createElement("div", "category__header");
  const addButton = createButton("category__add", "＋ 記録を書く", () => {
    openCreateForm(category, header, addButton);
  });
  header.append(createElement("h2", "category__title", category.label), addButton);
  section.append(header);

  if (items.length === 0) {
    section.append(createElement("p", "category__empty", "記録なし"));
  }
  for (const record of items) {
    section.append(renderRecord(record));
  }

  board.append(nav, section);
}

function renderRecord(record) {
  const article = createElement("article", "record");
  if (record.cancelled) {
    article.classList.add("record--cancelled");
  }

  const head = createElement("div", "record__head");
  head.append(
    createElement("span", "record__time", record.recordTime.slice(0, 5)),
    createElement("span", "record__resident", residentLabel(record.residentId)),
  );
  if (record.important) {
    head.append(createElement("span", "record__important", "●重要"));
  }
  head.append(createElement("span", "record__author", `${record.createdBy} 入力`));
  if (record.cancelled) {
    head.append(createElement("span", "record__badge", `取り消し済み（${record.cancelReason ?? "理由なし"}）`));
  } else if (record.updatedBy) {
    head.append(createButton("record__badge record__badge--button", `修正あり（${record.updatedBy}）`, () => {
      openHistory(record);
    }));
  }

  const content = createElement("p", "record__content", record.content);

  const actions = createElement("div", "record__actions");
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
  const activeResidents = residents.filter((resident) => resident.active);

  const residentSelect = form.elements.residentId;
  residentSelect.append(new Option("選んでください", ""));
  residentSelect.append(new Option(`全員（まとめて入力・${activeResidents.length}人）`, ALL_RESIDENTS));
  for (const resident of activeResidents) {
    residentSelect.append(new Option(residentLabel(resident.id), resident.id));
  }
  residentSelect.value = currentFilter;

  setupBulkResidents(form, activeResidents);
  residentSelect.addEventListener("change", () => {
    form.querySelector(".record-form__bulk").hidden = residentSelect.value !== ALL_RESIDENTS;
  });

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

function setupBulkResidents(form, activeResidents) {
  const list = form.querySelector(".record-form__bulk-list");
  for (const resident of activeResidents) {
    const label = createElement("label", "record-form__check");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.name = "bulkResident";
    checkbox.value = resident.id;
    checkbox.checked = true;
    label.append(checkbox, residentLabel(resident.id));
    list.append(label);
  }

  form.querySelectorAll("[data-check]").forEach((button) => {
    button.addEventListener("click", () => {
      const checked = button.dataset.check === "all";
      list.querySelectorAll("input").forEach((checkbox) => {
        checkbox.checked = checked;
      });
    });
  });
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
  if (form.elements.residentId.value === ALL_RESIDENTS) {
    await createBulkRecords(form, category);
    return;
  }
  const residentId = form.elements.residentId.value;
  if (residentId === "") {
    showFormError(form, "利用者を選んでください。");
    form.elements.residentId.focus();
    return;
  }
  const content = readContent(form);
  if (content === null) {
    return;
  }

  const recordId = crypto.randomUUID();
  const saved = await sendForm(form, {
    url: "/api/records",
    method: "POST",
    body: {
      id: recordId,
      residentId: residentId,
      recordDate: currentDate,
      recordTime: form.elements.recordTime.value,
      category: category.key,
      content: content,
      important: form.elements.important.checked,
    },
  }, `${residentName(residentId)}さんの記録を保存しました（${currentTime()} ${currentStaffName()}）`);
  if (saved) {
    await offerSchedule(recordId);
  }
}

async function createBulkRecords(form, category) {
  const residentIds = [...form.querySelectorAll('input[name="bulkResident"]:checked')]
    .map((checkbox) => checkbox.value);
  if (residentIds.length === 0) {
    showFormError(form, "まとめて入力する利用者に、1人以上チェックを付けてください。");
    return;
  }
  const content = readContent(form);
  if (content === null) {
    return;
  }
  if (!window.confirm(`${residentIds.length}人に同じ内容を記録します。よろしいですか？`)) {
    return;
  }

  await sendForm(form, {
    url: "/api/records/bulk",
    method: "POST",
    body: {
      residentIds: residentIds,
      recordDate: currentDate,
      recordTime: form.elements.recordTime.value,
      category: category.key,
      content: content,
      important: form.elements.important.checked,
    },
  }, `${residentIds.length}人分の記録を保存しました（${currentTime()} ${currentStaffName()}）`);
}

async function updateRecord(form, record) {
  const content = readContent(form);
  if (content === null) {
    return;
  }

  const saved = await sendForm(form, {
    url: `/api/records/${record.id}`,
    method: "PUT",
    body: {
      version: record.version,
      recordTime: form.elements.recordTime.value,
      category: record.category,
      content: content,
      important: form.elements.important.checked,
      reason: form.elements.reason.value || null,
    },
  }, `${residentName(record.residentId)}さんの記録を修正しました（${currentTime()} ${currentStaffName()}）`);
  if (saved) {
    await offerSchedule(record.id);
  }
}


async function cancelRecord(form, record) {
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
      reason: reason,
    },
  }, `${residentName(record.residentId)}さんの記録を取り消しました（${currentTime()} ${currentStaffName()}）`);
}

// ---- 記録から予定を見つける ----

async function offerSchedule(recordId) {
  try {
    const response = await apiFetch(`/api/schedule/candidates?recordId=${recordId}`);
    if (!response.ok) {
      return;
    }
    const candidates = await response.json();
    const record = currentRecords.find((item) => item.id === recordId);
    if (candidates.length === 0 || record === undefined) {
      return;
    }
    scheduleList.replaceChildren(...candidates.map((candidate) => createCandidateItem(record, candidate)));
    scheduleDialog.showModal();
  } catch (error) {
    console.error(error);
  }
}

function createCandidateItem(record, candidate) {
  const time = candidate.time ? candidate.time.slice(0, 5) : "時刻なし";
  const item = createElement("li", "history__item");
  item.append(
    createElement("p", "schedule-offer__when", `${formatJapaneseDate(candidate.date)}　${time}`),
    createElement("p", "history__content", candidate.excerpt),
    createButton("record-form__save schedule-offer__button", "カレンダーに入れる", () => goToCalendar(record, candidate)),
  );
  return item;
}

function goToCalendar(record, candidate) {
  const params = new URLSearchParams({
    date: candidate.date,
    type: candidate.type,
    title: candidate.excerpt,
    residentId: record.residentId,
    recordId: record.id,
  });
  if (candidate.time) {
    params.set("time", candidate.time.slice(0, 5));
  }
  window.location.href = `/calendar.html?${params}`;
}

async function sendForm(form, request, successMessage) {
  const saveButton = form.querySelector(".record-form__save");
  const originalLabel = saveButton.textContent;
  saveButton.disabled = true;
  saveButton.textContent = "送っています…";
  showFormError(form, "");

  try {
    const response = await apiFetch(request.url, {
      method: request.method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request.body),
    });
    if (!response.ok) {
      const error = new Error(await readErrorMessage(response, "保存できませんでした。"));
      error.status = response.status;
      throw error;
    }
    isDirty = false;
    showToast(successMessage);
    await loadRecords();
    return true;
  } catch (error) {
    console.error(error);
    if (error.status === 409) {
      showConflict(form, error.message);
    } else {
      showFormError(form, `${errorMessage(error)} 書いた内容は残っています。もう一度押してください。`);
    }
    saveButton.disabled = false;
    saveButton.textContent = originalLabel;
    return false;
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
  historyList.append(createElement("p", "history__note", "読み込んでいます…"));
  historyDialog.showModal();

  try {
    const response = await apiFetch(`/api/records/${record.id}/history`);
    if (!response.ok) {
      throw new Error(`履歴を取得できませんでした（${response.status}）`);
    }
    renderHistory(await response.json());
  } catch (error) {
    console.error(error);
    historyList.innerHTML = "";
    historyList.append(createElement("p", "history__note", "履歴を読み込めませんでした。"));
  }
}

function renderHistory(entries) {
  historyList.innerHTML = "";
  if (entries.length === 0) {
    historyList.append(createElement("p", "history__note", "履歴はまだありません。"));
    return;
  }
  entries.forEach((entry, index) => {
    const previous = index > 0 ? entries[index - 1] : null;
    historyList.append(renderHistoryEntry(entry, previous));
  });
}

function renderHistoryEntry(entry, previous) {
  const item = createElement("li", `history__item history__item--${entry.action.toLowerCase()}`);

  const head = createElement("div", "history__head");
  head.append(
    createElement("span", "history__action", ACTION_LABELS[entry.action] ?? entry.action),
    createElement("span", "history__meta", `${formatDateTime(entry.changedAt)}　${entry.changedBy}　${entry.versionNumber}版`),
  );
  item.append(head);

  if (entry.reason) {
    item.append(createElement("p", "history__reason", `理由：${entry.reason}`));
  }

  if (entry.action === "UPDATED" && previous !== null) {
    item.append(...renderChanges(previous, entry));
  } else {
    item.append(createElement("p", "history__content", entry.content));
    if (entry.action === "UPDATED") {
      item.append(createElement("p", "history__note", "修正前の内容は、履歴の仕組みを作る前の記録なので表示できません。"));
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
    changes.push(createElement("p", "history__note", "内容の変更はありません。"));
  }
  return changes;
}

function createChange(label, beforeText, afterText) {
  const paragraph = createElement("p", "history__change");
  paragraph.append(
    `${label}：`,
    createElement("del", "", beforeText),
    " → ",
    createElement("ins", "", afterText),
  );
  return paragraph;
}

// ---- 最初に動かす ----

async function init() {
  setupFontSize();
  setupAccount();
  dateInput.value = todayString();

  residentFilter.addEventListener("change", changeFilter);
  dateInput.addEventListener("change", changeDate);
  document.getElementById("prev-day").addEventListener("click", () => shiftDate(-1));
  document.getElementById("next-day").addEventListener("click", () => shiftDate(1));
  document.getElementById("today").addEventListener("click", () => moveToDate(todayString()));
  document.getElementById("history-close").addEventListener("click", () => historyDialog.close());
  document.getElementById("schedule-dialog-close").addEventListener("click", () => scheduleDialog.close());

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