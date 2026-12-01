import { apiFetch, createElement, formatJapaneseDate, todayString } from "./common.js";

const title = document.getElementById("today-schedule-title");
const list = document.getElementById("today-schedule-list");

function dateLabel(dateString) {
  if (dateString === todayString()) {
    return "今日の予定";
  }
  return `${formatJapaneseDate(dateString)}の予定`;
}

function scheduleRow(event) {
  const row = createElement("li", `today-schedule__item type--${event.type.toLowerCase()}`);
  row.append(
    createElement("span", "today-schedule__time", event.startTime ? event.startTime.slice(0, 5) : "終日"),
    createElement("span", "day-event__type", event.typeLabel),
    createElement("span", "today-schedule__name", event.title),
    createElement("span", "today-schedule__resident", event.residentLabel ?? "施設全体"),
  );
  return row;
}

export async function loadDaySchedule(dateString) {
  const label = dateLabel(dateString);
  title.textContent = label;
  list.innerHTML = "";

  try {
    const response = await apiFetch(`/api/schedule/day?date=${dateString}`);
    if (!response.ok) {
      throw new Error(`予定を取得できませんでした（${response.status}）`);
    }
    const events = await response.json();

    if (events.length === 0) {
      list.append(createElement("li", "today-schedule__empty", "予定はありません。"));
      return;
    }
    title.textContent = `${label}（${events.length}件）`;
    for (const event of events) {
      list.append(scheduleRow(event));
    }
  } catch (error) {
    console.error(error);
    list.append(createElement("li", "today-schedule__empty", "予定を読み込めませんでした。"));
  }
}