import {
  apiFetch,
  createButton,
  createElement,
  currentStaffName,
  errorMessage,
  formatDate,
  formatJapaneseDate,
  formatShortDate,
  parseDate,
  readErrorMessage,
  setupAccount,
  setupFontSize,
  showToast,
  todayString,
} from "./common.js";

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
const dayTitle = document.getElementById("day-title");
const dayEvents = document.getElementById("day-events");
const addButton = document.getElementById("add-event");
const eventForm = document.getElementById("event-form");
const formTitle = document.getElementById("event-form-title");

let viewYear = 0;
let viewMonth = 0;
let selectedDate = "";
let monthEvents = [];
let formDirty = false;
let editingEvent = null;
let sourceRecordId = null;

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

function saveButtonLabel() {
  return editingEvent ? "直した内容を保存する" : "予定を保存する";
}

function addMissingResidentOption(event) {
  const select = eventForm.elements.residentId;
  const exists = [...select.options].some((option) => option.value === event.residentId);
  if (!exists) {
    select.append(new Option(`${event.residentLabel}（退所）`, event.residentId));
  }
}

function openForm(event = null) {
  editingEvent = event;
  eventForm.reset();
  formTitle.textContent = event ? "予定を直す" : "予定を入れる";
  eventForm.elements.startDate.value = event ? event.startDate : selectedDate;

  if (event) {
    if (event.residentId) {
      addMissingResidentOption(event);
    }
    eventForm.elements.type.value = event.type;
    eventForm.elements.title.value = event.title;
    eventForm.elements.startTime.value = event.startTime ? event.startTime.slice(0, 5) : "";
    eventForm.elements.residentId.value = event.residentId ?? "";
    eventForm.elements.endDate.value = event.endDate ?? "";
    eventForm.elements.note.value = event.note ?? "";
  }

  eventForm.querySelector(".record-form__save").textContent = saveButtonLabel();
  eventForm.hidden = false;
  addButton.hidden = true;
  formDirty = false;
  showFormError("");
  eventForm.elements.title.focus();
}

function openFormFromRecord(params) {
  openForm();
  sourceRecordId = params.get("recordId");
  formTitle.textContent = "記録から予定を入れる";
  eventForm.elements.type.value = params.get("type") ?? eventForm.elements.type.value;
  eventForm.elements.title.value = params.get("title") ?? "";
  eventForm.elements.startTime.value = params.get("time") ?? "";
  eventForm.elements.residentId.value = params.get("residentId") ?? "";
  formDirty = true;
}

function closeForm() {
  eventForm.reset();
  eventForm.hidden = true;
  addButton.hidden = false;
  formDirty = false;
  editingEvent = null;
  sourceRecordId = null;
  showFormError("");
}

async function fillResidentOptions() {
  const select = eventForm.elements.residentId;
  select.append(new Option("施設全体（利用者なし）", ""));
  try {
    const response = await apiFetch("/api/residents");
    const residents = await response.json();
    residents.sort((a, b) => (a.room ?? "").localeCompare(b.room ?? "", "ja", { numeric: true }));
    for (const resident of residents.filter((resident) => resident.active)) {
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
    const response = await apiFetch(`/api/schedule?from=${formatDate(gridStart)}&to=${formatDate(gridEnd)}`);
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
  const today = todayString();

  for (let index = 0; index < weeks * 7; index++) {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    const dateString = formatDate(date);
    const events = monthEvents.filter((event) => eventCoversDate(event, dateString));

    const cell = createButton("calendar__day", "", () => selectDate(dateString));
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
    const response = await apiFetch(`/api/schedule/day?date=${selectedDate}`);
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
    if (event.updatedBy) {
      meta.push(`修正：${event.updatedBy}`);
    }
    item.append(createElement("p", "day-event__meta", meta.join("　")));

    if (event.note) {
      item.append(createElement("p", "day-event__note", event.note));
    }

    const actions = createElement("div", "record__actions");
    actions.append(
      createButton("record__action", "直す", () => editEvent(event)),
      createButton("record__action record__action--danger", "取り消す", () => cancelEvent(event)),
    );
    item.append(actions);

    dayEvents.append(item);
  }
}

// ---- 予定を直す ----

function editEvent(event) {
  if (!confirmDiscardForm()) {
    return;
  }
  openForm(event);
  eventForm.scrollIntoView({ block: "nearest" });
}

// ---- 予定を取り消す ----

async function cancelEvent(event) {
  const ok = window.confirm(`「${event.title}」を取り消しますか？\n取り消した予定は、カレンダーと今日の予定に表示されなくなります。`);
  if (!ok) {
    return;
  }

  try {
    const response = await apiFetch(`/api/schedule/${event.id}/cancel`, { method: "POST" });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response, "予定を取り消せませんでした。"));
    }
    showToast(`「${event.title}」を取り消しました（${currentStaffName()}）`);
    await showMonth(viewYear, viewMonth);
    await loadDay();
  } catch (error) {
    console.error(error);
    showToast(errorMessage(error));
  }
}

// ---- 予定を入れる・直す：サーバーに送る ----

async function saveEvent(submitEvent) {
  submitEvent.preventDefault();
  const startDate = eventForm.elements.startDate.value;
  const title = eventForm.elements.title.value.trim();
  const endDate = eventForm.elements.endDate.value;

  if (startDate === "") {
    showFormError("日付を入れてください。");
    eventForm.elements.startDate.focus();
    return;
  }
  if (title === "") {
    showFormError("予定の内容を入れてください。");
    eventForm.elements.title.focus();
    return;
  }
  if (endDate !== "" && endDate < startDate) {
    showFormError("終わりの日は、始まりの日と同じか、それより後にしてください。");
    eventForm.elements.endDate.focus();
    return;
  }

  const button = eventForm.querySelector(".record-form__save");
  button.disabled = true;
  button.textContent = "送っています…";
  showFormError("");

  const url = editingEvent ? `/api/schedule/${editingEvent.id}` : "/api/schedule";
  const method = editingEvent ? "PUT" : "POST";
  const doneMessage = editingEvent ? `予定を直しました（${title}）` : `予定を入れました（${title}）`;

  try {
    const response = await apiFetch(url, {
      method: method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        startDate: startDate,
        endDate: endDate || null,
        startTime: eventForm.elements.startTime.value || null,
        type: eventForm.elements.type.value,
        title: title,
        residentId: eventForm.elements.residentId.value || null,
        note: eventForm.elements.note.value.trim() || null,
        sourceRecordId: sourceRecordId,
      }),
    });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response, "予定を保存できませんでした。"));
    }
    closeForm();
    showToast(doneMessage);

    selectedDate = startDate;
    const date = parseDate(startDate);
    await showMonth(date.getFullYear(), date.getMonth());
    await loadDay();
  } catch (error) {
    console.error(error);
    showFormError(`${errorMessage(error)} 書いた内容は残っています。もう一度押してください。`);
  } finally {
    button.disabled = false;
    button.textContent = saveButtonLabel();
  }
}

// ---- 最初に動かす ----

async function init() {
  setupFontSize();
  setupAccount();

  for (const type of EVENT_TYPES) {
    eventForm.elements.type.append(new Option(type.label, type.key));
  }
  await fillResidentOptions();

  document.getElementById("prev-month").addEventListener("click", () => showMonth(viewYear, viewMonth - 1));
  document.getElementById("next-month").addEventListener("click", () => showMonth(viewYear, viewMonth + 1));
  document.getElementById("this-month").addEventListener("click", () => selectDate(todayString()));
  addButton.addEventListener("click", () => openForm());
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

  const params = new URLSearchParams(window.location.search);
  selectedDate = params.get("date") ?? todayString();
  const firstDate = parseDate(selectedDate);
  await showMonth(firstDate.getFullYear(), firstDate.getMonth());
  await loadDay();

  if (params.has("recordId")) {
    openFormFromRecord(params);
    history.replaceState(null, "", "/calendar.html");
  }
}

init();