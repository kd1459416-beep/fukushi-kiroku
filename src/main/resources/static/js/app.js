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

const FONT_SIZE_KEY = "fontSize";
const STAFF_NAME_KEY = "staffName";

const residentSelect = document.getElementById("resident-select");
const dateInput = document.getElementById("record-date");
const staffInput = document.getElementById("staff-name");
const board = document.getElementById("record-board");
const toast = document.getElementById("toast");
const formTemplate = document.getElementById("record-form-template");

let currentResidentId = "";
let currentDate = "";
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

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function currentTime() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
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
  activeForm.addButton.hidden = false;
  activeForm = null;
  isDirty = false;
}

// ---- 表示する利用者と日付の切り替え ----

function changeView() {
  if (!confirmDiscard()) {
    residentSelect.value = currentResidentId;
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

// ---- サーバーからデータを取ってくる ----

async function loadResidents() {
  const response = await fetch("/api/residents");
  const residents = await response.json();
  residents.sort((a, b) => (a.nameKana ?? "").localeCompare(b.nameKana ?? "", "ja"));

  residentSelect.innerHTML = "";
  for (const resident of residents) {
    const option = document.createElement("option");
    option.value = resident.id;
    option.textContent = `${resident.room ?? ""} ${resident.name}`;
    residentSelect.append(option);
  }
}

async function loadRecords() {
  if (!residentSelect.value || !dateInput.value) {
    return;
  }
  currentResidentId = residentSelect.value;
  currentDate = dateInput.value;
  activeForm = null;
  isDirty = false;

  try {
    const url = `/api/residents/${currentResidentId}/records?date=${currentDate}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error();
    }
    const records = await response.json();
    renderBoard(records);
  } catch (error) {
    board.textContent = "記録を読み込めませんでした。時間をおいてもう一度開いてください。";
  }
}

// ---- 画面に並べる ----

function renderBoard(records) {
  board.innerHTML = "";
  for (const category of CATEGORIES) {
    const section = document.createElement("section");
    section.className = "category";

    const header = document.createElement("div");
    header.className = "category__header";

    const title = document.createElement("h2");
    title.className = "category__title";
    title.textContent = category.label;

    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "category__add";
    addButton.textContent = "＋ 記録を書く";
    addButton.addEventListener("click", () => openForm(category, header, addButton));

    header.append(title, addButton);
    section.append(header);

    const items = records.filter((record) => record.category === category.key);
    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "category__empty";
      empty.textContent = "記録なし";
      section.append(empty);
    }
    for (const record of items) {
      section.append(renderRecord(record));
    }

    board.append(section);
  }
}

function renderRecord(record) {
  const article = document.createElement("article");
  article.className = "record";
  if (record.cancelled) {
    article.classList.add("record--cancelled");
  }

  const head = document.createElement("div");
  head.className = "record__head";
  head.append(createSpan("record__time", record.recordTime.slice(0, 5)));
  if (record.important) {
    head.append(createSpan("record__important", "●重要"));
  }
  head.append(createSpan("record__author", `${record.createdBy} 入力`));
  if (record.cancelled) {
    head.append(createSpan("record__badge", `取り消し済み（${record.cancelReason ?? "理由なし"}）`));
  } else if (record.updatedBy) {
    head.append(createSpan("record__badge", `修正あり（${record.updatedBy}）`));
  }

  const content = document.createElement("p");
  content.className = "record__content";
  content.textContent = record.content;

  article.append(head, content);
  return article;
}

function createSpan(className, text) {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;
  return span;
}

// ---- 書く ----

function openForm(category, header, addButton) {
  if (!confirmDiscard()) {
    return;
  }
  closeActiveForm();

  const form = formTemplate.content.firstElementChild.cloneNode(true);
  form.elements.recordTime.value = currentTime();

  form.addEventListener("input", () => {
    isDirty = form.elements.content.value.trim() !== "";
  });
  form.querySelector(".record-form__cancel").addEventListener("click", () => {
    if (!confirmDiscard()) {
      return;
    }
    closeActiveForm();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    saveRecord(form, category);
  });

  addButton.hidden = true;
  header.after(form);
  activeForm = { form, addButton };
  form.elements.content.focus();
}

function showFormError(form, message) {
  form.querySelector(".record-form__error").textContent = message;
}

async function saveRecord(form, category) {
  const staffName = staffInput.value.trim();
  const content = form.elements.content.value.trim();

  if (staffName === "") {
    showFormError(form, "上の「記入者」に名前を入れてください。");
    staffInput.focus();
    return;
  }
  if (content === "") {
    showFormError(form, "内容を入れてください。");
    form.elements.content.focus();
    return;
  }

  const saveButton = form.querySelector(".record-form__save");
  saveButton.disabled = true;
  saveButton.textContent = "保存しています…";
  showFormError(form, "");

  const body = {
    id: crypto.randomUUID(),
    residentId: currentResidentId,
    recordDate: currentDate,
    recordTime: form.elements.recordTime.value,
    category: category.key,
    content: content,
    important: form.elements.important.checked,
    createdBy: staffName,
  };

  try {
    const response = await fetch("/api/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message ?? "保存できませんでした。");
    }
    isDirty = false;
    showToast(`保存しました（${currentTime()} ${staffName}）`);
    await loadRecords();
  } catch (error) {
    const message = error instanceof TypeError ? "サーバーにつながりませんでした。" : error.message;
    showFormError(form, `${message} 書いた内容は残っています。もう一度「保存する」を押してください。`);
    saveButton.disabled = false;
    saveButton.textContent = "保存する";
  }
}

// ---- 「保存しました」のお知らせ ----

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
  residentSelect.addEventListener("change", changeView);
  dateInput.addEventListener("change", changeView);
  document.getElementById("prev-day").addEventListener("click", () => shiftDate(-1));
  document.getElementById("next-day").addEventListener("click", () => shiftDate(1));
  document.getElementById("today").addEventListener("click", () => moveToDate(formatDate(new Date())));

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