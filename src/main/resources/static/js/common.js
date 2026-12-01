// =========================================================
// 全部の画面で使う、共通の道具箱
// ほかのファイルからは import { 道具の名前 } from "./common.js"; で借りる
// =========================================================

const FONT_SIZE_KEY = "fontSize";

export const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

// ---- ブラウザに覚えさせる ----

export function saveSetting(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch (error) {
        // 保存できない環境では、今の画面だけに反映する
    }
}

export function loadSetting(key, fallback) {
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

export function setupFontSize() {
    applyFontSize(loadSetting(FONT_SIZE_KEY, "normal"));
    document.querySelectorAll(".font-size__button").forEach((button) => {
        button.addEventListener("click", () => applyFontSize(button.dataset.size));
    });
}

// ---- 日付と時刻 ----

export function twoDigits(number) {
    return String(number).padStart(2, "0");
}

export function formatDate(date) {
    return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}

export function parseDate(dateString) {
    return new Date(dateString + "T00:00:00");
}

export function todayString() {
    return formatDate(new Date());
}

export function currentTime() {
    const now = new Date();
    return `${twoDigits(now.getHours())}:${twoDigits(now.getMinutes())}`;
}

export function formatJapaneseDate(dateString, { withYear = false } = {}) {
    const date = parseDate(dateString);
    const year = withYear ? `${date.getFullYear()}年` : "";
    return `${year}${date.getMonth() + 1}月${date.getDate()}日（${WEEKDAYS[date.getDay()]}）`;
}

export function formatShortDate(dateString) {
    const date = parseDate(dateString);
    return `${date.getMonth() + 1}/${date.getDate()}`;
}

export function formatTime(dateTimeString) {
    const date = new Date(dateTimeString.slice(0, 19));
    return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

export function formatDateTime(dateTimeString) {
    const date = new Date(dateTimeString.slice(0, 19));
    return `${date.getMonth() + 1}/${date.getDate()} ${formatTime(dateTimeString)}`;
}

// ---- 並べ替え ----

export function compareRooms(roomA, roomB) {
    return (roomA ?? "").localeCompare(roomB ?? "", "ja", { numeric: true });
}

// ---- 画面の部品を作る ----

export function createElement(tagName, className, text) {
    const element = document.createElement(tagName);
    element.className = className;
    if (text !== undefined) {
        element.textContent = text;
    }
    return element;
}

export function createButton(className, text, onClick) {
    const button = createElement("button", className, text);
    button.type = "button";
    button.addEventListener("click", onClick);
    return button;
}

// ---- エラーの文 ----

export async function readErrorMessage(response, fallback) {
    const data = await response.json().catch(() => ({}));
    return data.message ?? fallback;
}

export function errorMessage(error) {
    return error instanceof TypeError ? "サーバーにつながりませんでした。" : error.message;
}

// ---- お知らせ（画面の下に出る） ----

let toastTimer = null;

export function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 4000);
}

// ---- サーバーとのやり取り（ログインと CSRF 対策つき） ----

function readCookie(name) {
    const prefix = `${name}=`;
    for (const part of document.cookie.split("; ")) {
        if (part.startsWith(prefix)) {
            return decodeURIComponent(part.slice(prefix.length));
        }
    }
    return null;
}

async function csrfToken({ refresh = false } = {}) {
    let token = refresh ? null : readCookie("XSRF-TOKEN");
    if (token === null) {
        await fetch("/api/csrf");
        token = readCookie("XSRF-TOKEN");
    }
    return token;
}

export async function apiFetch(url, options = {}) {
    const method = (options.method ?? "GET").toUpperCase();
    const needsToken = method !== "GET" && method !== "HEAD";

    const send = async (refreshToken) => {
        const headers = new Headers(options.headers ?? {});
        if (needsToken) {
            headers.set("X-XSRF-TOKEN", await csrfToken({ refresh: refreshToken }));
        }
        return fetch(url, { ...options, headers });
    };

    let response = await send(false);
    if (needsToken && response.status === 403) {
        response = await send(true);
    }
    if (response.status === 401) {
        window.location.href = "/login.html";
        throw new Error("ログインが切れました。もう一度ログインしてください。");
    }
    return response;
}
// ---- ログイン中の職員 ----

let signedInStaff = null;

export function currentStaffName() {
    return signedInStaff?.name ?? "";
}

export async function setupAccount() {
    const nameArea = document.getElementById("account-name");
    const logoutButton = document.getElementById("logout-button");

    try {
        const response = await apiFetch("/api/me");
        if (response.ok) {
            signedInStaff = await response.json();
            nameArea.textContent = `${signedInStaff.name} さん`;
            if (signedInStaff.role === "ADMIN") {
                document.querySelectorAll("[data-admin-only]").forEach((element) => {
                    element.hidden = false;
                });
            }
        }
    } catch (error) {
        console.error(error);
    }

    logoutButton.addEventListener("click", async () => {
        if (!window.confirm("ログアウトしますか？")) {
            return;
        }
        try {
            await apiFetch("/logout", { method: "POST" });
        } finally {
            window.location.href = "/login.html?logout";
        }
    });

    return signedInStaff;
}