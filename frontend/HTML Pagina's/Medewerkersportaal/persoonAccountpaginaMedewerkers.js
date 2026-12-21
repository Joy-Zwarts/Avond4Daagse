const API_BASE_URL = "http://localhost:8080";

const profileForm = document.querySelector("#profile-form");
const message = document.querySelector("#message");
const logoutButton = document.querySelector("#logout");
const deleteButton = document.querySelector("#delete-account");
const certificateContainer = document.querySelector("#certificates");
const addCertificateButton = document.querySelector("#add-certificate");
const photoInput = document.querySelector("#photo");
const certificateInput = document.querySelector("#certificate-upload");

let currentAccount = null;
let currentProfile = null;

function getAccessToken() {
    return localStorage.getItem("accessToken")
        ?? sessionStorage.getItem("accessToken");
}

function clearAuthentication() {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("refreshToken");
}

function showMessage(text, isError = false) {
    if (!message) return;

    message.textContent = text;
    message.style.color = isError ? "#9b3030" : "";
}

function redirectToLogin() {
    clearAuthentication();
    window.location.href = "../inlogpaginaMedewerkers.html";
}

async function refreshAccessToken() {
    const refreshToken = localStorage.getItem("refreshToken");

    if (!refreshToken) {
        return false;
    }

    const response = await fetch(
        `${API_BASE_URL}/auth/refresh`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json"
            },
            body: JSON.stringify({ refreshToken })
        }
    );

    if (!response.ok) {
        return false;
    }

    const result = await response.json();
    localStorage.setItem("accessToken", result.accessToken);

    if (result.refreshToken) {
        localStorage.setItem("refreshToken", result.refreshToken);
    }

    return true;
}

let currentPermissions = new Set();

function hasPermission(permission) {
    return currentPermissions.has(permission.toUpperCase());
}

function updateCertificateUploadVisibility() {
    const toegestaan = hasPermission("CERTIFICATEN_AANPASSEN");

    addCertificateButton?.toggleAttribute("hidden", !toegestaan);
    certificateInput?.toggleAttribute("hidden", !toegestaan);

    const uploadLabel = document.querySelector(
        'label[for="certificate-upload"]'
    );

    uploadLabel?.toggleAttribute("hidden", !toegestaan);
}

async function apiRequest(path, options = {}, retry = true) {
    const token = getAccessToken();

    if (!token) {
        redirectToLogin();
        throw new Error("Je bent niet ingelogd.");
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...(options.headers ?? {})
        }
    });

    if (response.status === 401 && retry && await refreshAccessToken()) {
        return apiRequest(path, options, false);
    }

    if (response.status === 401) {
        redirectToLogin();
        throw new Error("Je sessie is verlopen.");
    }

    if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `API-fout (${response.status}).`);
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}

function formatDateForInput(value) {
    return value ? String(value).slice(0, 10) : "";
}

function setField(name, value) {
    const field = profileForm?.elements.namedItem(name);

    if (field) {
        field.value = value ?? "";
    }
}

function fullName(profile) {
    return `${profile.voornaam ?? ""} ${profile.achternaam ?? ""}`.trim();
}

function splitFullName(value) {
    const parts = value.trim().split(/\s+/).filter(Boolean);

    return {
        voornaam: parts.shift() ?? "",
        achternaam: parts.join(" ")
    };
}

function setRoles(roles) {
    const roleField = profileForm?.elements.namedItem("role");

    if (!roleField) return;

    roleField.replaceChildren();

    if (!roles.length) {
        roleField.add(new Option("Geen rol", ""));
        return;
    }

    roles.forEach(role => roleField.add(new Option(role, role)));
    roleField.value = roles[0];
}

let certificateObjectUrls = [];

function clearCertificateObjectUrls() {
    for (const url of certificateObjectUrls) {
        URL.revokeObjectURL(url);
    }

    certificateObjectUrls = [];
}

function certificateViewUrl(value) {
    if (!value) return "";

    if (!value.startsWith("data:")) {
        return value.startsWith("http")
            ? value
            : `${API_BASE_URL}${value.startsWith("/") ? value : `/${value}`}`;
    }

    const match = value.match(/^data:([^;]+);base64,(.+)$/);

    if (!match) {
        return value;
    }

    const [, mimeType, base64] = match;
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index++) {
        bytes[index] = binary.charCodeAt(index);
    }

    const blob = new Blob([bytes], {
        type: mimeType
    });

    const objectUrl = URL.createObjectURL(blob);
    certificateObjectUrls.push(objectUrl);

    return objectUrl;
}

function renderCertificateList(certificates) {
    if (!certificateContainer) return;

    clearCertificateObjectUrls();
    certificateContainer.replaceChildren();

    if (hasPermission("CERTIFICATEN_AANPASSEN")){
        if (!certificates.length) {
            certificateContainer.textContent =
                "Geen certificaten toegevoegd.";
            return;
        }
    }

    for (const certificate of certificates) {
        const row = document.createElement("div");
        row.className = "certificate";

        const title = document.createElement("span");
        title.textContent =
            certificate.titel ?? "Certificaat";

        row.append(title);

        const status = document.createElement("span");
        const statusText =
            certificate.statusGoedkeuring ?? "Nog geen besluit";

        status.textContent = statusText;
        status.className =
            `badge ${getStatusClass(statusText)}`;

        row.append(status);

        if (certificate.bestand) {
            const link = document.createElement("a");
            link.href = certificateViewUrl(certificate.bestand);
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "Bekijken";
            link.className = "certificate-link";

            row.append(link);
        }

        certificateContainer.append(row);
    }
}

function getStatusClass(status) {
    if (status === "Goedgekeurd") return "approved";
    if (status === "Afgekeurd") return "rejected";
    return "pending";
}

function renderProfilePhoto(data) {
    const avatar = document.querySelector(".avatar");
    const photoPath =
        data.account?.medewerkersaccount?.profielfoto;

    if (!avatar || !photoPath) {
        return;
    }

    const photo = document.createElement("img");
    const photoUrl = photoPath.startsWith("http")
        ? photoPath
        : `${API_BASE_URL}${photoPath}`;

    photo.src =
        `${photoUrl}${photoUrl.includes("?") ? "&" : "?"}v=${Date.now()}`;

    photo.alt = `Profielfoto van ${fullName(data)}`;
    photo.className = "avatar avatar-image";
    photo.onerror = () => {
        photo.replaceWith(maakStandaardAvatar());
    };

    avatar.replaceWith(photo);
}

function fillProfile(data, certificates = []) {
    currentProfile = data;
    currentAccount = data.account ?? null;

    currentPermissions = new Set(
        (data.permissions ?? data.Permissions ?? []).map(permission =>
            String(permission).toUpperCase()
        )
    );

    updateCertificateUploadVisibility();

    const name = fullName(data);

    setField("fullname", name);
    setField("email", data.email);
    setField("birthdate", formatDateForInput(data.geboortedatum));
    setField("address", data.woonplaats);
    setField("phone", data.telefoonnummer);
    setRoles(Array.isArray(data.rollen) ? data.rollen : []);

    const title = document.querySelector("[data-user-title]");
    if (title) {
        title.textContent = name || data.email || "Mijn account";
    }

    const medewerker = currentAccount?.medewerkersaccount;
    const photoLabel = document.querySelector(".upload-label");

    if (photoLabel && medewerker?.profielfoto) {
        photoLabel.textContent = "Profielfoto ingesteld";
    }

    renderProfilePhoto(data);
    renderCertificateList(certificates);

    if (profileForm) {
        profileForm.hidden = false;
    }
}

async function loadCertificates(data) {
    const account = data.account;
    const medewerker = account?.medewerkersaccount;

    if (!medewerker || !account?.accountId) {
        renderCertificateList([]);
        return;
    }

    try {
        const certificates = await apiRequest(
            `/api/Certificaten/medewerker/${account.accountId}`
        );

        renderCertificateList(Array.isArray(certificates) ? certificates : []);
    } catch (error) {
        // Het profiel blijft bruikbaar als certificaten niet mogen worden geladen.
        renderCertificateList([]);
        showMessage(error.message, true);
    }
}

async function loadCertificatesForAccount(accountId) {
    const certificates = await apiRequest(
        `/api/Certificaten/medewerker/${accountId}`
    );

    return Array.isArray(certificates) ? certificates : [];
}

async function loadMyAccount() {
    if (!profileForm) return;

    profileForm.hidden = true;

    try {
        const data = await apiRequest("/api/me");
        fillProfile(data);
        await loadCertificates(data);
    } catch (error) {
        if (getAccessToken()) {
            profileForm.hidden = false;
            showMessage(error.message, true);
        }
    }
}

async function updateMyAccount(event) {
    event.preventDefault();

    const fullname = profileForm.elements.namedItem("fullname").value;
    const name = splitFullName(fullname);

    if (!name.voornaam || !name.achternaam) {
        showMessage("Vul je voornaam en achternaam in.", true);
        return;
    }

    const body = {
        voornaam: name.voornaam,
        achternaam: name.achternaam,
        geboortedatum:
            profileForm.elements.namedItem("birthdate").value || null,
        woonplaats:
            profileForm.elements.namedItem("address").value.trim() || null,
        telefoonnummer:
            profileForm.elements.namedItem("phone").value.trim() || null
    };

    profileForm.inert = true;

    try {
        const updated = await apiRequest("/api/me", {
            method: "PUT",
            body: JSON.stringify(body)
        });

        fillProfile(updated);
        await loadCertificates(updated);
        showMessage("Je accountgegevens zijn opgeslagen.");
    } catch (error) {
        showMessage(error.message, true);
    } finally {
        profileForm.inert = false;
    }
}

function logout() {
    clearAuthentication();
    window.location.href = "inlogpaginaMedewerkers.html";
}

profileForm?.addEventListener("submit", updateMyAccount);
logoutButton?.addEventListener("click", logout);

addCertificateButton?.addEventListener("click", () => {
    certificateInput?.click();
});

photoInput?.addEventListener("change", async () => {
    const bestand = photoInput.files?.[0];

    if (!bestand) {
        return;
    }

    const token = getAccessToken();

    if (!token) {
        redirectToLogin();
        return;
    }

    const formData = new FormData();
    formData.append("bestand", bestand);

    try {
        const response = await fetch(
            `${API_BASE_URL}/api/me/profile-photo`,
            {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: formData
            }
        );

        if (response.status === 401) {
            redirectToLogin();
            return;
        }

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(
                errorText || `API-fout (${response.status}).`
            );
        }

        const profiel = await apiRequest("/api/me");
        fillProfile(profiel);
        await loadCertificates(profiel);
        showMessage("Profielfoto succesvol opgeslagen.");
    } catch (error) {
        console.error("Profielfoto upload mislukt:", error);
        showMessage(error.message, true);
    } finally {
        photoInput.value = "";
    }
});

function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(
            reader.error || new Error("Bestand kon niet worden gelezen.")
        );

        reader.readAsDataURL(file);
    });
}

certificateInput?.addEventListener("change", async () => {
    if (!hasPermission("CERTIFICATEN_AANPASSEN")) {
        showMessage(
            "Je hebt geen toestemming om certificaten te uploaden.",
            true
        );
        certificateInput.value = "";   
        return;
    }

    const file = certificateInput.files?.[0];

    if (!file) {
        return;
    }

    const medewerker = currentAccount?.medewerkersaccount;
    const medewerkerAccountId = currentAccount?.accountId;

    if (!medewerker || !medewerkerAccountId) {
        showMessage(
            "Er is geen gekoppeld medewerkersaccount gevonden.",
            true
        );
        certificateInput.value = "";
        return;
    }

    const toegestaneTypes = [
        "application/pdf",
        "image/png",
        "image/jpeg"
    ];

    if (!toegestaneTypes.includes(file.type)) {
        showMessage(
            "Gebruik een PDF-, PNG- of JPG-bestand.",
            true
        );
        certificateInput.value = "";
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        showMessage(
            "Het certificaat mag maximaal 10 MB groot zijn.",
            true
        );
        certificateInput.value = "";
        return;
    }

    try {
        showMessage("Certificaat uploaden...");

        const bestand = await readFileAsDataUrl(file);

        const certificaat = await apiRequest("/api/Certificaten", {
            method: "POST",
            body: JSON.stringify({
                medewerkersaccountId: medewerkerAccountId,
                titel: file.name.replace(/\.[^/.]+$/, ""),
                bestand
            })
        });

        const certificaten =
            await loadCertificatesForAccount(medewerkerAccountId);

        renderCertificateList(certificaten);
        showMessage("Certificaat succesvol toegevoegd.");

        console.log("Certificaat opgeslagen:", certificaat);
    } catch (error) {
        console.error("Certificaat opslaan mislukt:", error);
        showMessage(error.message, true);
    } finally {
        certificateInput.value = "";
    }
});

deleteButton?.addEventListener("click", () => {
    showMessage(
        "Account verwijderen is nog niet gekoppeld aan een API-endpoint.",
        true
    );
});

loadMyAccount();
