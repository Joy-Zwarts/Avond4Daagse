const API_BASE_URL = "http://localhost:8080";
const API_URL = `${API_BASE_URL}/api`;
const LOGIN_URL = "inlogpaginaScholen.html";

const classesElement = document.querySelector("#classes");

let classes = [];
let inschrijvingen = [];
let contactpersonen = [];
let schoolaccountProfiel = null;
let standaardContactpersoon = null;

function getSessionValue(name) {
    return sessionStorage.getItem(name)
        ?? localStorage.getItem(name);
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

function getNumberProperty(object, names) {
    if (!object || typeof object !== "object") {
        return null;
    }

    return getNumberValue(
        ...names.map(name => object[name])
    );
}

const schoolId = getNumberValue(getSessionValue("schoolId"));
const schoolaccountId = getNumberValue(
    getSessionValue("schoolaccountId"),
    getSessionValue("schoolAccountId")
);

if (!schoolId || !schoolaccountId) {
    window.location.href = LOGIN_URL;
}

function getAccessToken() {
    return localStorage.getItem("accessToken")
        ?? sessionStorage.getItem("accessToken");
}

function getRefreshToken() {
    return localStorage.getItem("refreshToken")
        ?? sessionStorage.getItem("refreshToken");
}

function getTokenStorage() {
    return localStorage.getItem("refreshToken")
        ? localStorage
        : sessionStorage;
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
    const refreshToken = getRefreshToken();

    if (!refreshToken) {
        return false;
    }

    try {
        const response = await fetch(
            `${API_BASE_URL}/auth/refresh`,
            {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ refreshToken })
            }
        );

        if (!response.ok) {
            return false;
        }

        const result = await response.json();
        const storage = getTokenStorage();

        if (!result.accessToken) {
            return false;
        }

        storage.setItem("accessToken", result.accessToken);

        if (result.refreshToken) {
            storage.setItem("refreshToken", result.refreshToken);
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
            return Object.values(parsed.errors)
                .flat()
                .join(" ");
        }

        return parsed.detail
            ?? parsed.title
            ?? parsed.message
            ?? body;
    } catch {
        return body;
    }
}

async function apiRequest(endpoint, options = {}, retry = true) {
    const token = getAccessToken();

    if (!token) {
        redirectToLogin();
        throw new Error("Je bent niet ingelogd.");
    }

    const requestOptions = {
        ...options,
        headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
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
        const refreshed = await refreshAccessToken();

        if (refreshed) {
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
    },

    put(endpoint, body) {
        return apiRequest(endpoint, {
            method: "PUT",
            body: JSON.stringify(body)
        });
    },

    delete(endpoint) {
        return apiRequest(endpoint, {
            method: "DELETE"
        });
    }
};

function createId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random()
        .toString(16)
        .slice(2)}`;
}

function getAccountId(value) {
    return getNumberValue(
        getProperty(value, [
            "accountId",
            "accountID",
            "id"
        ])
    );
}

function createStandardContactpersoonFromProfile(profile) {
    const account = profile?.account ?? profile?.Account;

    if (!profile || !account) {
        return null;
    }

    // /api/me geeft de naam en contactgegevens op het profiel terug.
    const voornaam = getProperty(profile, [
        "voornaam",
        "Voornaam",
        "firstName"
    ]) ?? getProperty(account, ["voornaam", "firstName"]);

    const achternaam = getProperty(profile, [
        "achternaam",
        "Achternaam",
        "lastName"
    ]) ?? getProperty(account, ["achternaam", "lastName"]);

    const emailadres = getProperty(profile, [
        "email",
        "Email",
        "emailadres"
    ]) ?? getProperty(account, ["email", "emailadres"]);

    const telefoonnummer = getProperty(profile, [
        "telefoonnummer",
        "Telefoonnummer",
        "phoneNumber"
    ]) ?? getProperty(account, ["telefoonnummer", "phoneNumber"]);

    if (!voornaam && !achternaam) {
        return null;
    }

    return {
        accountId: getAccountId(account),
        voornaam: voornaam ?? "",
        achternaam: achternaam ?? "",
        emailadres: emailadres ?? "",
        telefoonnummer: telefoonnummer ?? "",
        isSchoolaccount: true
    };
}

function getContactpersoonId(contactpersoon) {
    return getNumberProperty(contactpersoon, [
        "contactpersoonId",
        "contactpersoonID",
        "id",
        "accountId"
    ]);
}

function getContactpersoonNaam(contactpersoon) {
    if (!contactpersoon) {
        return "";
    }

    const voornaam = getProperty(contactpersoon, [
        "voornaam",
        "Voornaam",
        "firstName"
    ]) ?? "";

    const achternaam = getProperty(contactpersoon, [
        "achternaam",
        "Achternaam",
        "lastName"
    ]) ?? "";

    return `${voornaam} ${achternaam}`.trim();
}

function findContactpersoonByNaam(naam) {
    const gezocht = String(naam ?? "")
        .trim()
        .toLowerCase()
        .replace(/\\s+/g, " ");

    return contactpersonen.find(contactpersoon =>
        getContactpersoonNaam(contactpersoon)
            .toLowerCase()
            .replace(/\\s+/g, " ") === gezocht
    ) ?? null;
}

async function loadContactpersonen() {
    const [result, profile] = await Promise.all([
        apiClient.get("/Contactpersonen"),
        apiClient.get("/me")
    ]);

    contactpersonen = Array.isArray(result) ? result : [];
    schoolaccountProfiel = profile;
    standaardContactpersoon =
        createStandardContactpersoonFromProfile(profile);

    if (standaardContactpersoon) {
        const bestaandSchoolaccount = contactpersonen.find(contactpersoon =>
            getContactpersoonId(contactpersoon) ===
            standaardContactpersoon.accountId
        );

        if (bestaandSchoolaccount) {
            standaardContactpersoon.contactpersoonId =
                getContactpersoonId(bestaandSchoolaccount);
        } else {
            // Er is geen apart Contactpersoon-record voor het schoolaccount.
            // Gebruik daarom het AccountId alleen als fallback.
            standaardContactpersoon.contactpersoonId =
                standaardContactpersoon.accountId;
            contactpersonen.unshift(standaardContactpersoon);
        }
    }
}

function addParentEnrollmentStyles() {
    if (document.getElementById("parent-enrollment-styles")) {
        return;
    }

    const style = document.createElement("style");
    style.id = "parent-enrollment-styles";
    style.textContent = `
        .student-card.parent-enrollment-locked {
            position: relative;
            overflow: hidden;
        }

        .student-card.parent-enrollment-locked
        .parent-enrollment-overlay {
            position: absolute;
            inset: 0;
            z-index: 20;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
            background: rgba(255, 255, 255, 0.76);
            backdrop-filter: blur(3px);
            -webkit-backdrop-filter: blur(3px);
            color: #304d1d;
            text-align: center;
            pointer-events: all;
        }

        .parent-enrollment-overlay strong {
            padding: 14px 22px;
            border-radius: 12px;
            background: rgba(255, 255, 255, 0.94);
            box-shadow: 0 4px 18px rgba(48, 77, 29, 0.18);
            font-size: 1rem;
        }
    `;

    document.head.appendChild(style);
}

function escapeHtml(value = "") {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function prepareClasses() {
    classes.forEach(group => {
        group.leerlingen = Array.isArray(group.leerlingen)
            ? group.leerlingen
            : [];

        group.leerlingen.forEach(student => {
            student.id ??= createId("student");
            student.aangemeld = Boolean(student.aangemeld);
            student.afstand ??= "n.v.t.";
            student.eerdereDeelname ??= "n.v.t.";
            student.opmerkingen ??= "n.v.t.";
            student.inschrijvingId ??= null;
        });
    });
}

function getProperty(object, names) {
    if (!object || typeof object !== "object") {
        return null;
    }

    const wantedNames = names.map(name => name.toLowerCase());

    for (const [key, value] of Object.entries(object)) {
        if (wantedNames.includes(key.toLowerCase()) &&
            value !== null &&
            value !== undefined &&
            value !== "") {
            return value;
        }
    }

    return null;
}

function getNestedProperty(object, paths) {
    for (const path of paths) {
        let value = object;

        for (const name of path) {
            value = getProperty(value, [name]);

            if (value === null || value === undefined) {
                break;
            }
        }

        if (value !== null && value !== undefined && value !== "") {
            return value;
        }
    }

    return null;
}

function getEnrollmentSchoolaccountId(enrollment) {
    return getNumberValue(
        getProperty(enrollment, [
            "schoolaccountId",
            "schoolAccountId",
            "schoolAccountID"
        ]),
        getNestedProperty(enrollment, [
            ["schoolaccount", "accountId"],
            ["schoolAccount", "accountId"],
            ["schoolaccount", "schoolaccountId"],
            ["schoolAccount", "schoolaccountId"]
        ])
    );
}

function getEnrollmentKindId(enrollment) {
    return getNumberValue(
        getProperty(enrollment, [
            "kindId",
            "kindID",
            "kinderenId",
            "kinderenID",
            "deelnemerId"
        ]),
        getNestedProperty(enrollment, [
            ["kind", "kindId"],
            ["kind", "id"],
            ["deelnemer", "kindId"],
            ["deelnemer", "id"]
        ])
    );
}

function normalizeEnrollments(data) {
    if (!Array.isArray(data)) {
        return [];
    }

    return data.flatMap(inschrijving => {
        const kinderen = getProperty(inschrijving, [
            "kinderen",
            "deelnemers",
            "children"
        ]);

        if (!Array.isArray(kinderen) || kinderen.length === 0) {
            return [inschrijving];
        }

        return kinderen
            .map(kind => ({
                ...inschrijving,
                ...kind,
                inschrijvingId: getProperty(inschrijving, [
                    "inschrijvingId",
                    "inschrijvingID",
                    "id"
                ]),
                contactpersoonId: getProperty(inschrijving, [
                    "contactpersoonId",
                    "contactpersoonID"
                ]),
                schoolaccountId: getProperty(inschrijving, [
                    "schoolaccountId",
                    "schoolAccountId",
                    "schoolaccountID"
                ]),
                inschrijvingswijze: getProperty(inschrijving, [
                    "inschrijvingswijze",
                    "inschrijvingsWijze",
                    "wijze"
                ]),
                status: getProperty(inschrijving, [
                    "status",
                    "Status"
                ])
            }))
            .filter(item => getEnrollmentKindId(item) !== null);
    });
}

function getEnrollmentId(enrollment) {
    return getProperty(enrollment, [
        "inschrijvingId",
        "inschrijvingID",
        "id"
    ]);
}

function isParentEnrollment(enrollment) {
    if (!enrollment) {
        return false;
    }

    const wijze = String(
        getProperty(enrollment, [
            "inschrijvingswijze",
            "inschrijvingsWijze",
            "wijze"
        ]) ?? ""
    ).toLowerCase();

    // De API is leidend wanneer de inschrijvingswijze beschikbaar is.
    if (wijze.includes("school")) {
        return false;
    }

    if (
        wijze.includes("ouder") ||
        wijze.includes("contactpersoon") ||
        wijze.includes("parent")
    ) {
        return true;
    }

    const contactpersoonId = getNumberValue(
        getProperty(enrollment, [
            "contactpersoonId",
            "contactpersoonID",
            "parentId",
            "ouderId"
        ])
    );

    const schoolaccountId = getEnrollmentSchoolaccountId(enrollment);

    return contactpersoonId !== null && schoolaccountId === null;
}

function getStudentEnrollment(student) {
    return inschrijvingen.find(enrollment =>
        getEnrollmentKindId(enrollment) === Number(student.kindId)
    ) ?? null;
}

function valueToText(value) {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    if (typeof value === "object") {
        return getProperty(value, [
            "naam",
            "name",
            "waarde",
            "value",
            "omschrijving",
            "label"
        ]) ?? null;
    }

    return String(value);
}

function getEnrollmentValue(enrollment, names) {
    return valueToText(getProperty(enrollment, names));
}

async function loadEnrollments() {
    const result = await apiClient.get("/Inschrijvingen");
    const allEnrollments = Array.isArray(result) ? result : [];

    console.log("Inschrijvingen API:", allEnrollments);

    // Laad alle inschrijvingen. Ook ouderinschrijvingen moeten zichtbaar zijn
    // voor de school, zodat deze leerlingen kunnen worden vergrendeld.
    inschrijvingen = normalizeEnrollments(allEnrollments);

    console.log("Genormaliseerde inschrijvingen:", inschrijvingen);

    classes.forEach(group => {
        group.leerlingen.forEach(student => {
            const matchingEnrollments = inschrijvingen.filter(item =>
                getEnrollmentKindId(item) === Number(student.kindId)
            );

            // Een ouderinschrijving krijgt voorrang wanneer er meerdere
            // inschrijvingen voor hetzelfde kind bestaan.
            const enrollment = matchingEnrollments.find(
                isParentEnrollment
            ) ?? matchingEnrollments[0];

            if (!enrollment) {
                student.aangemeld = false;
                student.afstand = "n.v.t.";
                student.eerdereDeelname = "n.v.t.";
                student.opmerkingen = "n.v.t.";
                student.inschrijvingId = null;
                return;
            }

            student.aangemeld = true;
            student.afstand = getEnrollmentValue(enrollment, [
                "gekozenAfstand",
                "gekozenafstand",
                "afstand",
                "afstandNaam",
                "afstandnaam",
                "gekozenAfstandNaam"
            ]) ?? "n.v.t.";

            student.eerdereDeelname = getEnrollmentValue(enrollment, [
                "deelnameNummer",
                "deelname nummer",
                "eerdereDeelname",
                "eerderedeelname",
                "deelname"
            ]) ?? "n.v.t.";

            student.opmerkingen = getEnrollmentValue(enrollment, [
                "opmerkingen",
                "opmerking",
                "commentaar",
                "comments"
            ]) ?? "n.v.t.";

            student.inschrijvingId = getEnrollmentId(enrollment);
        });
    });
}

async function createEnrollment(
    student,
    distance,
    participation,
    comments
) {
    const gekozenAfstand = Number(
        String(distance).replace(",", ".")
    );

    const deelnameNummer = Number(
        participation
    );

    if (!Number.isFinite(gekozenAfstand)) {
        throw new Error(
            "De gekozen afstand is ongeldig."
        );
    }

    if (!Number.isInteger(deelnameNummer)) {
        throw new Error(
            "De eerdere deelname is ongeldig."
        );
    }

    return apiClient.post("/Inschrijvingen", {
        avond4DaagseId: 1,
        schoolaccountId: Number(schoolaccountId),
        contactpersoonId: null,
        inschrijvingswijze: "Via school",
        kinderen: [
            {
                kindId: Number(student.kindId),
                gekozenAfstand,
                deelnameNummer,
                opmerkingen: comments || null
            }
        ]
    });
}

async function deleteEnrollment(student) {
    if (!student.inschrijvingId) {
        return;
    }

    await apiClient.delete(
        `/Inschrijvingen/${student.inschrijvingId}`
    );
}

function findGroup(card) {
    return classes.find(group =>
        String(group.groepId) === String(card.dataset.class)
    );
}

function findStudent(card, studentCard) {
    const group = findGroup(card);

    const student = group?.leerlingen.find(child =>
        String(child.kindId) ===
        String(studentCard?.dataset.studentId)
    );

    return { group, student };
}

function renderClasses() {
    classesElement.innerHTML = classes
        .map(renderGroup)
        .join("") + renderGroupManagement();

    bindEvents();
}

function renderGroup(group) {
    return `
        <article class="class-card" data-class="${escapeHtml(group.groepId)}">
            <div class="class-header" role="button" tabindex="0" aria-expanded="true">
                <div class="class-title">
                    <span class="class-icon">
                        <i class="fa-solid fa-school"></i>
                    </span>
                    <span>Groep ${escapeHtml(group.groepNaam)}</span>
                </div>

                <div class="class-header-actions">
                    <div class="class-actions">
                        <button class="edit-class-button" type="button"
                                data-action="edit-class"
                                aria-label="Groep bewerken">
                            <i class="fa-solid fa-pen"></i>
                        </button>

                        <button class="delete-class-button" type="button"
                                data-action="delete-class"
                                aria-label="Groep verwijderen">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                    <span class="chevron">⌄</span>
                </div>
            </div>

            <div class="class-body">
                ${group.leerlingen.length
                    ? `<div class="student-grid">
                        ${group.leerlingen.map(renderStudent).join("")}
                       </div>`
                    : `<p class="empty-class">
                        Nog geen leerlingen toegevoegd.
                       </p>`}

                <div class="add-form-container"></div>

                <button class="add-student" type="button">
                    <i class="fa-solid fa-plus"></i>
                    Leerling toevoegen
                </button>
            </div>
        </article>
    `;
}

function renderStudent(student) {
    const enrollment = getStudentEnrollment(student);
    const isLockedByParent = isParentEnrollment(enrollment);

    return `
        <article class="student-card${isLockedByParent ? " parent-enrollment-locked" : ""}"
                 data-student-id="${escapeHtml(student.kindId)}">
            ${isLockedByParent ? `
                <div class="parent-enrollment-overlay" role="status" aria-label="Inschrijving gedaan via ouder">
                    <strong>Inschrijving gedaan via ouder</strong>
                </div>
            ` : ""}
            <div class="student-card-heading">
                <div class="student-identity">
                    <span class="student-avatar">
                        <i class="fa-solid fa-child"></i>
                    </span>
                    <div>
                        <h3>${escapeHtml(
                            `${student.voornaam} ${student.achternaam}`
                        )}</h3>
                        <p>Leerling uit klas ${escapeHtml(
                            student.klasNaam || "Onbekend"
                        )}</p>
                    </div>
                </div>

                <div class="student-card-status-actions">
                    <span class="enrollment-status ${
                        student.aangemeld ? "is-enrolled" : ""
                    }">
                        <i class="fa-solid ${
                            student.aangemeld
                                ? "fa-check"
                                : "fa-clock"
                        }"></i>
                        ${student.aangemeld
                            ? "Aangemeld"
                            : "Nog niet aangemeld"}
                    </span>

                    ${isLockedByParent ? "" : `
                        <button class="action-button ${
                            student.aangemeld ? "enrolled" : ""
                        }" type="button" data-action="enroll">
                            <i class="fa-solid ${
                                student.aangemeld
                                    ? "fa-user-minus"
                                    : "fa-user-plus"
                            }"></i>
                            ${student.aangemeld
                                ? "Uitschrijven"
                                : "Aanmelden"}
                        </button>
                    `}
                </div>
            </div>

            <div class="student-details">
                <div class="student-detail">
                    <span>Contactpersoon</span>
                    <strong>
                        ${escapeHtml(
                            student.contactpersoonNaam ||
                            "Onbekende contactpersoon"
                        )}
                    </strong>
                </div>

                <div class="student-detail">
                    <span>Afstand</span>
                    <strong>
                        ${student.afstand === "n.v.t."
                            ? "n.v.t."
                            : `<span class="distance">
                                ${escapeHtml(student.afstand)}
                               </span>`}
                    </strong>
                </div>

                <div class="student-detail">
                    <span>Eerdere deelname</span>
                    <strong>${escapeHtml(
                        student.eerdereDeelname
                    )}</strong>
                </div>

                <div class="student-detail student-detail-wide">
                    <span>Opmerkingen</span>
                    <strong>${escapeHtml(
                        student.opmerkingen
                    )}</strong>
                </div>
            </div>

            ${isLockedByParent ? "" : `
                <div class="row-actions">
                    <button class="edit-button" type="button" data-action="edit">
                        <i class="fa-solid fa-pen"></i>
                        Bewerken
                    </button>
                    <button class="delete-button" type="button" data-action="delete">
                        <i class="fa-solid fa-trash"></i>
                        Verwijderen
                    </button>
                </div>
            `}
        </article>
    `;
}

function renderEnrollmentForm() {
    const distances = [
        { value: "2.5", label: "2,5 km" },
        { value: "5", label: "5 km" }
    ]
        .map(distance => `
            <option value="${distance.value}">
                ${distance.label}
            </option>
        `)
        .join("");

    const participations = Array.from(
        { length: 10 },
        (_, index) => `
            <option value="${index + 1}">
                ${index + 1}e keer
            </option>
        `
    ).join("");

    return `
        <div class="enrollment-panel">
            <div class="enrollment-form">
                <label>
                    Gekozen afstand
                    <select name="enrollment-distance" required>
                        <option value="">Kies afstand</option>
                        ${distances}
                    </select>
                </label>

                <label>
                    Eerdere deelname
                    <select name="enrollment-participation" required>
                        <option value="">Kies deelname</option>
                        ${participations}
                    </select>
                </label>

                <label class="enrollment-comments">
                    Opmerkingen
                    <input name="enrollment-comments" type="text"
                           placeholder="Optionele opmerking">
                </label>

                <div class="enrollment-actions">
                    <button class="save-button" type="button"
                            data-action="save-enrollment">
                        Opslaan
                    </button>
                    <button class="cancel-button" type="button"
                            data-action="cancel-enrollment">
                        Annuleren
                    </button>
                </div>
            </div>
        </div>
    `;
}

function renderEditForm(student) {
    return `
        <div class="edit-card-form">
            <div class="edit-card-grid">
                <label>
                    Voornaam
                    <input name="edit-voornaam"
                           value="${escapeHtml(student.voornaam)}" required>
                </label>

                <label>
                    Achternaam
                    <input name="edit-achternaam"
                           value="${escapeHtml(student.achternaam)}" required>
                </label>

                <label>
                    Contactpersoon-ID
                    <input name="edit-contactpersoon-id" type="number"
                           value="${escapeHtml(student.contactpersoonId)}" required>
                </label>
            </div>

            <div class="row-actions">
                <button class="save-button" type="button" data-action="save-edit">
                    Opslaan
                </button>
                <button class="cancel-button" type="button" data-action="cancel-edit">
                    Annuleren
                </button>
            </div>
        </div>
    `;
}

function renderAddStudentForm() {
    const standaardNaam = standaardContactpersoon
        ? getContactpersoonNaam(standaardContactpersoon)
        : "";

    const contactpersoonOpties = contactpersonen
        .map(contactpersoon => `
            <option value="${escapeHtml(
                getContactpersoonNaam(contactpersoon)
            )}"></option>
        `)
        .join("");

    return `
        <div class="add-student-form">
            <label>
                Voornaam kind
                <input name="new-voornaam" placeholder="Bijv. Tess" required>
            </label>

            <label>
                Achternaam kind
                <input name="new-achternaam" placeholder="Bijv. Jansen" required>
            </label>

            <label>
                Contactpersoon
                <input
                    name="new-contactpersoon-naam"
                    list="contactpersonen-list"
                    value="${escapeHtml(standaardNaam)}"
                    placeholder="Naam contactpersoon"
                    required>
                <datalist id="contactpersonen-list">
                    ${contactpersoonOpties}
                </datalist>
                <small>
                    Standaard is het schoolaccount geselecteerd. Kies een andere bestaande contactpersoon als dat nodig is.
                </small>
            </label>

            <label>
                Klas
                <input name="new-klas" placeholder="Bijv. 1a" required>
            </label>

            <div class="row-actions">
                <button class="save-button" type="button" data-action="save-student">
                    Opslaan
                </button>
                <button class="cancel-button" type="button" data-action="cancel-student">
                    Annuleren
                </button>
            </div>
        </div>
    `;
}

function renderGroupManagement() {
    return `
        <section class="group-management">
            <button class="add-class-button" type="button"
                    data-action="show-add-class">
                <i class="fa-solid fa-plus"></i>
                Groep toevoegen
            </button>
            <div class="add-class-container"></div>
        </section>
    `;
}

function renderAddClassForm() {
    return `
        <form class="add-class-form">
            <label>
                Naam van de groep
                <input name="class-number" placeholder="Bijv. 2a" required>
            </label>
            <button class="save-button" type="submit">Opslaan</button>
            <button class="cancel-button" type="button"
                    data-action="cancel-class">
                Annuleren
            </button>
        </form>
    `;
}

function renderEditClassForm(group) {
    return `
        <form class="edit-class-form">
            <label>
                Naam van de groep
                <input name="class-number"
                       value="${escapeHtml(group.groepNaam)}" required>
            </label>

            <button class="save-button" type="submit">Opslaan</button>

            <button class="cancel-button" type="button"
                    data-action="cancel-class-edit">
                Annuleren
            </button>
        </form>
    `;
}

function uniqueGroupName(name, currentGroup = null) {
    return name && !classes.some(group =>
        group !== currentGroup &&
        String(group.groepNaam).toLowerCase() === name.toLowerCase()
    );
}

function bindEvents() {
    document.querySelectorAll(".class-header").forEach(header => {
        header.addEventListener("click", () => {
            const card = header.closest(".class-card");
            const collapsed = card.classList.toggle("collapsed");
            header.setAttribute(
                "aria-expanded",
                String(!collapsed)
            );
        });

        header.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                header.click();
            }
        });
    });

    document.querySelectorAll(".class-header button")
        .forEach(button => {
            button.addEventListener("click", event => {
                event.stopPropagation();
            });
        });

    document.querySelectorAll('[data-action="enroll"]')
        .forEach(button => {
            button.addEventListener("click", async () => {
                const card = button.closest(".class-card");
                const studentCard = button.closest(".student-card");
                const { student } = findStudent(card, studentCard);

                if (!student) {
                    return;
                }

                if (student.aangemeld) {
                    if (!confirm("Deze leerling uitschrijven?")) {
                        return;
                    }

                    button.disabled = true;

                    try {
                        await deleteEnrollment(student);
                        await loadEnrollments();
                        renderClasses();
                    } catch (error) {
                        alert(
                            `De leerling kon niet worden uitgeschreven: ${error.message}`
                        );
                        button.disabled = false;
                    }

                    return;
                }

                if (!studentCard.querySelector(".enrollment-panel")) {
                    studentCard.insertAdjacentHTML(
                        "beforeend",
                        renderEnrollmentForm()
                    );

                    bindEnrollment(
                        studentCard.querySelector(".enrollment-panel")
                    );
                }
            });
        });

    document.querySelectorAll('[data-action="edit"]')
        .forEach(button => {
            button.addEventListener("click", () => {
                const card = button.closest(".class-card");
                const studentCard = button.closest(".student-card");
                const { student } = findStudent(card, studentCard);

                if (!student) {
                    return;
                }

                studentCard.innerHTML = renderEditForm(student);
                bindEdit(studentCard);
                studentCard.querySelector("input").focus();
            });
        });

    document.querySelectorAll('[data-action="delete"]')
        .forEach(button => {
            button.addEventListener("click", async () => {
                const card = button.closest(".class-card");
                const studentCard = button.closest(".student-card");
                const { student } = findStudent(card, studentCard);

                if (!student || !confirm(
                    `Weet je zeker dat je ${student.voornaam} ${student.achternaam} wilt verwijderen?`
                )) {
                    return;
                }

                try {
                    await apiClient.delete(`/Kinderen/${student.kindId}`);
                    await loadClasses();
                } catch (error) {
                    alert(`Het kind kon niet worden verwijderd: ${error.message}`);
                }
            });
        });

    document.querySelectorAll('[data-action="delete-class"]')
        .forEach(button => {
            button.addEventListener("click", async () => {
                const card = button.closest(".class-card");
                const group = findGroup(card);

                if (!group || !confirm(
                    `Weet je zeker dat je groep ${group.groepNaam} wilt verwijderen?`
                )) {
                    return;
                }

                try {
                    await apiClient.delete(`/Groepen/${group.groepId}`);
                    await loadClasses();
                } catch (error) {
                    alert(
                        `De groep kon niet worden verwijderd. Controleer of de groep nog klassen of kinderen bevat.\n\n${error.message}`
                    );
                }
            });
        });

    document.querySelectorAll('[data-action="edit-class"]')
        .forEach(button => {
            button.addEventListener("click", () => {
                const card = button.closest(".class-card");
                const group = findGroup(card);

                if (!group) {
                    return;
                }

                const actions = card.querySelector(".class-actions");
                actions.innerHTML = renderEditClassForm(group);
                bindEditClass(actions, group);
                actions.querySelector("input").focus();
            });
        });

    document.querySelectorAll(".add-student")
        .forEach(button => {
            button.addEventListener("click", () => {
                const card = button.closest(".class-card");
                const container = card.querySelector(".add-form-container");

                if (container.innerHTML) {
                    container.innerHTML = "";
                    return;
                }

                container.innerHTML = renderAddStudentForm();
                bindAddStudent(container, findGroup(card));
                container.querySelector("input").focus();
            });
        });

    document.querySelectorAll('[data-action="show-add-class"]')
        .forEach(button => {
            button.addEventListener("click", () => {
                const container = document.querySelector(
                    ".add-class-container"
                );

                if (container.innerHTML) {
                    container.innerHTML = "";
                    return;
                }

                container.innerHTML = renderAddClassForm();
                bindAddClass(container);
                container.querySelector("input").focus();
            });
        });
}

function bindEnrollment(panel) {
    panel.querySelector('[data-action="save-enrollment"]')
        .addEventListener("click", async () => {
            const card = panel.closest(".class-card");
            const studentCard = panel.closest(".student-card");
            const { student } = findStudent(card, studentCard);

            const distance = panel.querySelector(
                '[name="enrollment-distance"]'
            ).value;

            const participation = panel.querySelector(
                '[name="enrollment-participation"]'
            ).value;

            const comments = panel.querySelector(
                '[name="enrollment-comments"]'
            ).value.trim();

            if (!student || !distance || !participation) {
                alert("Kies een afstand en eerdere deelname.");
                return;
            }

            const saveButton = panel.querySelector(
                '[data-action="save-enrollment"]'
            );

            saveButton.disabled = true;

            try {
                await createEnrollment(
                    student,
                    distance,
                    participation,
                    comments
                );

                await loadEnrollments();
                renderClasses();
            } catch (error) {
                alert(
                    `De inschrijving kon niet worden opgeslagen: ${error.message}`
                );
                saveButton.disabled = false;
            }
        });

    panel.querySelector('[data-action="cancel-enrollment"]')
        .addEventListener("click", () => panel.remove());
}

function bindEdit(studentCard) {
    studentCard.querySelector('[data-action="save-edit"]')
        .addEventListener("click", async () => {
            const { student } = findStudent(
                studentCard.closest(".class-card"),
                studentCard
            );

            const voornaam = studentCard.querySelector(
                '[name="edit-voornaam"]'
            ).value.trim();

            const achternaam = studentCard.querySelector(
                '[name="edit-achternaam"]'
            ).value.trim();

            const contactpersoonId = Number(
                studentCard.querySelector(
                    '[name="edit-contactpersoon-id"]'
                ).value
            );

            if (!student || !voornaam || !achternaam || !contactpersoonId) {
                alert("Vul alle velden in.");
                return;
            }

            try {
                const updatedChild = await apiClient.put(
                    `/Kinderen/${student.kindId}`,
                    {
                        contactpersoonId,
                        klasId: student.klasId,
                        voornaam,
                        achternaam
                    }
                );

                Object.assign(student, updatedChild);
                renderClasses();
            } catch (error) {
                alert(`Het kind kon niet worden aangepast: ${error.message}`);
            }
        });

    studentCard.querySelector('[data-action="cancel-edit"]')
        .addEventListener("click", renderClasses);
}

function bindAddStudent(container, group) {
    container.querySelector('[data-action="save-student"]')
        .addEventListener("click", async () => {
            const voornaam = container.querySelector(
                '[name="new-voornaam"]'
            ).value.trim();

            const achternaam = container.querySelector(
                '[name="new-achternaam"]'
            ).value.trim();

            const contactpersoonNaam = container.querySelector(
                '[name="new-contactpersoon-naam"]'
            ).value.trim();

            const gekozenContactpersoon =
                findContactpersoonByNaam(contactpersoonNaam);

            const klasNaam = container.querySelector(
                '[name="new-klas"]'
            ).value.trim();

            if (!group || !voornaam || !achternaam ||
                !contactpersoonNaam || !klasNaam) {
                alert("Vul alle velden in.");
                return;
            }

            if (!gekozenContactpersoon) {
                alert(
                    "Kies een bestaande contactpersoon uit de lijst of gebruik de standaardcontactpersoon."
                );
                return;
            }

            const contactpersoonId =
                getContactpersoonId(gekozenContactpersoon);

            if (!contactpersoonId) {
                alert("De contactpersoon heeft geen geldig ID.");
                return;
            }

            try {
                let klas = group.klassen.find(item =>
                    item.klasNaam.toLowerCase() === klasNaam.toLowerCase()
                );

                if (!klas) {
                    klas = await apiClient.post("/Klassen", {
                        groepId: group.groepId,
                        klasNaam
                    });

                    group.klassen.push(klas);
                }

                await apiClient.post("/Kinderen", {
                    contactpersoonId,
                    klasId: klas.klasId,
                    voornaam,
                    achternaam
                });

                await loadClasses();
            } catch (error) {
                alert(`Het kind kon niet worden opgeslagen: ${error.message}`);
            }
        });

    container.querySelector('[data-action="cancel-student"]')
        .addEventListener("click", () => {
            container.innerHTML = "";
        });
}

function bindAddClass(container) {
    const form = container.querySelector("form");

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const name = form.querySelector(
            '[name="class-number"]'
        ).value.trim();

        if (!name || !schoolId) {
            alert(
                "Vul een groepsnaam in en controleer of een school is geselecteerd."
            );
            return;
        }

        if (!uniqueGroupName(name)) {
            alert("Deze groep bestaat al.");
            return;
        }

        try {
            await apiClient.post("/Groepen", {
                schoolId,
                groepNaam: name,
                schooljaar: new Date().getFullYear().toString()
            });

            await loadClasses();
        } catch (error) {
            alert(`De groep kon niet worden opgeslagen: ${error.message}`);
        }
    });

    container.querySelector('[data-action="cancel-class"]')
        .addEventListener("click", () => {
            container.innerHTML = "";
        });
}

function bindEditClass(actions, group) {
    const form = actions.querySelector("form");

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const name = form.querySelector(
            '[name="class-number"]'
        ).value.trim();

        if (!name || !uniqueGroupName(name, group)) {
            alert("Deze groepsnaam is ongeldig of bestaat al.");
            return;
        }

        try {
            await apiClient.put(`/Groepen/${group.groepId}`, {
                schoolId: group.schoolId,
                groepNaam: name,
                schooljaar: group.schooljaar
            });

            await loadClasses();
        } catch (error) {
            alert(`De groep kon niet worden aangepast: ${error.message}`);
        }
    });

    actions.querySelector('[data-action="cancel-class-edit"]')
        .addEventListener("click", renderClasses);
}

async function loadClasses() {
    classesElement.innerHTML = `
        <p class="status-message">Gegevens laden...</p>
    `;

    try {
        await loadContactpersonen();

        const [groups, apiClasses, children] = await Promise.all([
            apiClient.get("/Groepen"),
            apiClient.get("/Klassen"),
            apiClient.get("/Kinderen")
        ]);

        classes = groups
            .filter(group =>
                Number(group.schoolId) === schoolId
            )
            .map(group => {
                const groupClasses = apiClasses.filter(apiClass =>
                    Number(apiClass.groepId) === Number(group.groepId)
                );

                const groupChildren = children.filter(child =>
                    groupClasses.some(apiClass =>
                        Number(apiClass.klasId) === Number(child.klasId)
                    )
                );

                return {
                    groepId: group.groepId,
                    schoolId: group.schoolId,
                    groepNaam: group.groepNaam,
                    schooljaar: group.schooljaar,
                    klassen: groupClasses,
                    leerlingen: groupChildren.map(child => {
                        const childClass = groupClasses.find(apiClass =>
                            Number(apiClass.klasId) === Number(child.klasId)
                        );

                        const contactpersoon =
                            contactpersonen.find(item =>
                                Number(item.contactpersoonId) ===
                                Number(child.contactpersoonId)
                            );

                        return {
                            kindId: child.kindId,
                            contactpersoonId: child.contactpersoonId,

                            contactpersoonNaam: contactpersoon
                                ? `${contactpersoon.voornaam} ${contactpersoon.achternaam}`.trim()
                                : "Onbekende contactpersoon",

                            klasId: child.klasId,
                            klasNaam: childClass?.klasNaam || "Onbekend",
                            voornaam: child.voornaam,
                            achternaam: child.achternaam,
                            aangemeld: false,
                            afstand: "n.v.t.",
                            eerdereDeelname: "n.v.t.",
                            opmerkingen: "n.v.t.",
                            inschrijvingId: null
                        };
                    })
                };
            });

        prepareClasses();
        await loadEnrollments();
        renderClasses();
    } catch (error) {
        console.error(error);

        classesElement.innerHTML = `
            <p class="status-message">
                ${escapeHtml(
                    `De gegevens konden niet worden geladen: ${error.message}`
                )}
            </p>
        `;
    }
}

addParentEnrollmentStyles();
loadClasses();
