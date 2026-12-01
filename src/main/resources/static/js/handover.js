const FONT_SIZE_KEY = "fontSize";
const STAFF_NAME_KEY = "staffName";
const GROUP_MODE_KEY = "handoverGroupMode";
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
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
const toast = document.getElementById("toast");
const groupModeInputs = document.querySelectorAll('input[name="group-mode"]');

let currentDate = "";
let currentItems = [];
let groupMode = "resident";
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

function formatJapaneseDate(dateString) {
  const date = new Date(dateString + "T00:00:00");
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日（${WEEKDAYS[date.getDay()]}）`;
}

function formatTime(dateTimeString) {
  const date = new Date(dateTimeString.slice(0, 19));
  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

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
  const date = new Date(currentDate + "T00:00:00");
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
  title.textContent = `${formatJapaneseDate(currentDate)}の申し送り`;

  try {
    const response = await fetch(`/api/handover?date=${currentDate}`);
    if (!response.ok) {
      throw new Error(`申し送りを取得できませんでした（${response.status}）`);
    }
    const data = await response.json();
    currentItems = data.items;
    renderItems();
    renderNotes(data.notes);
  } catch (error) {
    console.error(error);
    currentItems = [];
    itemsArea.textContent = "申し送りを読み込めませんでした。時間をおいてもう一度開いてください。";
    notesList.innerHTML = "";
  }
}

// ---- 画面に並べる ----

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  element.className = className;
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function residentLabel(item) {
  return `${item.room ?? ""} ${item.residentName}`.trim();
}

function compareRooms(a, b) {
  return (a.room ?? "").localeCompare(b.room ?? "", "ja", { numeric: true });
}

function groupItems(items) {
  let sorted;
  if (groupMode === "category") {
    sorted = [...items].sort((a, b) =>
      CATEGORY_ORDER.indexOf(a.categoryLabel) - CATEGORY_ORDER.indexOf(b.categoryLabel) ||
      a.recordTime.localeCompare(b.recordTime) ||
      compareRooms(a, b));
  } else {
    sorted = [...items].sort((a, b) =>
      compareRooms(a, b) || a.recordTime.localeCompare(b.recordTime));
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

  for (const [groupName, itemsInGroup] of groupItems(currentItems)) {    const section = createElement("section", "handover__resident");
    section.append(createElement("h4", "handover__resident-name", groupName));

    const list = createElement("ul", "handover__list");
    for (const item of itemsInGroup) {      const row = createElement("li", "handover__item");
      const tag = groupMode === "category" ? residentLabel(item) : item.categoryLabel;
      let author = `（${item.createdBy}`;
      if (item.updatedBy) {
        author += `、修正：${item.updatedBy}`;
      }
      author += "）";
      row.append(
        createElement("span", "handover__time", item.recordTime.slice(0, 5)),
        createElement("span", "handover__category", tag),
        createElement("span", "handover__content", item.content),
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
      createElement("span", "handover__content", note.content),
      createElement("span", "handover__author", `（${note.createdBy} ${formatTime(note.createdAt)}）`),
    );
    notesList.append(row);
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
    const response = await fetch("/api/handover/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ noteDate: currentDate, content: content, createdBy: staffName }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message ?? "追加できませんでした。");
    }
    noteForm.elements.content.value = "";
    showToast(`申し送りを追加しました（${staffName}）`);
    await loadHandover();
  } catch (error) {
    console.error(error);
    const message = error instanceof TypeError ? "サーバーにつながりませんでした。" : error.message;
    showFormError(`${message} 書いた内容は残っています。もう一度押してください。`);
  } finally {
    button.disabled = false;
    button.textContent = "追加する";
  }
}

// ---- お知らせ ----

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 4000);
}

// ---- 最初に動かす ----

function init() {
  applyFontSize(loadSetting(FONT_SIZE_KEY, "normal"));
  staffInput.value = loadSetting(STAFF_NAME_KEY, "");
  dateInput.value = formatDate(new Date());
  applyGroupMode(loadSetting(GROUP_MODE_KEY, "resident"));

  document.querySelectorAll(".font-size__button").forEach((button) => {
    button.addEventListener("click", () => applyFontSize(button.dataset.size));
  });
  groupModeInputs.forEach((input) => {
    input.addEventListener("change", () => applyGroupMode(input.value));
  });
  staffInput.addEventListener("change", () => saveSetting(STAFF_NAME_KEY, staffInput.value.trim()));
  dateInput.addEventListener("change", () => moveToDate(dateInput.value));
  document.getElementById("prev-day").addEventListener("click", () => shiftDate(-1));
  document.getElementById("next-day").addEventListener("click", () => shiftDate(1));
  document.getElementById("today").addEventListener("click", () => moveToDate(formatDate(new Date())));
  document.getElementById("print-button").addEventListener("click", () => window.print());
  noteForm.addEventListener("submit", addNote);

  window.addEventListener("beforeunload", (event) => {
    if (hasUnsavedNote()) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

  loadHandover();
}

init();