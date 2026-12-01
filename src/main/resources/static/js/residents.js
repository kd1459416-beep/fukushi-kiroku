import {
    apiFetch,
    compareRooms,
    createButton,
    createElement,
    errorMessage,
    readErrorMessage,
    setupAccount,
    setupFontSize,
    showToast,
} from "./common.js";

const residentForm = document.getElementById("resident-form");
const residentList = document.getElementById("resident-list");
const editDialog = document.getElementById("edit-dialog");
const editForm = document.getElementById("edit-form");

let editingResident = null;

function showFormError(form, message) {
    form.querySelector(".record-form__error").textContent = message;
}

function readResidentForm(form) {
    return {
        room: form.elements.room.value.trim(),
        name: form.elements.name.value.trim(),
        nameKana: form.elements.nameKana.value.trim(),
    };
}

function residentLabel(resident) {
    return `${resident.room ?? ""} ${resident.name}`.trim();
}

async function sendJson(url, method, body, fallbackMessage) {
    const response = await apiFetch(url, {
        method: method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        throw new Error(await readErrorMessage(response, fallbackMessage));
    }
    return response.json();
}

// ---- 一覧 ----

async function loadResidents() {
    try {
        const response = await apiFetch("/api/residents");
        if (!response.ok) {
            throw new Error(await readErrorMessage(response, "利用者の一覧を読み込めませんでした。"));
        }
        const residents = await response.json();
        residents.sort((a, b) => Number(b.active) - Number(a.active) || compareRooms(a.room, b.room));
        residentList.replaceChildren(...residents.map(createResidentItem));
    } catch (error) {
        console.error(error);
        residentList.replaceChildren(createElement("li", "manage__item", errorMessage(error)));
    }
}

function createResidentItem(resident) {
    const item = createElement("li", resident.active ? "manage__item" : "manage__item is-disabled");

    const info = createElement("div", "manage__info");
    info.append(createElement("span", "manage__name", residentLabel(resident)));
    if (resident.nameKana) {
        info.append(createElement("span", "manage__sub", resident.nameKana));
    }
    if (!resident.active) {
        info.append(createElement("span", "manage__badge manage__badge--disabled", "退所"));
    }

    const actions = createElement("div", "manage__actions");
    actions.append(
        createButton("record-form__cancel", "直す", () => openEditDialog(resident)),
        createButton("record-form__cancel", resident.active ? "退所にする" : "入所に戻す", () => changeActive(resident)),
    );

    item.append(info, actions);
    return item;
}

// ---- 追加する ----

async function addResident(event) {
    event.preventDefault();
    const resident = readResidentForm(residentForm);
    if (resident.name === "") {
        showFormError(residentForm, "名前を入れてください。");
        residentForm.elements.name.focus();
        return;
    }

    const button = residentForm.querySelector(".record-form__save");
    button.disabled = true;
    showFormError(residentForm, "");

    try {
        await sendJson("/api/residents", "POST", resident, "利用者を追加できませんでした。");
        residentForm.reset();
        showToast(`${resident.name}さんを追加しました`);
        await loadResidents();
    } catch (error) {
        console.error(error);
        showFormError(residentForm, errorMessage(error));
    } finally {
        button.disabled = false;
    }
}

// ---- 直す ----

function openEditDialog(resident) {
    editingResident = resident;
    editForm.elements.room.value = resident.room ?? "";
    editForm.elements.name.value = resident.name;
    editForm.elements.nameKana.value = resident.nameKana ?? "";
    showFormError(editForm, "");
    editDialog.showModal();
}

async function saveEdit(event) {
    event.preventDefault();
    const resident = readResidentForm(editForm);
    if (resident.name === "") {
        showFormError(editForm, "名前を入れてください。");
        editForm.elements.name.focus();
        return;
    }

    const button = editForm.querySelector(".record-form__save");
    button.disabled = true;

    try {
        await sendJson(`/api/residents/${editingResident.id}`, "PUT", resident, "直せませんでした。");
        editDialog.close();
        showToast(`${resident.name}さんの情報を直しました`);
        await loadResidents();
    } catch (error) {
        console.error(error);
        showFormError(editForm, errorMessage(error));
    } finally {
        button.disabled = false;
    }
}

// ---- 退所にする／入所に戻す ----

async function changeActive(resident) {
    const nextActive = !resident.active;
    const question = nextActive
        ? `${resident.name}さんを、入所中に戻しますか？`
        : `${resident.name}さんを退所にしますか？\n記録や予定で選べなくなります。今までの記録は残ります。`;
    if (!window.confirm(question)) {
        return;
    }

    try {
        await sendJson(`/api/residents/${resident.id}/active`, "POST", { active: nextActive }, "変更できませんでした。");
        showToast(nextActive ? `${resident.name}さんを入所中に戻しました` : `${resident.name}さんを退所にしました`);
        await loadResidents();
    } catch (error) {
        console.error(error);
        showToast(errorMessage(error));
    }
}

// ---- 最初に動かす ----

async function init() {
    setupFontSize();
    setupAccount();
    residentForm.addEventListener("submit", addResident);
    editForm.addEventListener("submit", saveEdit);
    document.getElementById("edit-cancel").addEventListener("click", () => editDialog.close());
    await loadResidents();
}

init();