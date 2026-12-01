// 記録の画面の「今日の予定」
// app.js と名前がぶつからないように、名前の頭に schedule を付けている

const SCHEDULE_WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const todayScheduleTitle = document.getElementById("today-schedule-title");
const todayScheduleList = document.getElementById("today-schedule-list");

function scheduleDateLabel(dateString) {
  const date = new Date(dateString + "T00:00:00");
  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isToday) {
    return "今日の予定";
  }
  return `${date.getMonth() + 1}月${date.getDate()}日（${SCHEDULE_WEEKDAYS[date.getDay()]}）の予定`;
}

function scheduleListItem(className, text) {
  const item = document.createElement("li");
  item.className = className;
  item.textContent = text;
  return item;
}

function scheduleRow(event) {
  const row = document.createElement("li");
  row.className = `today-schedule__item type--${event.type.toLowerCase()}`;

  const parts = [
    ["today-schedule__time", event.startTime ? event.startTime.slice(0, 5) : "終日"],
    ["day-event__type", event.typeLabel],
    ["today-schedule__name", event.title],
    ["today-schedule__resident", event.residentLabel ?? "施設全体"],
  ];
  for (const [className, text] of parts) {
    const span = document.createElement("span");
    span.className = className;
    span.textContent = text;
    row.append(span);
  }
  return row;
}

async function loadDaySchedule(dateString) {
  const label = scheduleDateLabel(dateString);
  todayScheduleTitle.textContent = label;
  todayScheduleList.innerHTML = "";

  try {
    const response = await fetch(`/api/schedule/day?date=${dateString}`);
    if (!response.ok) {
      throw new Error(`予定を取得できませんでした（${response.status}）`);
    }
    const events = await response.json();

    if (events.length === 0) {
      todayScheduleList.append(scheduleListItem("today-schedule__empty", "予定はありません。"));
      return;
    }
    todayScheduleTitle.textContent = `${label}（${events.length}件）`;
    for (const event of events) {
      todayScheduleList.append(scheduleRow(event));
    }
  } catch (error) {
    console.error(error);
    todayScheduleList.append(scheduleListItem("today-schedule__empty", "予定を読み込めませんでした。"));
  }
}