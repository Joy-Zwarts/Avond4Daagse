const API_ROOT = String(
    window.AVOND4DAAGSE_API_BASE_URL || "http://localhost:8080"
).replace(/\/$/, "");

const API_BASE_URL = `${API_ROOT}/api`;
const accountId = new URLSearchParams(window.location.search).get("user");

const form = document.querySelector("#profile-form");
const message = document.querySelector("#message");
const avatar = document.querySelector(".profile-avatar");
const title = document.querySelector("[data-user-title]");
const editLink = document.querySelector("[data-user-link].edit-button");
const deleteLink = document.querySelector("[data-user-link].delete-button");
const certificates = document.querySelector("#certificates");

let currentPermissions = new Set();
let certificateObjectUrls = [];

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

    if (response.status === 403) {
        throw new Error("Je hebt geen toestemming voor deze actie.");
    }

    const text = await response.text();
    let data = null;

    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        data = text;
    }

    if (!response.ok) {
        const errorMessage = typeof data === "string"
            ? data
            : data?.detail || data?.title || data?.message || text;

        throw new Error(
            errorMessage || `API-fout (${response.status}).`
        );
    }

    return response.status === 204 ? null : data;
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

function formatDateInput(value) {
    return value ? String(value).slice(0, 10) : "";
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

function setField(name, value) {
    const field = form?.elements?.namedItem(name);

    if (field) {
        field.value = value ?? "";
    }
}

function hasPermission(permission) {
    return currentPermissions.has(
        String(permission).toUpperCase()
    );
}

function certificateValue(certificate, ...keys) {
    return firstValue(certificate, ...keys);
}

function certificateFileUrl(value) {
    if (!value) {
        return "";
    }

    if (/^https?:\/\//i.test(value)) {
        return value;
    }

    if (/^data:/i.test(value)) {
        const match = value.match(/^data:([^;]+);base64,(.+)$/);

        if (!match) {
            return value;
        }

        const [, contentType, base64] = match;
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);

        for (let index = 0; index < binary.length; index++) {
            bytes[index] = binary.charCodeAt(index);
        }

        const objectUrl = URL.createObjectURL(
            new Blob([bytes], { type: contentType })
        );

        certificateObjectUrls.push(objectUrl);
        return objectUrl;
    }

    return `${API_ROOT}${value.startsWith("/") ? value : `/${value}`}`;
}

function certificateStatusClass(status) {
    if (status === "Goedgekeurd") {
        return "approved";
    }

    if (status === "Afgekeurd") {
        return "rejected";
    }

    return "pending";
}

function clearCertificateObjectUrls() {
    for (const objectUrl of certificateObjectUrls) {
        URL.revokeObjectURL(objectUrl);
    }

    certificateObjectUrls = [];
}

function renderCertificates(certificaten) {
    if (!certificates) {
        return;
    }

    clearCertificateObjectUrls();
    certificates.replaceChildren();

    if (!certificaten.length) {
        certificates.textContent = "Geen certificaten toegevoegd.";
        return;
    }

    for (const certificaat of certificaten) {
        const row = document.createElement("div");
        row.className = "certificate";

        const titleElement = document.createElement("strong");
        titleElement.textContent = certificateValue(
            certificaat,
            "titel",
            "Titel"
        ) || "Certificaat";

        const status = certificateValue(
            certificaat,
            "statusGoedkeuring",
            "StatusGoedkeuring"
        ) || "Nog geen besluit";

        const statusElement = document.createElement("span");
        statusElement.className = `badge ${certificateStatusClass(status)}`;
        statusElement.textContent = status;

        row.append(titleElement, statusElement);

        const bestand = certificateValue(
            certificaat,
            "bestand",
            "Bestand"
        );

        if (bestand) {
            const link = document.createElement("a");
            link.href = certificateFileUrl(bestand);
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "Bekijken";
            link.className = "certificate-link";
            row.append(link);
        }

        if (hasPermission("CERTIFICATEN_BEOORDELEN")) {
            const certificateId = certificateValue(
                certificaat,
                "certificaatId",
                "CertificaatId"
            );

            const approveButton = document.createElement("button");
            approveButton.type = "button";
            approveButton.className = "certificate-approve";
            approveButton.textContent = "Goedkeuren";
            approveButton.addEventListener("click", () =>
                beoordelCertificaat(certificateId, "Goedgekeurd")
            );

            const rejectButton = document.createElement("button");
            rejectButton.type = "button";
            rejectButton.className = "certificate-reject";
            rejectButton.textContent = "Afkeuren";
            rejectButton.addEventListener("click", () =>
                beoordelCertificaat(certificateId, "Afgekeurd")
            );

            row.append(approveButton, rejectButton);
        }

        certificates.append(row);
    }
}

async function loadPermissions() {
    const profile = await apiRequest("/me");
    const permissions = profile?.permissions ?? profile?.Permissions ?? [];

    currentPermissions = new Set(
        permissions.map(permission => String(permission).toUpperCase())
    );
}

async function loadCertificates() {
    if (!accountId || !certificates) {
        return;
    }

    try {
        const result = await apiRequest(
            `/Certificaten/medewerker/${encodeURIComponent(accountId)}`
        );

        renderCertificates(Array.isArray(result) ? result : []);
    } catch (error) {
        console.error("Certificaten laden mislukt:", error);
        certificates.textContent = "Certificaten konden niet worden geladen.";
        showMessage(`Certificaten laden mislukt: ${error.message}`, true);
    }
}

async function beoordelCertificaat(certificaatId, status) {
    if (!hasPermission("CERTIFICATEN_BEOORDELEN")) {
        showMessage(
            "Je hebt geen toestemming om certificaten te beoordelen.",
            true
        );
        return;
    }

    if (!certificaatId) {
        showMessage("Het certificaat heeft geen geldig ID.", true);
        return;
    }

    try {
        await apiRequest(
            `/Certificaten/${certificaatId}/beoordelen` +
            `?statusGoedkeuring=${encodeURIComponent(status)}`,
            { method: "POST" }
        );

        await loadCertificates();
        showMessage(
            status === "Goedgekeurd"
                ? "Certificaat goedgekeurd."
                : "Certificaat afgekeurd."
        );
    } catch (error) {
        showMessage(error.message, true);
    }
}

function renderProfile(employee) {
    const account = employee?.account ?? employee?.Account ?? {};
    const roles = Array.isArray(employee?.rollen)
        ? employee.rollen
        : Array.isArray(employee?.Rollen)
            ? employee.Rollen
            : [];

    const voornaam = firstValue(account, "voornaam", "Voornaam");
    const achternaam = firstValue(account, "achternaam", "Achternaam");
    const fullname = [voornaam, achternaam]
        .filter(Boolean)
        .join(" ") || "Onbekende medewerker";

    const employeeAccountId = firstValue(
        employee,
        "accountId",
        "AccountId"
    );

    const photo = firstValue(employee, "profielfoto", "Profielfoto");

    if (title) {
        title.textContent = fullname;
    }

    setField("fullname", fullname);
    setField(
        "email",
        firstValue(account, "emailadres", "Emailadres", "email", "Email")
    );
    setField(
        "birthdate",
        formatDateInput(firstValue(account, "geboortedatum", "Geboortedatum"))
    );
    setField(
        "address",
        firstValue(account, "woonplaats", "Woonplaats", "adres", "Adres")
    );
    setField(
        "phone",
        firstValue(account, "telefoonnummer", "Telefoonnummer")
    );

    const roleField = form?.elements?.namedItem("roleId");

    if (roleField) {
        const roleTitle = roles[0] ?? "";

        const matchingOption = [...roleField.options].find(option =>
            option.textContent.trim().toLowerCase() ===
            String(roleTitle).trim().toLowerCase()
        );

        if (matchingOption) {
            roleField.value = matchingOption.value;
        } else {
            roleField.value = "";
        }
    }

    if (avatar) {
        avatar.replaceChildren();

        if (photo) {
            const image = document.createElement("img");
            image.src = profilePhotoUrl(photo);
            image.alt = `Profielfoto van ${fullname}`;
            image.addEventListener("error", () => {
                avatar.innerHTML =
                    '<i class="fa-solid fa-user" aria-hidden="true"></i>';
            });
            avatar.append(image);
        } else {
            avatar.innerHTML =
                '<i class="fa-solid fa-user" aria-hidden="true"></i>';
        }
    }

    if (editLink) {
        editLink.href =
            `gebruikersbeheerEditPopup.html?user=${encodeURIComponent(employeeAccountId)}`;
    }

    if (deleteLink) {
        deleteLink.href =
            `gebruikersbeheerDeletionPopup.html?user=${encodeURIComponent(employeeAccountId)}`;
    }

    form.hidden = false;
}

function setupIframeMode() {
    const profileFrame = window.frameElement;

    if (profileFrame?.id !== "person-page") {
        return;
    }

    document.querySelector("header")?.setAttribute("hidden", "");
    document.querySelector(".back-button")?.addEventListener("click", event => {
        event.preventDefault();
        profileFrame.closest("dialog")?.close();
    });
}

async function updateEmployeeRole(roleId) {
    const currentRoles = await apiRequest(
        `/Medewerkersaccounts/${encodeURIComponent(accountId)}/rollen`
    );

    if (Array.isArray(currentRoles)) {
        for (const role of currentRoles) {
            const currentRoleId =
                role.rolId ?? role.RolId;

            if (
                currentRoleId &&
                Number(currentRoleId) !== roleId
            ) {
                await apiRequest(
                    `/Medewerkersaccounts/${encodeURIComponent(accountId)}` +
                    `/rollen/${currentRoleId}`,
                    {
                        method: "DELETE"
                    }
                );
            }
        }
    }

    const hasSelectedRole =
        Array.isArray(currentRoles) &&
        currentRoles.some(role =>
            Number(role.rolId ?? role.RolId) === roleId
        );

    if (!hasSelectedRole) {
        await apiRequest(
            `/Medewerkersaccounts/${encodeURIComponent(accountId)}` +
            `/rollen/${roleId}`,
            {
                method: "POST"
            }
        );
    }
}

async function loadProfile() {
    setupIframeMode();

    if (!accountId) {
        showMessage("Geen gebruikers-ID opgegeven.", true);
        return;
    }

    try {
        await loadPermissions();

        const employee = await apiRequest(
            `/Medewerkersaccounts/${encodeURIComponent(accountId)}`
        );

        renderProfile(employee);
        await loadCertificates();
        showMessage("");
    } catch (error) {
        console.error("Medewerkersaccount laden mislukt:", error);
        showMessage(error.message, true);
    }
}

async function saveProfile(event) {
    event.preventDefault();

    if (!accountId) {
        showMessage("Geen gebruikers-ID opgegeven.", true);
        return;
    }

    const fullname =
        form.elements.namedItem("fullname").value.trim();

    const email =
        form.elements.namedItem("email").value.trim();

    const birthdate =
        form.elements.namedItem("birthdate").value || null;

    const address =
        form.elements.namedItem("address").value.trim() || null;

    const phone =
        form.elements.namedItem("phone").value.trim() || null;

    const roleId = Number(
        form.elements.namedItem("roleId")?.value
    );

    const nameParts = fullname
        .split(/\s+/)
        .filter(Boolean);

    const voornaam = nameParts.shift() ?? "";
    const achternaam = nameParts.join(" ");

    if (!voornaam || !achternaam || !email) {
        showMessage(
            "Vul een volledige naam en e-mailadres in.",
            true
        );
        return;
    }

    const submitButton =
        form.querySelector('button[type="submit"]');

    submitButton.disabled = true;

    try {
        await apiRequest(
            `/Medewerkersaccounts/${encodeURIComponent(accountId)}/gegevens`,
            {
                method: "PUT",
                body: JSON.stringify({
                    Voornaam: voornaam,
                    Achternaam: achternaam,
                    Emailadres: email,
                    Geboortedatum: birthdate,
                    Woonplaats: address,
                    Telefoonnummer: phone
                })
            }
        );

        if (Number.isInteger(roleId) && roleId > 0) {
            await updateEmployeeRole(roleId);
        }

        const viewUrl =
            `gebruikersbeheerViewPopup.html?user=${encodeURIComponent(accountId)}`;

        const profileFrame = window.frameElement;

        if (profileFrame?.id === "person-page") {
            profileFrame.src = viewUrl;
        } else {
            window.location.href = viewUrl;
        }
    } catch (error) {
        console.error("Gebruiker opslaan mislukt:", error);
        showMessage(
            `Opslaan mislukt: ${error.message}`,
            true
        );
        submitButton.disabled = false;
    }
}

form?.addEventListener("submit", saveProfile);

loadProfile();
