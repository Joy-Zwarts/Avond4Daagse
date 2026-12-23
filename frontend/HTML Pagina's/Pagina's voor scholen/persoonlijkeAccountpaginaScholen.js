const API_ROOT = String(
    window.AVOND4DAAGSE_API_BASE_URL || "http://localhost:8080"
).replace(/\/$/, "");

const API_URL = `${API_ROOT}/api`;
const LOGIN_URL = "inlogpaginaScholen.html";

const form = document.querySelector(".account-form");
const editButton = document.querySelector("#edit-account");
const logoutButton = document.querySelector("#logout-account");
const deleteButton = document.querySelector(".delete-account");
const accountTitle = document.querySelector(".account-panel h1");

const nameInput = document.querySelector("#name");
const birthDayInput = document.querySelector("#birth-day");
const birthMonthInput = document.querySelector("#birth-month");
const birthYearInput = document.querySelector("#birth-year");
const phoneInput = document.querySelector("#phone");
const addressInput = document.querySelector("#address");
const passwordInput = document.querySelector("#password");

let editing = false;
let profile = null;

function getAuthentication() {
    const localAccessToken = localStorage.getItem("accessToken");

    if (localAccessToken) {
        return {
            accessToken: localAccessToken,
            refreshToken: localStorage.getItem("refreshToken"),
            storage: localStorage
        };
    }

    const sessionAccessToken = sessionStorage.getItem("accessToken");

    if (sessionAccessToken) {
        return {
            accessToken: sessionAccessToken,
            refreshToken: sessionStorage.getItem("refreshToken"),
            storage: sessionStorage
        };
    }

    return null;
}

async function clearAuthentication() {
    // Alle localStorage- en sessionStorage-data verwijderen.
    localStorage.clear();
    sessionStorage.clear();

    // Niet-HttpOnly cookies verwijderen.
    document.cookie.split(";").forEach(cookie => {
        const cookieName =
            cookie.split("=")[0].trim();

        if (!cookieName) {
            return;
        }

        document.cookie =
            `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;

        document.cookie =
            `${cookieName}=; Max-Age=0; path=/`;
    });

    // Cache Storage leegmaken.
    if ("caches" in window) {
        const cacheNames =
            await caches.keys();

        await Promise.all(
            cacheNames.map(cacheName =>
                caches.delete(cacheName)
            )
        );
    }

    // Service workers uitschakelen.
    if ("serviceWorker" in navigator) {
        const registrations =
            await navigator.serviceWorker.getRegistrations();

        await Promise.all(
            registrations.map(registration =>
                registration.unregister()
            )
        );
    }

    // IndexedDB-databases verwijderen wanneer de browser dit ondersteunt.
    if (
        "indexedDB" in window &&
        typeof indexedDB.databases === "function"
    ) {
        const databases =
            await indexedDB.databases();

        await Promise.all(
            databases
                .map(database => database.name)
                .filter(Boolean)
                .map(databaseName =>
                    new Promise(resolve => {
                        const request =
                            indexedDB.deleteDatabase(
                                databaseName
                            );

                        request.onsuccess = resolve;
                        request.onerror = resolve;
                        request.onblocked = resolve;
                    })
                )
        );
    }
}

async function redirectToLogin() {
    await clearAuthentication();
    window.location.replace(LOGIN_URL);
}

async function refreshAccessToken() {
    const authentication = getAuthentication();

    if (!authentication?.refreshToken) {
        return false;
    }

    try {
        const response = await fetch(`${API_ROOT}/auth/refresh`, {
            method: "POST",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                refreshToken: authentication.refreshToken
            })
        });

        if (!response.ok) {
            return false;
        }

        const result = await response.json();

        if (!result.accessToken) {
            return false;
        }

        authentication.storage.setItem(
            "accessToken",
            result.accessToken
        );

        if (result.refreshToken) {
            authentication.storage.setItem(
                "refreshToken",
                result.refreshToken
            );
        }

        return true;
    } catch {
        return false;
    }
}

async function getErrorMessage(response) {
    const text = await response.text();

    if (!text) {
        return `API-fout (${response.status}).`;
    }

    try {
        const body = JSON.parse(text);

        if (typeof body === "string") {
            return body;
        }

        if (Array.isArray(body)) {
            return body.join(" ");
        }

        if (body.errors) {
            return Object.values(body.errors).flat().join(" ");
        }

        return body.detail ?? body.title ?? body.message ?? text;
    } catch {
        return text;
    }
}

async function apiRequest(endpoint, options = {}, retry = true) {
    const authentication = getAuthentication();

    if (!authentication?.accessToken) {
        redirectToLogin();
        throw new Error("Je bent niet ingelogd.");
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            Accept: "application/json",
            Authorization: `Bearer ${authentication.accessToken}`,
            ...(options.body
                ? { "Content-Type": "application/json" }
                : {}),
            ...(options.headers ?? {})
        },
        cache: "no-store"
    });

    if (response.status === 401 && retry) {
        if (await refreshAccessToken()) {
            return apiRequest(endpoint, options, false);
        }

        redirectToLogin();
        throw new Error("Je sessie is verlopen.");
    }

    if (response.status === 401) {
        redirectToLogin();
        throw new Error("Je sessie is verlopen.");
    }

    if (!response.ok) {
        throw new Error(await getErrorMessage(response));
    }

    if (response.status === 204) {
        return null;
    }

    const contentType = response.headers.get("content-type") ?? "";

    return contentType.includes("application/json")
        ? response.json()
        : null;
}

function showMessage(message, type = "error") {
    let messageElement = document.querySelector("#account-message");

    if (!messageElement) {
        messageElement = document.createElement("p");
        messageElement.id = "account-message";
        messageElement.setAttribute("role", "status");
        form.before(messageElement);
    }

    messageElement.textContent = message;
    messageElement.dataset.type = type;
}

function getProfileValue(object, ...names) {
    if (!object) {
        return null;
    }

    for (const name of names) {
        if (object[name] !== undefined && object[name] !== null) {
            return object[name];
        }
    }

    return null;
}

function splitName(value) {
    const parts = String(value ?? "")
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    return {
        voornaam: parts[0] ?? "",
        achternaam: parts.slice(1).join(" ")
    };
}

function formatDateForInputs(value) {
    if (!value) {
        return;
    }

    const date = String(value).slice(0, 10).split("-");

    if (date.length !== 3) {
        return;
    }

    birthYearInput.value = Number(date[0]) || "";
    birthMonthInput.value = Number(date[1]) || "";
    birthDayInput.value = Number(date[2]) || "";
}

function getDateFromInputs() {
    const day = Number(birthDayInput.value);
    const month = Number(birthMonthInput.value);
    const year = Number(birthYearInput.value);

    if (!day && !month && !year) {
        return null;
    }

    if (
        !Number.isInteger(day) ||
        !Number.isInteger(month) ||
        !Number.isInteger(year) ||
        day < 1 || day > 31 ||
        month < 1 || month > 12 ||
        year < 1900 || year > 2100
    ) {
        throw new Error("Vul een geldige geboortedatum in.");
    }

    const date = new Date(Date.UTC(year, month - 1, day));

    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) {
        throw new Error("Vul een geldige geboortedatum in.");
    }

    return `${year.toString().padStart(4, "0")}-${month
        .toString()
        .padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
}

function setFieldsDisabled(disabled) {
    [nameInput, birthDayInput, birthMonthInput, birthYearInput, phoneInput, addressInput, passwordInput]
        .forEach(field => {
            if (field) {
                field.disabled = disabled;
            }
        });
}

function updateButton() {
    editButton.innerHTML = editing
        ? '<i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Opslaan'
        : '<i class="fa-solid fa-pen" aria-hidden="true"></i> Bewerken';

    editButton.setAttribute(
        "aria-label",
        editing
            ? "Accountgegevens opslaan"
            : "Accountgegevens bewerken"
    );
}

function loadProfileIntoForm(data) {
    profile = data;

    const voornaam = getProfileValue(data, "voornaam", "Voornaam") ?? "";
    const achternaam = getProfileValue(data, "achternaam", "Achternaam") ?? "";
    const email = getProfileValue(data, "email", "Email") ?? "";
    const telefoonnummer = getProfileValue(
        data,
        "telefoonnummer",
        "Telefoonnummer",
        "phoneNumber",
        "PhoneNumber"
    ) ?? "";
    const woonplaats = getProfileValue(data, "woonplaats", "Woonplaats") ?? "";
    const geboortedatum = getProfileValue(
        data,
        "geboortedatum",
        "Geboortedatum"
    );

    nameInput.value = `${voornaam} ${achternaam}`.trim();
    phoneInput.value = telefoonnummer;
    addressInput.value = woonplaats;
    passwordInput.value = "";
    formatDateForInputs(geboortedatum);

    if (accountTitle) {
        accountTitle.textContent = email || nameInput.value || "Accountgegevens";
    }
}

async function loadProfile() {
    try {
        const data = await apiRequest("/me");
        loadProfileIntoForm(data);
    } catch (error) {
        showMessage(`Accountgegevens konden niet worden geladen: ${error.message}`);
    }
}

async function saveProfile() {
    const name = splitName(nameInput.value);
    const geboortedatum = getDateFromInputs();

    if (!name.voornaam || !name.achternaam) {
        throw new Error("Vul je voornaam en achternaam in.");
    }

    const updatedProfile = await apiRequest("/me", {
        method: "PUT",
        body: JSON.stringify({
            voornaam: name.voornaam,
            achternaam: name.achternaam,
            geboortedatum,
            woonplaats: addressInput.value.trim() || null,
            telefoonnummer: phoneInput.value.trim() || null
        })
    });

    if (passwordInput.value.trim()) {
        const currentPassword = window.prompt(
            "Vul je huidige wachtwoord in om het nieuwe wachtwoord op te slaan:"
        );

        if (!currentPassword) {
            throw new Error(
                "Wachtwoord wijzigen geannuleerd: huidig wachtwoord ontbreekt."
            );
        }

        await apiRequest("/me/password", {
            method: "PUT",
            body: JSON.stringify({
                huidigWachtwoord: currentPassword,
                nieuwWachtwoord: passwordInput.value
            })
        });
    }

    passwordInput.value = "";
    loadProfileIntoForm(updatedProfile);
}

editButton?.addEventListener("click", async () => {
    if (!editing) {
        editing = true;
        setFieldsDisabled(false);
        updateButton();
        nameInput?.focus();
        return;
    }

    editButton.disabled = true;

    try {
        await saveProfile();
        editing = false;
        setFieldsDisabled(true);
        updateButton();
        showMessage("Accountgegevens zijn opgeslagen.", "success");
    } catch (error) {
        showMessage(`Opslaan mislukt: ${error.message}`);
    } finally {
        editButton.disabled = false;
    }
});

logoutButton?.addEventListener(
    "click",
    async () => {
        if (
            !window.confirm(
                "Weet je zeker dat je wilt uitloggen?"
            )
        ) {
            return;
        }

        logoutButton.disabled = true;

        try {
            await clearAuthentication();
            window.location.replace(LOGIN_URL);
        } catch (error) {
            console.error(
                "Uitloggen mislukt:",
                error
            );

            // Ook bij een fout alsnog naar de loginpagina.
            window.location.replace(LOGIN_URL);
        }
    }
);

deleteButton?.addEventListener("click", () => {
    showMessage(
        "Een schoolaccount kan niet vanuit deze pagina worden verwijderd. Neem contact op met het bestuur."
    );
});

setFieldsDisabled(true);
updateButton();
loadProfile();
