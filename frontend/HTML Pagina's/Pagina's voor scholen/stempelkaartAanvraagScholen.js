const API_ROOT = String(
    window.AVOND4DAAGSE_API_BASE_URL || "http://localhost:8080"
).replace(/\/$/, "");

const API_URL = `${API_ROOT}/api`;
const LOGIN_URL = "inlogpaginaScholen.html";

const AVOND4DAAGSE_ID = 1;

const totalEnrolledElement = document.querySelector("#total-enrolled");
const totalClassesElement = document.querySelector("#total-classes");
const breakdownElement = document.querySelector("#class-breakdown");
const stampCountInput = document.querySelector("#stamp-count");
const termsInput = document.querySelector("#terms");
const submitButton = document.querySelector("#submit-request");
const formMessage = document.querySelector("#form-message");

let schoolGroups = [];
let schoolClasses = [];
let schoolChildren = [];
let schoolRegistrations = [];

function getSessionValue(name) {
    return sessionStorage.getItem(name) ?? localStorage.getItem(name);
}

function getNumberValue(...values) {
    for (const value of values) {
        const number = Number(value);

        if (Number.isFinite(number) && number > 0) {
            return number;
        }
    }

    return null;
}

const schoolId = getNumberValue(getSessionValue("schoolId"));
const schoolaccountId = getNumberValue(
    getSessionValue("schoolaccountId"),
    getSessionValue("schoolAccountId")
);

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
    sessionStorage.removeItem("accountId");
    sessionStorage.removeItem("schoolId");
    sessionStorage.removeItem("schoolaccountId");
}

function redirectToLogin() {
    clearAuthentication();
    window.location.href = LOGIN_URL;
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

async function readApiError(response) {
    const body = await response.text();

    if (!body) {
        return `API-fout (${response.status}).`;
    }

    try {
        const parsed = JSON.parse(body);

        if (typeof parsed === "string") {
            return parsed;
        }

        if (Array.isArray(parsed)) {
            return parsed.join(" ");
        }

        if (parsed.errors) {
            return Object.values(parsed.errors).flat().join(" ");
        }

        return parsed.detail ?? parsed.title ?? parsed.message ?? body;
    } catch {
        return body;
    }
}

async function apiRequest(endpoint, options = {}, retry = true) {
    const authentication = getAuthentication();

    if (!authentication?.accessToken) {
        redirectToLogin();
        throw new Error("Je bent niet ingelogd.");
    }

    const requestOptions = {
        ...options,
        headers: {
            Accept: "application/json",
            Authorization: `Bearer ${authentication.accessToken}`,
            ...(options.body
                ? { "Content-Type": "application/json" }
                : {}),
            ...(options.headers ?? {})
        },
        cache: options.cache ?? "no-store"
    };

    const response = await fetch(
        `${API_URL}${endpoint}`,
        requestOptions
    );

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

    if (response.status === 403) {
        throw new Error(
            "Je hebt geen toestemming om deze actie uit te voeren."
        );
    }

    if (!response.ok) {
        throw new Error(await readApiError(response));
    }

    if (response.status === 204) {
        return null;
    }

    const contentType = response.headers.get("content-type") ?? "";

    if (!contentType.includes("application/json")) {
        return null;
    }

    return response.json();
}

const apiClient = {
    get(endpoint) {
        return apiRequest(endpoint);
    },

    post(endpoint, body) {
        return apiRequest(endpoint, {
            method: "POST",
            body: JSON.stringify(body)
        });
    }
};

function escapeHtml(value = "") {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function showMessage(message, isError = false) {
    formMessage.textContent = message;
    formMessage.style.color = isError ? "#a53e3e" : "";
}

function getSchoolRegistrations(registrations) {
    return registrations.filter(registration => {
        const gekoppeldSchoolaccountId = Number(
            registration.schoolaccountId ??
            registration.schoolAccountId
        );

        const inschrijvingswijze = String(
            registration.inschrijvingswijze ??
            registration.inschrijvingsWijze ??
            ""
        ).toLowerCase();

        // Schoolinschrijvingen uit de API hebben momenteel soms
        // schoolaccountId = null, maar wel inschrijvingswijze = "Via school".
        return gekoppeldSchoolaccountId === Number(schoolaccountId) ||
            inschrijvingswijze.includes("school");
    });
}

function getRegisteredChildren() {
    const registeredKindIds = new Set(
        schoolRegistrations.flatMap(registration =>
            Array.isArray(registration.kinderen)
                ? registration.kinderen.map(child => Number(child.kindId))
                : []
        )
    );

    return schoolChildren.filter(child =>
        registeredKindIds.has(Number(child.kindId))
    );
}

function getClassForChild(child) {
    return schoolClasses.find(schoolClass =>
        Number(schoolClass.klasId) === Number(child.klasId)
    );
}

function renderOverview() {
    const enrolledChildren = getRegisteredChildren();

    totalEnrolledElement.textContent =
        `${enrolledChildren.length} leerlingen`;

    totalClassesElement.textContent = String(schoolClasses.length);
    stampCountInput.value = enrolledChildren.length;

    const countsPerClass = new Map();

    enrolledChildren.forEach(child => {
        const schoolClass = getClassForChild(child);
        const classId = schoolClass?.klasId;

        if (!classId) {
            return;
        }

        countsPerClass.set(
            classId,
            (countsPerClass.get(classId) ?? 0) + 1
        );
    });

    breakdownElement.innerHTML = schoolClasses.length
        ? schoolClasses.map(schoolClass => `
            <div class="class-row">
                <span>${escapeHtml(schoolClass.klasNaam)}</span>
                <strong>${countsPerClass.get(schoolClass.klasId) ?? 0}</strong>
            </div>
        `).join("")
        : "<p>Er zijn geen klassen gevonden.</p>";
}

async function loadStampCardOverview() {
    if (!schoolId || !schoolaccountId) {
        showMessage(
            "De school of het schoolaccount ontbreekt. Log opnieuw in.",
            true
        );
        return;
    }

    try {
        const [groups, classes, children, registrations] =
            await Promise.all([
                apiClient.get("/Groepen"),
                apiClient.get("/Klassen"),
                apiClient.get("/Kinderen"),
                apiClient.get("/Inschrijvingen")
            ]);

        schoolGroups = groups.filter(group =>
            Number(group.schoolId) === Number(schoolId)
        );

        const groupIds = new Set(
            schoolGroups.map(group => Number(group.groepId))
        );

        schoolClasses = classes.filter(schoolClass =>
            groupIds.has(Number(schoolClass.groepId))
        );

        const classIds = new Set(
            schoolClasses.map(schoolClass => Number(schoolClass.klasId))
        );

        schoolChildren = children.filter(child =>
            child.klasId !== null &&
            classIds.has(Number(child.klasId))
        );

        schoolRegistrations = getSchoolRegistrations(registrations);

        renderOverview();
    } catch (error) {
        console.error(error);
        breakdownElement.innerHTML =
            "<p>De klassen en aangemelde leerlingen konden niet worden geladen.</p>";
        showMessage(error.message, true);
    }
}

async function submitStampCardRequest() {
    const amount = Number(stampCountInput.value);

    if (!termsInput.checked) {
        showMessage(
            "Ga akkoord met de voorwaarden om verder te gaan.",
            true
        );
        return;
    }

    if (!Number.isInteger(amount) || amount <= 0) {
        showMessage(
            "Het aantal stempelkaarten moet groter zijn dan 0.",
            true
        );
        return;
    }

    if (!schoolaccountId) {
        showMessage(
            "Het schoolaccount ontbreekt. Log opnieuw in.",
            true
        );
        return;
    }

    submitButton.disabled = true;
    showMessage("De stempelkaartaanvraag wordt verzonden...");

    try {
        await apiClient.post("/StempelkaartAanvragen", {
            schoolaccountId: Number(schoolaccountId),
            aantalKaarten: amount,
            avond4DaagseId: AVOND4DAAGSE_ID
        });

        showMessage(`${amount} stempelkaarten zijn aangevraagd.`);
    } catch (error) {
        console.error(error);
        showMessage(
            `De stempelkaartaanvraag kon niet worden opgeslagen: ${error.message}`,
            true
        );
    } finally {
        submitButton.disabled = false;
    }
}

if (!schoolId || !schoolaccountId) {
    redirectToLogin();
} else {
    submitButton?.addEventListener(
        "click",
        submitStampCardRequest
    );

    loadStampCardOverview();
}
