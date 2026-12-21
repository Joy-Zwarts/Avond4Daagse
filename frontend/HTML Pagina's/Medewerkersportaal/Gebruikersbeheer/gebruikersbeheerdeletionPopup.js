const API_ROOT = String(
    window.AVOND4DAAGSE_API_BASE_URL || "http://localhost:8080"
).replace(/\/$/, "");

const API_BASE_URL = `${API_ROOT}/api`;
const MEDEWERKERSACCOUNTEN_ROUTE =
    "/Medewerkersaccounts";
const accountId = new URLSearchParams(window.location.search).get("user");

const button = document.querySelector("#delete-user");
const keep = document.querySelector("[data-user-link]");
const message = document.querySelector("#message");
const personCard = document.querySelector(".delete-person");
const personIcon = document.querySelector(".person-icon");
const title = document.querySelector("[data-user-title]");
const fullname = document.querySelector("[data-fullname]");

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

function clearAuthentication() {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("refreshToken");
}

function redirectToLogin() {
    clearAuthentication();
    window.location.href = "../inlogpaginaMedewerkers.html";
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

        authentication.storage.setItem("accessToken", result.accessToken);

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

async function apiRequest(path, options = {}, retry = true) {
    const authentication = getAuthentication();

    if (!authentication?.accessToken) {
        redirectToLogin();
        throw new Error("Je bent niet ingelogd.");
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers: {
            Accept: "application/json",
            Authorization: `Bearer ${authentication.accessToken}`,
            ...(options.body
                ? { "Content-Type": "application/json" }
                : {}),
            ...(options.headers ?? {})
        }
    });

    if (response.status === 401 && retry) {
        if (await refreshAccessToken()) {
            return apiRequest(path, options, false);
        }

        redirectToLogin();
        throw new Error("Je sessie is verlopen.");
    }

    if (response.status === 401) {
        redirectToLogin();
        throw new Error("Je sessie is verlopen.");
    }

    const text = await response.text();
    let data = null;

    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        // De API gaf gewone tekst terug.
    }

    if (!response.ok) {
        const message = Array.isArray(data)
            ? data.join(" ")
            : data?.detail || data?.title || data?.message || text;

        if (response.status === 403) {
            throw new Error(
                "Je hebt geen toestemming om deze gebruiker te verwijderen."
            );
        }

        throw new Error(
            message || `API-fout (${response.status}).`
        );
    }

    return response.status === 204 ? null : data;
}

function firstValue(object, ...keys) {
    for (const key of keys) {
        const value = object?.[key];

        if (value !== undefined && value !== null && String(value).trim()) {
            return value;
        }
    }

    return "";
}

function profilePhotoUrl(photoPath) {
    if (!photoPath) {
        return "";
    }

    const url = /^https?:\/\//i.test(photoPath)
        ? photoPath
        : `${API_ROOT}${photoPath.startsWith("/") ? photoPath : `/${photoPath}`}`;

    return `${url}${url.includes("?") ? "&" : "?"}v=${Date.now()}`;
}

function showMessage(text, isError = false) {
    if (!message) {
        return;
    }

    message.textContent = text;
    message.className = isError
        ? "status-message error"
        : "status-message success";
}

function renderEmployee(employee) {
    const account = employee?.account ?? employee?.Account ?? {};
    const voornaam = firstValue(account, "voornaam", "Voornaam");
    const achternaam = firstValue(account, "achternaam", "Achternaam");
    const name = [voornaam, achternaam].filter(Boolean).join(" ") ||
        "Onbekende medewerker";
    const photo = firstValue(employee, "profielfoto", "Profielfoto");

    if (title) {
        title.textContent = name;
    }

    if (fullname) {
        fullname.textContent = firstValue(
            account,
            "emailadres",
            "Emailadres",
            "email",
            "Email"
        ) || "";
    }

    if (personIcon) {
        personIcon.replaceChildren();

        if (photo) {
            const image = document.createElement("img");
            image.src = profilePhotoUrl(photo);
            image.alt = `Profielfoto van ${name}`;
            image.className = "delete-profile-photo";
            image.addEventListener("error", () => {
                personIcon.innerHTML =
                    '<i class="fa-solid fa-user" aria-hidden="true"></i>';
            });
            personIcon.append(image);
        } else {
            personIcon.innerHTML =
                '<i class="fa-solid fa-user" aria-hidden="true"></i>';
        }
    }

    if (keep) {
        keep.href = `gebruikersbeheerViewPopup.html?user=${encodeURIComponent(accountId)}`;
    }

    if (button) {
        button.disabled = false;
    }
}

function closeParentDialog() {
    const profileFrame = window.frameElement;

    if (profileFrame?.id === "person-page") {
        profileFrame.closest("dialog")?.close();
    }
}

async function load() {
    if (!accountId) {
        showMessage("Kies eerst een gebruiker in het overzicht.", true);
        return;
    }

    try {
        const employee = await apiRequest(
            `${MEDEWERKERSACCOUNTEN_ROUTE}/${encodeURIComponent(accountId)}`
        );

        renderEmployee(employee);
        showMessage("");
    } catch (error) {
        console.error("Medewerkersaccount laden mislukt:", error);
        showMessage(error.message, true);
    }
}

button?.addEventListener("click", async () => {
    if (!accountId || button.disabled) {
        return;
    }

    const name = title?.textContent || "deze gebruiker";

    if (!window.confirm(
        `Wil je ${name} definitief verwijderen? ` +
        "Het account, medewerkersaccount en de gekoppelde gegevens worden verwijderd."
    )) {
        return;
    }

    button.disabled = true;
    showMessage("Gebruiker verwijderen...");

    try {
        await apiRequest(
            `${MEDEWERKERSACCOUNTEN_ROUTE}/${encodeURIComponent(accountId)}`,
            { method: "DELETE" }
        );

        personCard.hidden = true;
        button.hidden = true;
        keep.textContent = "Terug naar overzicht";
        keep.href = "gebruikersbeheer.html";
        showMessage("De gebruiker is verwijderd.");

        setTimeout(closeParentDialog, 800);
    } catch (error) {
        console.error("Gebruiker verwijderen mislukt:", error);
        showMessage(
            `Verwijderen mislukt: ${error.message}`,
            true
        );
        button.disabled = false;
    }
});

load();
