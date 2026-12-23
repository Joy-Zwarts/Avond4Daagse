const API_ROOT = String(
    window.AVOND4DAAGSE_API_BASE_URL || "http://localhost:8080"
).replace(/\/$/, "");

const API_BASE_URL = `${API_ROOT}/api`;

const search = document.querySelector("#search");
const suggestions = document.querySelector("#suggestions");
const list = document.querySelector("#users");
const empty = document.querySelector("#empty");
const form = document.querySelector("#new-user");
const add = document.querySelector("#add-user");
const message = document.querySelector("#message");
const dialog = document.querySelector("#person-dialog");
const frame = document.querySelector("#person-page");

let people = [];
let matches = [];
let active = -1;
let selectedId = null;
let currentPermissions = new Set();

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

    const responseText = await response.text();

    let result = null;

    try {
        result = responseText
            ? JSON.parse(responseText)
            : null;
    } catch {
        result = responseText;
    }

    if (response.status === 403) {
        throw new Error(
            "Je hebt geen toestemming om deze actie uit te voeren."
        );
    }

    if (!response.ok) {
        const errorMessage = Array.isArray(result)
            ? result.join(" ")
            : typeof result === "string"
                ? result
                : result?.detail ||
                  result?.title ||
                  result?.message ||
                  responseText;

        throw new Error(
            errorMessage || `API-fout (${response.status}).`
        );
    }

    return response.status === 204 ? null : result;
}

function escapeHtml(value = "") {
    return String(value ?? "").replace(
        /[&<>"']/g,
        character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]
    );
}

function firstValue(object, ...keys) {
    for (const key of keys) {
        const value = object?.[key];

        if (
            value !== undefined &&
            value !== null &&
            String(value).trim() !== ""
        ) {
            return value;
        }
    }

    return "";
}

function normalizeRoles(value) {
    const roles = Array.isArray(value)
        ? value
        : Array.isArray(value?.rollen)
            ? value.rollen
            : Array.isArray(value?.Rollen)
                ? value.Rollen
                : [];

    return roles
        .map(role => {
            if (typeof role === "string") {
                return role;
            }

            return role?.rolTitel ??
                role?.RolTitel ??
                role?.name ??
                role?.Name ??
                "";
        })
        .filter(Boolean);
}

function hasPermission(permission) {
    return currentPermissions.has(
        String(permission).toUpperCase()
    );
}

async function loadPermissions() {
    const profile = await apiRequest("/me");

    const permissions =
        profile?.permissions ??
        profile?.Permissions ??
        [];

    currentPermissions = new Set(
        permissions.map(permission =>
            String(permission).toUpperCase()
        )
    );
}

function normalizeEmployee(item, accountFallback = {}) {
    const account =
        item?.account ??
        item?.Account ??
        accountFallback ??
        {};

    const accountId = Number(
        firstValue(item, "accountId", "AccountId") ||
        firstValue(
            account,
            "accountId",
            "AccountId",
            "id",
            "Id"
        )
    );

    const voornaam = firstValue(
        account,
        "voornaam",
        "Voornaam"
    );

    const achternaam = firstValue(
        account,
        "achternaam",
        "Achternaam"
    );

    const fullname =
        [voornaam, achternaam]
            .filter(Boolean)
            .join(" ") ||
        firstValue(
            item,
            "fullname",
            "naam",
            "Naam"
        ) ||
        `Medewerker ${accountId || "onbekend"}`;

    const rollen = normalizeRoles(
        item?.rollen ??
        item?.Rollen ??
        account?.rollen ??
        account?.Rollen
    );

    return {
        id: accountId,
        accountId,
        fullname,
        email: firstValue(
            account,
            "emailadres",
            "Emailadres",
            "email",
            "Email"
        ),
        role: rollen[0] || "Geen rol",
        roles: rollen,
        birthdate: firstValue(
            account,
            "geboortedatum",
            "Geboortedatum"
        ),
        address: firstValue(
            account,
            "woonplaats",
            "Woonplaats",
            "adres",
            "Adres"
        ),
        phone: firstValue(
            account,
            "telefoonnummer",
            "Telefoonnummer"
        ),
        photo: firstValue(
            item,
            "profielfoto",
            "Profielfoto"
        ) || firstValue(
            account,
            "profielfoto",
            "Profielfoto"
        ),
        account,
        raw: item
    };
}

function profilePhotoUrl(photoPath) {
    if (!photoPath) {
        return "";
    }

    const url = /^https?:\/\//i.test(photoPath)
        ? photoPath
        : `${API_ROOT}${
            photoPath.startsWith("/")
                ? photoPath
                : `/${photoPath}`
        }`;

    return `${url}${url.includes("?") ? "&" : "?"}v=${Date.now()}`;
}

function showMessage(text, isError = false) {
    if (!message) {
        return;
    }

    message.textContent = text;
    message.className = isError
        ? "error"
        : "success";
}

function closeSuggestions() {
    if (!suggestions || !search) {
        return;
    }

    suggestions.hidden = true;
    search.setAttribute("aria-expanded", "false");
    search.removeAttribute("aria-activedescendant");
    active = -1;
}

function choose(person) {
    if (!search) {
        return;
    }

    search.value = person.fullname;
    selectedId = person.id;
    render(false);
    search.focus();
}

function createViewButton(person) {
    if (!hasPermission(
        "MEDEWERKERSACCOUNTS_DETAILS_BEKIJKEN"
    )) {
        return null;
    }

    const link = document.createElement("a");
    link.className = "button view";
    link.textContent = "Bekijken";
    link.href =
        `gebruikersbeheerViewPopup.html?user=${
            encodeURIComponent(person.id)
        }`;

    link.addEventListener("click", event => {
        event.preventDefault();

        selectedId = person.id;
        frame.src = link.href;
        dialog.showModal();
    });

    return link;
}

function render(showSuggestionItems) {
    if (!search || !list || !suggestions || !empty) {
        return;
    }

    const term = search.value
        .trim()
        .toLocaleLowerCase("nl");

    matches = people.filter(person => {
        if (selectedId) {
            return person.id === selectedId;
        }

        return [
            person.fullname,
            person.role,
            person.email
        ]
            .join(" ")
            .toLocaleLowerCase("nl")
            .includes(term);
    });

    list.replaceChildren();
    suggestions.replaceChildren();
    closeSuggestions();

    empty.hidden = matches.length > 0;

    for (const person of matches) {
        const row = document.createElement("article");
        row.className = "card shadow user-row";

        const icon = document.createElement("span");
        icon.className = "user-icon";

        if (person.photo) {
            const image = document.createElement("img");
            image.src = profilePhotoUrl(person.photo);
            image.alt =
                `Profielfoto van ${person.fullname}`;
            image.className = "user-photo";

            image.addEventListener("error", () => {
                icon.replaceChildren();
                icon.innerHTML =
                    '<i class="fa-solid fa-user" aria-hidden="true"></i>';
            });

            icon.append(image);
        } else {
            icon.innerHTML =
                '<i class="fa-solid fa-user" aria-hidden="true"></i>';
        }

        const name = document.createElement("span");
        name.className = "user-name";
        name.textContent = person.fullname;

        const role = document.createElement("span");
        role.className = "role";
        role.textContent = person.role;

        row.append(icon, name, role);

        const viewButton = createViewButton(person);

        if (viewButton) {
            row.append(viewButton);
        }

        list.append(row);

        if (showSuggestionItems && term) {
            const option = document.createElement("li");
            option.id = `suggestie-${person.id}`;
            option.setAttribute("role", "option");
            option.setAttribute("aria-selected", "false");
            option.textContent =
                `${person.fullname} (${person.email || "geen e-mailadres"}) · ${person.role}`;

            option.addEventListener("click", () =>
                choose(person)
            );

            suggestions.append(option);
        }
    }

    suggestions.hidden =
        !suggestions.childElementCount;

    search.setAttribute(
        "aria-expanded",
        String(!suggestions.hidden)
    );
}

function toggleForm(open) {
    if (!form || !add) {
        return;
    }

    form.hidden = !open;
    add.setAttribute(
        "aria-expanded",
        String(open)
    );

    if (open) {
        form.elements.username?.focus();
    } else {
        form.reset();
        add.focus();
    }
}

async function laadMedewerkersaccounts() {
    const result = await apiRequest(
        "/Medewerkersaccounts"
    );

    if (!Array.isArray(result)) {
        throw new Error(
            "De API gaf geen lijst met medewerkersaccounts terug."
        );
    }

    people = result
        .filter(item =>
            Number(
                firstValue(
                    item,
                    "accountId",
                    "AccountId"
                )
            ) > 0
        )
        .map(item =>
            normalizeEmployee(item)
        );
}

async function createEmployee(event) {
    event.preventDefault();

    const fields = form.elements;

    const naam =
        fields.username.value.trim();

    const wachtwoord =
        fields.OTP.value.trim();

    const emailadres =
        fields.email.value.trim();

    const personeelsnummer =
        fields.personeelsnummer.value.trim();

    const rolId =
        Number(fields.roleId.value);

    if (
        !naam ||
        !wachtwoord ||
        !emailadres ||
        !personeelsnummer ||
        !rolId
    ) {
        showMessage(
            "Vul alle verplichte velden in.",
            true
        );
        return;
    }

    const naamdelen = naam.split(/\s+/);
    const voornaam = naamdelen.shift();
    const achternaam =
        naamdelen.join(" ") || voornaam;

    const submit =
        form.querySelector('[type="submit"]');

    submit.disabled = true;

    try {
        const registratie = await apiRequest(
            "/account-registrations",
            {
                method: "POST",
                body: JSON.stringify({
                    Voornaam: voornaam,
                    Achternaam: achternaam,
                    Emailadres: emailadres,
                    Wachtwoord: wachtwoord,
                    Geboortedatum: null,
                    Woonplaats: null,
                    Telefoonnummer: null
                })
            }
        );

        const newAccountId =
            registratie?.accountId ??
            registratie?.AccountId;

        if (!newAccountId) {
            throw new Error(
                "De accountregistratie gaf geen accountId terug."
            );
        }

        await apiRequest(
            "/Medewerkersaccounts",
            {
                method: "POST",
                body: JSON.stringify({
                    accountId: newAccountId,
                    personeelsnummer,
                    profielfoto: ""
                })
            }
        );

        await apiRequest(
            `/Medewerkersaccounts/${newAccountId}/rollen/${rolId}`,
            {
                method: "POST"
            }
        );

        form.reset();
        toggleForm(false);
        await load();

        showMessage(
            `${naam} is toegevoegd.`
        );
    } catch (error) {
        showMessage(
            `Gebruiker opslaan mislukt: ${error.message}`,
            true
        );
    } finally {
        submit.disabled = false;
    }
}

async function load() {
    add.disabled = true;
    showMessage("Medewerkersaccounts laden...");

    try {
        await loadPermissions();
        await laadMedewerkersaccounts();

        render(false);

        add.disabled = false;
        showMessage("");

        if (
            new URLSearchParams(location.search)
                .has("nieuw")
        ) {
            toggleForm(true);
        }
    } catch (error) {
        add.disabled = false;

        showMessage(
            `Medewerkersaccounts laden mislukt: ${error.message}`,
            true
        );

        list.innerHTML =
            `<p class="empty">${escapeHtml(error.message)}</p>`;
    }
}

search?.addEventListener("input", () => {
    selectedId = null;
    render(true);
});

search?.addEventListener("keydown", event => {
    if (event.key === "Escape" ||
        event.key === "Tab") {
        closeSuggestions();
        return;
    }

    if (
        event.key === "Enter" &&
        !suggestions.hidden
    ) {
        event.preventDefault();

        if (matches.length) {
            choose(
                matches[Math.max(0, active)]
            );
        }

        return;
    }

    if (
        !["ArrowDown", "ArrowUp"].includes(event.key) ||
        !search.value.trim()
    ) {
        return;
    }

    event.preventDefault();

    if (suggestions.hidden) {
        render(true);
    }

    if (!matches.length) {
        return;
    }

    active = event.key === "ArrowDown"
        ? (active + 1) % matches.length
        : (active <= 0
            ? matches.length
            : active) - 1;

    const option = suggestions.children[active];

    for (const child of suggestions.children) {
        child.setAttribute(
            "aria-selected",
            String(child === option)
        );
    }

    search.setAttribute(
        "aria-activedescendant",
        option.id
    );

    option.scrollIntoView({
        block: "nearest"
    });
});

document.addEventListener("click", event => {
    if (!event.target.closest("#search-area")) {
        closeSuggestions();
    }
});

document.querySelector("#cancel-user")?.addEventListener(
    "click",
    () => toggleForm(false)
);

add?.addEventListener(
    "click",
    () => toggleForm(form.hidden)
);

form?.addEventListener("submit", createEmployee);

dialog?.addEventListener("close", async () => {
    frame.removeAttribute("src");

    selectedId = null;
    search.value = "";
    matches = [];

    try {
        await laadMedewerkersaccounts();
        render(false);
    } catch (error) {
        showMessage(
            `Medewerkersaccounts laden mislukt: ${error.message}`,
            true
        );
    }
});

load();