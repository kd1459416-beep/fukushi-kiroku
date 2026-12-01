const FONT_SIZE_KEY = "fontSize";
const STAFF_NAME_KEY = "staffName";
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const EVENT_TYPES = [
  { key: "HOSPITAL_VISIT", label: "通院・受診" },
  { key: "MEETING", label: "面談・会議" },
  { key: "OUTING", label: "行事・外出" },
  { key: "HOSPITALIZATION", label: "入院" },
  { key: "VISITOR_OTHER", label: "来客・その他" },
];
const MAX_CHIPS = 3;

const monthTitle = document.getElementById("month-title");
const grid = document.getElementById("calendar-grid");
const staffInput = document.getElementById("staff-name");
const dayTitle = document.getElementById("day-title");
const dayEvents = document.getElementById("day-events");
const addButton = document.getElementById("add-event");
const eventForm = document.getElementById("event-form");
const toast = document.getElementById("toast");

let viewYear = 0;
let viewMonth = 0;
let selectedDate = "";
let monthEvents = [];
let formDirty = false;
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

// ---- 日付 ----

function twoDigits(number) {
  return String(number).padStart(2, "0");
}

function formatDate(date) {
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}

function parseDate(dateString) {
  return new Date(dateString + "T00:00:00");
}

function formatJapaneseDate(dateString) {
  const date = parseDate(dateString);
  return `${date.getMonth() + 1}月${date.getDate()}日（${WEEKDAYS[date.getDay()]}）`;
}

function formatShortDate(dateString) {
  const date = parseDate(dateString);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

// ---- 予定の小さな道具 ----

function typeClass(typeKey) {
  return `type--${typeKey.toLowerCase()}`;
}

function eventCoversDate(event, dateString) {
  return event.startDate <= dateString && (event.endDate ?? event.startDate) >= dateString;
}

function eventTimeLabel(event) {
  return event.startTime ? event.startTime.slice(0, 5) : "終日";
}

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  element.className = className;
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

// ---- 入力欄 ----

function showFormError(message) {
  eventForm.querySelector(".record-form__error").textContent = message;
}

function confirmDiscardForm() {
  if (!formDirty) {
    return true;
  }
  return window.confirm("まだ保存していない予定があります。保存せずに進みますか？");
}

function openForm() {
  eventForm.hidden = false;
  addButton.hidden = true;
  formDirty = false;
  showFormError("");
  eventForm.elements.type.focus();
}

function closeForm() {
  eventForm.reset();
  eventForm.hidden = true;
  addButton.hidden = false;
  formDirty = false;
  showFormError("");
}

async function fillResidentOptions() {
  const select = eventForm.elements.residentId;
  select.append(new Option("施設全体（利用者なし）", ""));
  try {
    const response = await fetch("/api/residents");
    const residents = await response.json();
    residents.sort((a, b) => (a.room ?? "").localeCompare(b.room ?? "", "ja", { numeric: true }));
    for (const resident of residents) {
      select.append(new Option(`${resident.room ?? ""} ${resident.name}`.trim(), resident.id));
    }
  } catch (error) {
    console.error(error);
  }
}

// ---- 月のカレンダー ----

async function showMonth(year, month) {
  const firstDay = new Date(year, month, 1);
  viewYear = firstDay.getFullYear();
  viewMonth = firstDay.getMonth();
  monthTitle.textContent = `${viewYear}年${viewMonth + 1}月`;

  const gridStart = new Date(viewYear, viewMonth, 1 - firstDay.getDay());
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const weeks = Math.ceil((firstDay.getDay() + daysInMonth) / 7);
  const gridEnd = new Date(gridStart);
  gridEnd.setDate(gridStart.getDate() + weeks * 7 - 1);

  try {
    const response = await fetch(`/api/schedule?from=${formatDate(gridStart)}&to=${formatDate(gridEnd)}`);
    if (!response.ok) {
      throw new Error(`予定の一覧を取得できませんでした（${response.status}）`);
    }
    monthEvents = await response.json();
  } catch (error) {
    console.error(error);
    monthEvents = [];
    showToast("予定を読み込めませんでした。");
  }
  renderGrid(gridStart, weeks);
}

function renderGrid(gridStart, weeks) {
  grid.innerHTML = "";
  const today = formatDate(new Date());

  for (let index = 0; index < weeks * 7; index++) {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    const dateString = formatDate(date);
    const events = monthEvents.filter((event) => eventCoversDate(event, dateString));

    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "calendar__day";
    cell.dataset.date = dateString;
    if (date.getMonth() !== viewMonth) {
      cell.classList.add("is-other-month");
    }
    if (dateString === today) {
      cell.classList.add("is-today");
    }
    if (dateString === selectedDate) {
      cell.classList.add("is-selected");
    }
    cell.setAttribute("aria-label", `${formatJapaneseDate(dateString)}、予定${events.length}件`);
    cell.addEventListener("click", () => selectDate(dateString));

    cell.append(createElement("span", "calendar__date", String(date.getDate())));
    for (const event of events.slice(0, MAX_CHIPS)) {
      const time = event.startTime ? `${event.startTime.slice(0, 5)} ` : "";
      cell.append(createElement("span", `calendar__chip ${typeClass(event.type)}`, `${time}${event.title}`));
    }
    if (events.length > MAX_CHIPS) {
      cell.append(createElement("span", "calendar__more", `ほか${events.length - MAX_CHIPS}件`));
    }

    grid.append(cell);
  }
}

function markSelected() {
  grid.querySelectorAll(".calendar__day").forEach((cell) => {
    cell.classList.toggle("is-selected", cell.dataset.date === selectedDate);
  });
}

// ---- その日の予定 ----

async function selectDate(dateString) {
  if (!confirmDiscardForm()) {
    return;
  }
  closeForm();
  selectedDate = dateString;

  const date = parseDate(dateString);
  if (date.getFullYear() !== viewYear || date.getMonth() !== viewMonth) {
    await showMonth(date.getFullYear(), date.getMonth());
  } else {
    markSelected();
  }
  await loadDay();
}

async function loadDay() {
  dayTitle.textContent = `${formatJapaneseDate(selectedDate)}の予定`;
  dayEvents.innerHTML = "";
  dayEvents.append(createElement("li", "handover__empty", "読み込んでいます…"));

  try {
    const response = await fetch(`/api/schedule/day?date=${selectedDate}`);
    if (!response.ok) {
      throw new Error(`その日の予定を取得できませんでした（${response.status}）`);
    }
    renderDay(await response.json());
  } catch (error) {
    console.error(error);
    dayEvents.innerHTML = "";
    dayEvents.append(createElement("li", "handover__empty", "予定を読み込めませんでした。"));
  }
}

function renderDay(events) {
  dayEvents.innerHTML = "";
  if (events.length === 0) {
    dayEvents.append(createElement("li", "handover__empty", "この日の予定はありません。"));
    return;
  }

  for (const event of events) {
    const item = createElement("li", `day-event ${typeClass(event.type)}`);

    const head = createElement("div", "day-event__head");
    head.append(
      createElement("span", "day-event__time", eventTimeLabel(event)),
      createElement("span", "day-event__type", event.typeLabel),
      createElement("span", "day-event__title", event.title),
    );
    item.append(head);

    const meta = [event.residentLabel ?? "施設全体"];
    if (event.endDate && event.endDate !== event.startDate) {
      meta.push(`期間：${formatShortDate(event.startDate)}〜${formatShortDate(event.endDate)}`);
    }
    meta.push(`登録：${event.createdBy}`);
    item.append(createElement("p", "day-event__meta", meta.join("　")));

    if (event.note) {
      item.append(createElement("p", "day-event__note", event.note));
    }

        const actions = createElement("div", "record__actions");
    const cancelButton = createElement("button", "record__action record__action--danger", "取り消す");
    cancelButton.type = "button";
    cancelButton.addEventListener("click", () => cancelEvent(event));
    actions.append(cancelButton);
    item.append(actions);

    dayEvents.append(item);
  }
}
async function cancelEvent(event) {
  const staffName = staffInput.value.trim();
  if (staffName === "") {
    showToast("上の「記入者」に名前を入れてから押してください。");
    staffInput.focus();
    return;
  }
  const ok = window.confirm(`「${event.title}」を取り消しますか？\n取り消した予定は、カレンダーと今日の予定に表示されなくなります。`);
  if (!ok) {
    return;
  }

  try {
    const response = await fetch(`/api/schedule/${event.id}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cancelledBy: staffName }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message ?? "予定を取り消せませんでした。");
    }
    showToast(`「${event.title}」を取り消しました（${staffName}）`);
    await showMonth(viewYear, viewMonth);
    await loadDay();
  } catch (error) {
    console.error(error);
    showToast(error instanceof TypeError ? "サーバーにつながりませんでした。" : error.message);
  }
}

// ---- 予定を入れる ----

async function saveEvent(submitEvent) {
  submitEvent.preventDefault();
  const staffName = staffInput.value.trim();
  const title = eventForm.elements.title.value.trim();
  const endDate = eventForm.elements.endDate.value;

  if (staffName === "") {
    showFormError("上の「記入者」に名前を入れてください。");
    staffInput.focus();
    return;
  }
  if (title === "") {
    showFormError("予定の内容を入れてください。");
    eventForm.elements.title.focus();
    return;
  }
  if (endDate !== "" && endDate < selectedDate) {
    showFormError("終わりの日は、始まりの日と同じか、それより後にしてください。");
    eventForm.elements.endDate.focus();
    return;
  }

  const button = eventForm.querySelector(".record-form__save");
  button.disabled = true;
  button.textContent = "送っています…";
  showFormError("");

  try {
    const response = await fetch("/api/schedule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        startDate: selectedDate,
        endDate: endDate || null,
        startTime: eventForm.elements.startTime.value || null,
        type: eventForm.elements.type.value,
        title: title,
        residentId: eventForm.elements.residentId.value || null,
        note: eventForm.elements.note.value.trim() || null,
        createdBy: staffName,
      }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message ?? "予定を保存できませんでした。");
    }
    closeForm();
    showToast(`予定を入れました（${title}）`);
    await showMonth(viewYear, viewMonth);
    await loadDay();
  } catch (error) {
    console.error(error);
    const message = error instanceof TypeError ? "サーバーにつながりませんでした。" : error.message;
    showFormError(`${message} 書いた内容は残っています。もう一度押してください。`);
  } finally {
    button.disabled = false;
    button.textContent = "予定を保存する";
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

async function init() {
  applyFontSize(loadSetting(FONT_SIZE_KEY, "normal"));
  staffInput.value = loadSetting(STAFF_NAME_KEY, "");

  for (const type of EVENT_TYPES) {
    eventForm.elements.type.append(new Option(type.label, type.key));
  }
  await fillResidentOptions();

  document.querySelectorAll(".font-size__button").forEach((button) => {
    button.addEventListener("click", () => applyFontSize(button.dataset.size));
  });
    staffInput.addEventListener("change", () => saveSetting(STAFF_NAME_KEY, staffInput.value.trim()));
  document.getElementById("prev-month").addEventListener("click", () => showMonth(viewYear, viewMonth - 1));
  document.getElementById("next-month").addEventListener("click", () => showMonth(viewYear, viewMonth + 1));
  document.getElementById("this-month").addEventListener("click", () => selectDate(formatDate(new Date())));
  addButton.addEventListener("click", openForm);
  document.getElementById("event-cancel").addEventListener("click", () => {
    if (confirmDiscardForm()) {
      closeForm();
    }
  });
  eventForm.addEventListener("input", () => {
    formDirty = eventForm.elements.title.value.trim() !== "" || eventForm.elements.note.value.trim() !== "";
  });
  eventForm.addEventListener("submit", saveEvent);

  window.addEventListener("beforeunload", (event) => {
    if (formDirty) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

  const now = new Date();
  selectedDate = formatDate(now);
  await showMonth(now.getFullYear(), now.getMonth());
  await loadDay();
}

init();