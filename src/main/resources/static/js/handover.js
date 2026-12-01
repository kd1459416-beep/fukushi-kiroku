import {
  apiFetch,
  createElement,
  compareRooms,
  errorMessage,
  formatDate,
  formatJapaneseDate,
  formatTime,
  loadSetting,
  parseDate,
  readErrorMessage,
  saveSetting,
  setupAccount,
  setupFontSize,
  setupStaffInput,
  showToast,
  todayString,
} from "./common.js";

const GROUP_MODE_KEY = "handoverGroupMode";
const MAX_MARKER_LENGTH = 200;
const CATEGORY_ORDER = [
  "日中活動", "食事", "入浴", "排泄", "体調・バイタル",
  "服薬", "夜間の様子", "家族・外部との連絡", "その他",
];

const dateInput = document.getElementById("handover-date");
const staffInput = document.getElementById("staff-name");
const title = document.getElementById("handover-title");
const itemsArea = document.getElementById("handover-items");
const notesList = document.getElementById("handover-notes");
const noteForm = document.getElementById("note-form");
const groupModeInputs = document.querySelectorAll('input[name="group-mode"]');
const markerBar = document.getElementById("marker-bar");
const markerPreview = document.getElementById("marker-preview");

let currentDate = "";
let currentItems = [];
let currentHighlights = [];
let groupMode = "resident";
let pendingMarker = null;

// ---- 日付の切り替え ----

function hasUnsavedNote() {
  return noteForm.elements.content.value.trim() !== "";
}

function moveToDate(dateString) {
  if (hasUnsavedNote() && !window.confirm("まだ追加していない申し送りがあります。消して日付を変えますか？")) {
    dateInput.value = currentDate;
    return;
  }
  noteForm.elements.content.value = "";
  dateInput.value = dateString;
  loadHandover();
}

function shiftDate(days) {
  const date = parseDate(currentDate);
  date.setDate(date.getDate() + days);
  moveToDate(formatDate(date));
}

// ---- まとめ方の切り替え ----

function applyGroupMode(mode) {
  groupMode = mode === "category" ? "category" : "resident";
  groupModeInputs.forEach((input) => {
    input.checked = input.value === groupMode;
  });
  saveSetting(GROUP_MODE_KEY, groupMode);
  renderItems();
}

// ---- サーバーから申し送りを取ってくる ----

async function loadHandover() {
  currentDate = dateInput.value;
  title.textContent = `${formatJapaneseDate(currentDate, { withYear: true })}の申し送り`;
  hideMarkerBar();

  try {
    const response = await apiFetch(`/api/handover?date=${currentDate}`);
    if (!response.ok) {
      throw new Error(`申し送りを取得できませんでした（${response.status}）`);
    }
    const data = await response.json();
    currentItems = data.items;
    currentHighlights = data.highlights;
    renderItems();
    renderNotes(data.notes);
  } catch (error) {
    console.error(error);
    currentItems = [];
    currentHighlights = [];
    itemsArea.textContent = "申し送りを読み込めませんでした。時間をおいてもう一度開いてください。";
    notesList.innerHTML = "";
  }
}

// ---- マーカー付きの本文を作る ----

function highlightsFor(targetId) {
  return currentHighlights.filter((highlight) => highlight.targetId === targetId);
}

function findMarkerRanges(text, highlights) {
  const ranges = [];
  for (const highlight of highlights) {
    if (highlight.text === "") {
      continue;
    }
    let from = text.indexOf(highlight.text);
    while (from !== -1) {
      ranges.push({ start: from, end: from + highlight.text.length, highlight });
      from = text.indexOf(highlight.text, from + highlight.text.length);
    }
  }
  ranges.sort((a, b) => a.start - b.start || b.end - a.end);
  return ranges;
}

function createContent(targetType, targetId, text) {
  const content = createElement("span", "handover__content");
  content.dataset.targetType = targetType;
  content.dataset.targetId = targetId;

  let position = 0;
  for (const range of findMarkerRanges(text, highlightsFor(targetId))) {
    if (range.start < position) {
      continue;
    }
    if (range.start > position) {
      content.append(text.slice(position, range.start));
    }
    content.append(createMarker(text.slice(range.start, range.end), range.highlight));
    position = range.end;
  }
  if (position < text.length) {
    content.append(text.slice(position));
  }
  return content;
}

function createMarker(text, highlight) {
  const mark = createElement("mark", "marker", text);
  mark.tabIndex = 0;
  mark.title = `マーカー：${highlight.createdBy}（押すと外せます）`;
  mark.addEventListener("click", () => removeMarker(highlight));
  mark.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      removeMarker(highlight);
    }
  });
  return mark;
}

// ---- 画面に並べる ----

function residentLabel(item) {
  return `${item.room ?? ""} ${item.residentName}`.trim();
}

function groupItems(items) {
  let sorted;
  if (groupMode === "category") {
    sorted = [...items].sort((a, b) =>
      CATEGORY_ORDER.indexOf(a.categoryLabel) - CATEGORY_ORDER.indexOf(b.categoryLabel) ||
      a.recordTime.localeCompare(b.recordTime) ||
      compareRooms(a.room, b.room));
  } else {
    sorted = [...items].sort((a, b) =>
      compareRooms(a.room, b.room) || a.recordTime.localeCompare(b.recordTime));
  }

  const groups = new Map();
  for (const item of sorted) {
    const key = groupMode === "category" ? item.categoryLabel : residentLabel(item);
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(item);
  }
  return groups;
}

function renderItems() {
  itemsArea.innerHTML = "";
  if (currentItems.length === 0) {
    itemsArea.append(createElement("p", "handover__empty", "この日の●重要の記録はありません。"));
    return;
  }

  for (const [groupName, itemsInGroup] of groupItems(currentItems)) {
    const section = createElement("section", "handover__resident");
    section.append(createElement("h4", "handover__resident-name", groupName));

    const list = createElement("ul", "handover__list");
    for (const item of itemsInGroup) {
      const row = createElement("li", "handover__item");
      const tag = groupMode === "category" ? residentLabel(item) : item.categoryLabel;
      let author = `（${item.createdBy}`;
      if (item.updatedBy) {
        author += `、修正：${item.updatedBy}`;
      }
      author += "）";
      row.append(
        createElement("span", "handover__time", item.recordTime.slice(0, 5)),
        createElement("span", "handover__category", tag),
        createContent("RECORD", item.recordId, item.content),
        createElement("span", "handover__author", author),
      );
      list.append(row);
    }
    section.append(list);
    itemsArea.append(section);
  }
}

function renderNotes(notes) {
  notesList.innerHTML = "";
  if (notes.length === 0) {
    notesList.append(createElement("li", "handover__empty", "まだありません。"));
    return;
  }
  for (const note of notes) {
    const row = createElement("li", "handover__item handover__note");
    row.append(
      createContent("NOTE", note.id, note.content),
      createElement("span", "handover__author", `（${note.createdBy} ${formatTime(note.createdAt)}）`),
    );
    notesList.append(row);
  }
}

// ---- マーカーを引く ----

function closestContent(node) {
  const element = node?.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  return element?.closest?.(".handover__content") ?? null;
}

function onSelectionChange() {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) {
    return;
  }
  const anchorContent = closestContent(selection.anchorNode);
  const focusContent = closestContent(selection.focusNode);
  if (anchorContent === null || anchorContent !== focusContent) {
    return;
  }
  const text = selection.toString().trim();
  if (text === "") {
    return;
  }

  pendingMarker = {
    targetType: anchorContent.dataset.targetType,
    targetId: anchorContent.dataset.targetId,
    text: text,
  };
  markerPreview.textContent = text.length > 30 ? `「${text.slice(0, 30)}…」` : `「${text}」`;
  markerBar.hidden = false;
}

function hideMarkerBar() {
  pendingMarker = null;
  markerBar.hidden = true;
}

async function addMarker() {
  if (pendingMarker === null) {
    return;
  }
  const staffName = staffInput.value.trim();
  if (staffName === "") {
    showToast("上の「記入者」に名前を入れてから押してください。");
    staffInput.focus();
    return;
  }
  if (pendingMarker.text.length > MAX_MARKER_LENGTH) {
    showToast(`マーカーは${MAX_MARKER_LENGTH}文字までにしてください。`);
    return;
  }

  try {
    const response = await apiFetch("/api/handover/highlights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...pendingMarker, createdBy: staffName }),
    });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response, "マーカーを引けませんでした。"));
    }
    window.getSelection()?.removeAllRanges();
    showToast("マーカーを引きました");
    await loadHandover();
  } catch (error) {
    console.error(error);
    showToast(errorMessage(error));
  }
}

async function removeMarker(highlight) {
  if (!window.confirm(`「${highlight.text}」のマーカーを外しますか？`)) {
    return;
  }
  try {
    const response = await apiFetch(`/api/handover/highlights/${highlight.id}`, { method: "DELETE" });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response, "マーカーを外せませんでした。"));
    }
    showToast("マーカーを外しました");
    await loadHandover();
  } catch (error) {
    console.error(error);
    showToast(errorMessage(error));
  }
}

// ---- 手入力の申し送りを追加する ----

function showFormError(message) {
  noteForm.querySelector(".record-form__error").textContent = message;
}

async function addNote(event) {
  event.preventDefault();
  const staffName = staffInput.value.trim();
  const content = noteForm.elements.content.value.trim();

  if (staffName === "") {
    showFormError("上の「記入者」に名前を入れてください。");
    staffInput.focus();
    return;
  }
  if (content === "") {
    showFormError("申し送りの内容を入れてください。");
    noteForm.elements.content.focus();
    return;
  }

  const button = noteForm.querySelector(".record-form__save");
  button.disabled = true;
  button.textContent = "送っています…";
  showFormError("");

  try {
    const response = await apiFetch("/api/handover/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ noteDate: currentDate, content: content, createdBy: staffName }),
    });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response, "追加できませんでした。"));
    }
    noteForm.elements.content.value = "";
    showToast(`申し送りを追加しました（${staffName}）`);
    await loadHandover();
  } catch (error) {
    console.error(error);
    showFormError(`${errorMessage(error)} 書いた内容は残っています。もう一度押してください。`);
  } finally {
    button.disabled = false;
    button.textContent = "追加する";
  }
}

// ---- 最初に動かす ----

function init() {
  setupFontSize();
  setupAccount();
  setupStaffInput(staffInput);
  dateInput.value = todayString();
  applyGroupMode(loadSetting(GROUP_MODE_KEY, "resident"));

  groupModeInputs.forEach((input) => {
    input.addEventListener("change", () => applyGroupMode(input.value));
  });
  dateInput.addEventListener("change", () => moveToDate(dateInput.value));
  document.getElementById("prev-day").addEventListener("click", () => shiftDate(-1));
  document.getElementById("next-day").addEventListener("click", () => shiftDate(1));
  document.getElementById("today").addEventListener("click", () => moveToDate(todayString()));
  document.getElementById("print-button").addEventListener("click", () => window.print());
  noteForm.addEventListener("submit", addNote);

  document.addEventListener("selectionchange", onSelectionChange);
  markerBar.addEventListener("mousedown", (event) => event.preventDefault());
  document.getElementById("marker-add").addEventListener("click", addMarker);
  document.getElementById("marker-cancel").addEventListener("click", () => {
    window.getSelection()?.removeAllRanges();
    hideMarkerBar();
  });

  window.addEventListener("beforeunload", (event) => {
    if (hasUnsavedNote()) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

  loadHandover();
}

init();