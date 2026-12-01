import { apiFetch, errorMessage, setupFontSize } from "./common.js";

const form = document.getElementById("login-form");
const message = document.getElementById("login-message");

function showMessage(text, type) {
    message.textContent = text;
    message.className = `login__message login__message--${type}`;
    message.hidden = false;
}

async function login(event) {
    event.preventDefault();
    const button = form.querySelector(".login__button");
    button.disabled = true;
    button.textContent = "確かめています…";

    try {
        const response = await apiFetch("/login", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                username: form.elements.username.value.trim(),
                password: form.elements.password.value,
            }),
        });
        if (response.url.includes("error")) {
            showMessage("ログインIDかパスワードが違います。", "error");
            form.elements.password.value = "";
            form.elements.password.focus();
            return;
        }
        window.location.href = "/";
    } catch (error) {
        console.error(error);
        showMessage(errorMessage(error), "error");
    } finally {
        button.disabled = false;
        button.textContent = "ログインする";
    }
}

function init() {
    setupFontSize();
    const params = new URLSearchParams(window.location.search);
    if (params.has("logout")) {
        showMessage("ログアウトしました。", "info");
    }
    form.addEventListener("submit", login);
}

init();