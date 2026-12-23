const API_ROOT = String(
    window.AVOND4DAAGSE_API_BASE_URL || "http://localhost:8080"
).replace(/\/$/, "");
const API_URL = `${API_ROOT}/api`;
const LOGIN_URL = "../inlogpaginaMedewerkers.html";

const requestBody = document.querySelector("#request-table-body");
const requestMessage = document.querySelector("#request-message");
const refreshButton = document.querySelector("#refresh-requests");

function getAuthentication() {
    for (const storage of [localStorage, sessionStorage]) {
        const accessToken = storage.getItem("accessToken");
        if (accessToken) {
            return {
                accessToken,
                refreshToken: storage.getItem("refreshToken"),
                storage
            };
        }
    }
    return null;
}

function redirectToLogin() {
    for (const storage of [localStorage, sessionStorage]) {
        storage.removeItem("accessToken");
        storage.removeItem("refreshToken");
    }
    window.location.replace(LOGIN_URL);
}

async function refreshAccessToken() {
    const auth = getAuthentication();
    if (!auth?.refreshToken) return false;

    try {
        const response = await fetch(`${API_ROOT}/auth/refresh`, {
            method: "POST",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ refreshToken: auth.refreshToken })
        });
        if (!response.ok) return false;
        const result = await response.json();
        if (!result.accessToken) return false;
        auth.storage.setItem("accessToken", result.accessToken);
        if (result.refreshToken) {
            auth.storage.setItem("refreshToken", result.refreshToken);
        }
        return true;
    } catch {
        return false;
    }
}

async function apiRequest(path, options = {}, retry = true) {
    const auth = getAuthentication();
    if (!auth) {
        redirectToLogin();
        throw new Error("Je bent niet ingelogd.");
    }

    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: {
            Accept: "application/json",
            Authorization: `Bearer ${auth.accessToken}`,
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...(options.headers ?? {})
        },
        cache: options.cache ?? "no-store"
    });

    if (response.status === 401) {
        if (retry && await refreshAccessToken()) {
            return apiRequest(path, options, false);
        }
        redirectToLogin();
        throw new Error("Je sessie is verlopen.");
    }
    if (response.status === 403) {
        throw new Error(`Geen toegang tot ${path} (403).`);
    }
    if (response.status === 204) return null;

    const text = await response.text();
    let data;
    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        data = text;
    }
    if (!response.ok) {
        const message = typeof data === "string"
            ? data
            : data?.detail ?? data?.title ?? data?.message ?? `API-fout (${response.status}).`;
        throw new Error(message);
    }
    return data;
}

function escapeHtml(value = "") {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
}

function valueOf(object, ...names) {
    if (!object || typeof object !== "object") return null;
    for (const name of names) {
        const key = Object.keys(object).find(k => k.toLowerCase() === name.toLowerCase());
        const value = key === undefined ? null : object[key];
        if (value !== null && value !== undefined && value !== "") return value;
    }
    return null;
}

function asArray(data) {
    if (Array.isArray(data)) return data;
    for (const key of ["data", "items", "result", "schoolaccounts", "schoolAccounts"]) {
        const value = valueOf(data, key);
        if (Array.isArray(value)) return value;
    }
    return [];
}

function formatRequestDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleDateString("nl-NL", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function createCell(value) {
    const cell = document.createElement("td");
    cell.textContent = value || "—";
    return cell;
}

function createRequestActions(aanvraag) {
    const cell = document.createElement("td");
    cell.className = "school-request-actions";
    const id = valueOf(aanvraag, "aanvraagId", "id");

    for (const [label, action, className] of [
        ["Goedkeuren", "goedkeuren", "school-approve-button"],
        ["Afwijzen", "afwijzen", "school-reject-button"]
    ]) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = className;
        button.textContent = label;
        button.addEventListener("click", () => updateSchoolRequest(id, action));
        cell.append(button);
    }
    return cell;
}

function renderSchoolRequests(aanvragen) {
    if (!requestBody) return;
    requestBody.replaceChildren();

    if (!Array.isArray(aanvragen) || !aanvragen.length) {
        const row = document.createElement("tr");
        const cell = createCell("Er zijn geen openstaande schoolaanvragen.");
        cell.colSpan = 6;
        row.append(cell);
        requestBody.append(row);
        return;
    }

    for (const aanvraag of aanvragen) {
        const row = document.createElement("tr");
        row.append(
            createCell([valueOf(aanvraag, "voornaam"), valueOf(aanvraag, "achternaam")]
                .filter(Boolean).join(" ")),
            createCell(valueOf(aanvraag, "emailadres", "email")),
            createCell(valueOf(aanvraag, "telefoonnummer", "telefoon")),
            createCell(valueOf(aanvraag, "schoolnaam", "naamSchool")),
            createCell(formatRequestDate(valueOf(aanvraag, "aanvraagDatum", "datum"))),
            createRequestActions(aanvraag)
        );
        requestBody.append(row);
    }
}

async function loadSchoolRequests() {
    if (requestMessage) requestMessage.textContent = "Aanvragen laden...";
    try {
        const data = await apiRequest("/SchoolaccountAanvragen/openstaand");
        renderSchoolRequests(asArray(data));
        if (requestMessage) requestMessage.textContent = "";
    } catch (error) {
        console.error("Schoolaanvragen laden mislukt:", error);
        if (requestMessage) requestMessage.textContent = error.message;
        requestBody?.replaceChildren();
    }
}

async function updateSchoolRequest(id, actie) {
    if (!window.confirm(`Wil je deze aanvraag ${actie}?`)) return;
    try {
        await apiRequest(`/SchoolaccountAanvragen/${id}/${actie}`, { method: "POST" });
        await loadSchoolRequests();
    } catch (error) {
        if (requestMessage) requestMessage.textContent = error.message;
    }
}

function formatDistance(value) {
    if (value === null || value === undefined || value === "") return "—";
    const number = Number(String(value).replace(",", "."));
    return Number.isFinite(number)
        ? `${String(number).replace(".", ",")} km`
        : String(value);
}

function isSchoolRegistration(registration) {
    const way = String(valueOf(registration, "inschrijvingswijze") ?? "").toLowerCase();
    return way.includes("school") || valueOf(registration, "schoolaccountId") != null;
}

function flattenSchoolEnrollments(registrations) {
    const result = [];
    for (const registration of asArray(registrations).filter(isSchoolRegistration)) {
        const children = valueOf(registration, "kinderen", "deelnemers");
        if (!Array.isArray(children)) continue;
        for (const child of children) {
            const kindId = Number(valueOf(child, "kindId", "kinderenId", "deelnemerId"));
            if (!Number.isInteger(kindId) || kindId <= 0) continue;
            result.push({
                kindId,
                gekozenAfstand: valueOf(child, "gekozenAfstand"),
                deelnameNummer: valueOf(child, "deelnameNummer"),
                opmerkingen: valueOf(child, "opmerkingen")
            });
        }
    }
    return result;
}

function getSchoolaccountSchoolId(schoolaccount) {
    return Number(
        valueOf(schoolaccount, "schoolId") ??
        valueOf(valueOf(schoolaccount, "school"), "schoolId")
    );
}

function getSchoolaccountDetails(schoolaccount, account) {
    const person = account ?? valueOf(schoolaccount, "account", "user") ?? schoolaccount;
    const fullName = [valueOf(person, "voornaam"), valueOf(person, "achternaam")]
        .filter(Boolean).join(" ") || valueOf(person, "naam", "contactpersoonNaam") || "—";

    return {
        contactpersoon: String(fullName),
        email: String(valueOf(person, "emailadres", "email") ?? "—"),
        telefoon: String(valueOf(person, "telefoonnummer", "phoneNumber") ?? "—")
    };
}

async function loadSchoolaccountDetails(schoolaccounts) {
    const detailsBySchool = new Map();

    await Promise.all(schoolaccounts.map(async schoolaccount => {
        const schoolId = getSchoolaccountSchoolId(schoolaccount);
        const accountId = Number(valueOf(schoolaccount, "accountId"));
        if (!Number.isInteger(schoolId) || schoolId <= 0) return;

        let account = null;
        if (Number.isInteger(accountId) && accountId > 0) {
            try {
                account = await apiRequest(`/Accounts/${encodeURIComponent(accountId)}`);
            } catch (error) {
                // Laat het schooloverzicht intact wanneer /Accounts/{id} geen toegang geeft.
                console.warn(`Accountgegevens van school ${schoolId} konden niet worden geladen:`, error);
            }
        }
        detailsBySchool.set(schoolId, getSchoolaccountDetails(schoolaccount, account));
    }));

    return detailsBySchool;
}

function createSchoolCard(school) {
    const rows = school.leerlingen.map(student => `
        <tr>
            <td>${escapeHtml(student.naam)}</td>
            <td>${escapeHtml(student.school)}</td>
            <td>${escapeHtml(student.klas)}</td>
            <td>${escapeHtml(student.groep)}</td>
            <td><span class="badge">${escapeHtml(student.afstand)}</span></td>
            <td>${escapeHtml(student.deelname)}</td>
            <td>${escapeHtml(student.opmerkingen)}</td>
        </tr>
    `).join("");

    return `
        <article class="school-card">
            <div class="school-heading">
                <span class="school-icon">♧</span>
                <h2>${escapeHtml(school.naam)}</h2>
            </div>
            <div class="details">
                <div>Naam aangewezen contactpersoon: <strong>${escapeHtml(school.contactpersoon)}</strong></div>
                <div>Email: <strong>${escapeHtml(school.email)}</strong></div>
                <div>Telefoonnummer: <strong>${escapeHtml(school.telefoon)}</strong></div>
            </div>
            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Naam kind</th><th>School</th><th>Klas</th><th>Groep</th>
                            <th>Gekozen afstand</th><th>Deelname</th><th>Opmerkingen</th>
                        </tr>
                    </thead>
                    <tbody>${rows || '<tr><td colspan="7">Geen kinderen gevonden.</td></tr>'}</tbody>
                </table>
            </div>
        </article>
    `;
}

async function loadSchools() {
    const container = document.querySelector("#schools");
    if (!container) return;

    try {
        const [schoolsResponse, groupsResponse, classesResponse, childrenResponse,
            registrationsResponse, schoolaccountsResponse] = await Promise.all([
            apiRequest("/Scholen"),
            apiRequest("/Groepen"),
            apiRequest("/Klassen"),
            apiRequest("/Kinderen"),
            apiRequest("/Inschrijvingen"),
            apiRequest("/Schoolaccounts")
        ]);

        const schools = asArray(schoolsResponse);
        const groups = asArray(groupsResponse);
        const classes = asArray(classesResponse);
        const children = asArray(childrenResponse);
        const schoolaccounts = asArray(schoolaccountsResponse);
        const accountDetailsBySchool = await loadSchoolaccountDetails(schoolaccounts);
        const enrollmentByChild = new Map(
            flattenSchoolEnrollments(registrationsResponse)
                .map(enrollment => [enrollment.kindId, enrollment])
        );

        const schoolsWithChildren = schools.map(school => {
            const schoolId = Number(valueOf(school, "schoolId"));
            const schoolGroups = groups.filter(group =>
                Number(valueOf(group, "schoolId")) === schoolId
            );
            const groupIds = new Set(schoolGroups.map(group => Number(valueOf(group, "groepId"))));
            const schoolClasses = classes.filter(klas =>
                groupIds.has(Number(valueOf(klas, "groepId")))
            );
            const classIds = new Set(schoolClasses.map(klas => Number(valueOf(klas, "klasId"))));
            const details = accountDetailsBySchool.get(schoolId) ??
                { contactpersoon: "—", email: "—", telefoon: "—" };

            const leerlingen = children
                .filter(child => classIds.has(Number(valueOf(child, "klasId"))))
                .map(child => {
                    const enrollment = enrollmentByChild.get(Number(valueOf(child, "kindId")));
                    if (!enrollment) return null;
                    const klas = schoolClasses.find(item =>
                        Number(valueOf(item, "klasId")) === Number(valueOf(child, "klasId"))
                    );
                    const groep = schoolGroups.find(item =>
                        Number(valueOf(item, "groepId")) === Number(valueOf(klas, "groepId"))
                    );
                    return {
                        naam: [valueOf(child, "voornaam"), valueOf(child, "achternaam")]
                            .filter(Boolean).join(" "),
                        school: valueOf(school, "naamSchool", "schoolnaam") ?? "—",
                        klas: valueOf(klas, "klasNaam") ?? "—",
                        groep: valueOf(groep, "groepNaam") ?? "—",
                        afstand: formatDistance(enrollment.gekozenAfstand),
                        deelname: enrollment.deelnameNummer ?? "—",
                        opmerkingen: enrollment.opmerkingen ?? "—"
                    };
                })
                .filter(Boolean);

            return {
                naam: valueOf(school, "naamSchool", "schoolnaam") ?? "Onbekende school",
                ...details,
                leerlingen
            };
        }).filter(school => school.leerlingen.length > 0);

        const intro = document.querySelector(".intro");
        if (intro) intro.textContent = "Overzicht van schoolinschrijvingen.";
        container.innerHTML = schoolsWithChildren.length
            ? schoolsWithChildren.map(createSchoolCard).join("")
            : '<div class="error">Geen schoolinschrijvingen gevonden.</div>';
    } catch (error) {
        console.error("Schoolinschrijvingen laden mislukt:", error);
        container.innerHTML = `<div class="error">${escapeHtml(error.message)}</div>`;
    }
}

refreshButton?.addEventListener("click", loadSchoolRequests);
loadSchoolRequests();
loadSchools();
