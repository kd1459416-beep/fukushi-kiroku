import {
    apiFetch,
    createButton,
    createElement,
    errorMessage,
    readErrorMessage,
    setupAccount,
    setupFontSize,
    showToast,
} from "./common.js";

const MIN_PASSWORD_LENGTH = 8;

const staffForm = document.getElementById("staff-form");
const staffList = document.getElementById("staff-list");
const passwordDialog = document.getElementById("password-dialog");
const passwordForm = document.getElementById("password-form");
const passwordTarget = document.getElementById("password-target");

let me = null;
let passwordStaff = null;

function showFormError(form, message) {
    form.querySelector(".record-form__error").textContent = message;
}

async function postJson(url, body, fallbackMessage) {
    const response = await apiFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        throw new Error(await readErrorMessage(response, fallbackMessage));
    }
    return response;
}

// ---- 一覧 ----

async function loadStaff() {
    try {
        const response = await apiFetch("/api/staff");
        if (!response.ok) {
            throw new Error(await readErrorMessage(response, "職員の一覧を読み込めませんでした。"));
        }
        const staffMembers = await response.json();
        staffList.replaceChildren(...staffMembers.map(createStaffItem));
    } catch (error) {
        console.error(error);
        staffList.replaceChildren(createElement("li", "manage__empty", errorMessage(error)));
    }
}

function createStaffItem(staff) {
    const item = createElement("li", staff.enabled ? "manage__item" : "manage__item is-disabled");

    const info = createElement("div", "manage__info");
    info.append(
        createElement("span", "manage__name", staff.name),
        createElement("span", "manage__login-id", `ID：${staff.loginId}`),
        createElement("span", `manage__badge manage__badge--${staff.role.toLowerCase()}`, staff.roleLabel),
    );
    if (!staff.enabled) {
        info.append(createElement("span", "manage__badge manage__badge--disabled", "使えない"));
    }

    const actions = createElement("div", "manage__actions");
    actions.append(createButton("record-form__cancel", "パスワードを再設定", () => openPasswordDialog(staff)));
    const isMe = me !== null && me.loginId === staff.loginId;
    if (!isMe) {
        const label = staff.enabled ? "使えなくする" : "使えるようにする";
        actions.append(createButton("record-form__cancel", label, () => changeEnabled(staff)));
    }

    item.append(info, actions);
    return item;
}

// ---- 追加する ----

async function addStaff(event) {
    event.preventDefault();
    const loginId = staffForm.elements.loginId.value.trim();
    const name = staffForm.elements.name.value.trim();
    const password = staffForm.elements.password.value;
    const role = staffForm.elements.role.value;

    if (password.length < MIN_PASSWORD_LENGTH) {
        showFormError(staffForm, `パスワードは${MIN_PASSWORD_LENGTH}文字以上にしてください。`);
        staffForm.elements.password.focus();
        return;
    }

    const button = staffForm.querySelector(".record-form__save");
    button.disabled = true;
    showFormError(staffForm, "");

    try {
        await postJson("/api/staff", { loginId, name, password, role }, "職員を追加できませんでした。");
        staffForm.reset();
        showToast(`${name}さんを追加しました`);
        await loadStaff();
    } catch (error) {
        console.error(error);
        showFormError(staffForm, errorMessage(error));
    } finally {
        button.disabled = false;
    }
}

// ---- 使えなくする／使えるようにする ----

async function changeEnabled(staff) {
    const nextEnabled = !staff.enabled;
    const question = nextEnabled
        ? `${staff.name}さんを、また使えるようにしますか？`
        : `${staff.name}さんを使えなくしますか？\nログインできなくなります。今までの記録は残ります。`;
    if (!window.confirm(question)) {
        return;
    }

    try {
        await postJson(`/api/staff/${staff.id}/enabled`, { enabled: nextEnabled }, "変更できませんでした。");
        showToast(nextEnabled ? `${staff.name}さんを使えるようにしました` : `${staff.name}さんを使えなくしました`);
        await loadStaff();
    } catch (error) {
        console.error(error);
        showToast(errorMessage(error));
    }
}

// ---- パスワードを再設定する ----

function openPasswordDialog(staff) {
    passwordStaff = staff;
    passwordTarget.textContent = `${staff.name}さん（ID：${staff.loginId}）`;
    passwordForm.reset();
    showFormError(passwordForm, "");
    passwordDialog.showModal();
}

async function resetPassword(event) {
    event.preventDefault();
    const password = passwordForm.elements.password.value;
    if (password.length < MIN_PASSWORD_LENGTH) {
        showFormError(passwordForm, `パスワードは${MIN_PASSWORD_LENGTH}文字以上にしてください。`);
        return;
    }

    const button = passwordForm.querySelector(".record-form__save");
    button.disabled = true;

    try {
        await postJson(`/api/staff/${passwordStaff.id}/password`, { password }, "再設定できませんでした。");
        passwordDialog.close();
        showToast(`${passwordStaff.name}さんのパスワードを再設定しました`);
    } catch (error) {
        console.error(error);
        showFormError(passwordForm, errorMessage(error));
    } finally {
        button.disabled = false;
    }
}

// ---- 最初に動かす ----

async function init() {
    setupFontSize();
    staffForm.addEventListener("submit", addStaff);
    passwordForm.addEventListener("submit", resetPassword);
    document.getElementById("password-cancel").addEventListener("click", () => passwordDialog.close());

    me = await setupAccount();
    await loadStaff();
}

init();