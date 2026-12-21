const API_BASE_URL = "http://localhost:8080/api";
const REQUESTS_URL = `${API_BASE_URL}/SchoolaccountAanvragen`;

const requestBody = document.querySelector("#request-table-body");
const requestMessage = document.querySelector("#request-message");
const refreshButton = document.querySelector("#refresh-requests");

function getAccessToken() {
    return localStorage.getItem("accessToken")
        ?? sessionStorage.getItem("accessToken");
}

function getRefreshToken() {
    return localStorage.getItem("refreshToken")
        ?? sessionStorage.getItem("refreshToken");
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
    const refreshToken = getRefreshToken();

    if (!refreshToken) {
        return false;
    }

    const storage = localStorage.getItem("refreshToken")
        ? localStorage
        : sessionStorage;

    const response = await fetch(
        "http://localhost:8080/auth/refresh",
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
    storage.setItem("accessToken", result.accessToken);

    if (result.refreshToken) {
        storage.setItem("refreshToken", result.refreshToken);
    }

    return true;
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
            ...(options.body
                ? { "Content-Type": "application/json" }
                : {}),
            ...(options.headers ?? {})
        },
        cache: options.cache ?? "no-store"
    });

    if (response.status === 401 && retry) {
        const refreshed = await refreshAccessToken();

        if (refreshed) {
            return apiRequest(path, options, false);
        }

        redirectToLogin();
        throw new Error("Je sessie is verlopen.");
    }

    if (response.status === 403) {
        throw new Error(
            "Je hebt geen toestemming om deze actie uit te voeren."
        );
    }

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
            errorText || `API-fout (${response.status}).`
        );
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}

function formatRequestDate(value) {
    if (!value) {
        return "—";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleDateString("nl-NL", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
}

function createCell(value) {
    const cell = document.createElement("td");
    cell.textContent = value || "—";
    return cell;
}

function createRequestActions(aanvraag) {
    const cell = document.createElement("td");
    cell.className = "school-request-actions";

    const approve = document.createElement("button");
    approve.type = "button";
    approve.className = "school-approve-button";
    approve.textContent = "Goedkeuren";
    approve.addEventListener("click", () =>
        updateSchoolRequest(aanvraag.aanvraagId, "goedkeuren")
    );

    const reject = document.createElement("button");
    reject.type = "button";
    reject.className = "school-reject-button";
    reject.textContent = "Afwijzen";
    reject.addEventListener("click", () =>
        updateSchoolRequest(aanvraag.aanvraagId, "afwijzen")
    );

    cell.append(approve, reject);
    return cell;
}

function renderSchoolRequests(aanvragen) {
    requestBody.replaceChildren();

    if (aanvragen.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 6;
        cell.textContent =
            "Er zijn geen openstaande schoolaanvragen.";

        row.appendChild(cell);
        requestBody.appendChild(row);
        return;
    }

    aanvragen.forEach(aanvraag => {
        const row = document.createElement("tr");
        const account = aanvraag.schoolaccount;
        const persoon = account?.account;
        const school = account?.school;

        const naam = [
            persoon?.voornaam,
            persoon?.achternaam
        ]
            .filter(Boolean)
            .join(" ");

        row.append(
            createCell(naam),
            createCell(persoon?.emailadres),
            createCell(persoon?.telefoonnummer),
            createCell(school?.naamSchool),
            createCell(formatRequestDate(aanvraag.aanvraagDatum)),
            createRequestActions(aanvraag)
        );

        requestBody.appendChild(row);
    });
}

function escapeHtml(value = "") {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

async function loadSchools() {
    const container = document.querySelector("#schools");

    if (!container) {
        return;
    }

    try {
        const [schools, groups, classes, children] =
            await Promise.all([
                apiRequest("/Scholen"),
                apiRequest("/Groepen"),
                apiRequest("/Klassen"),
                apiRequest("/Kinderen")
            ]);

        const schoolsWithChildren = schools.map(school => {
            const schoolGroups = groups.filter(
                group => Number(group.schoolId) === Number(school.schoolId)
            );

            const schoolGroupIds = schoolGroups.map(
                group => group.groepId
            );

            const schoolClasses = classes.filter(
                klas => schoolGroupIds.includes(klas.groepId)
            );

            const schoolClassIds = schoolClasses.map(
                klas => klas.klasId
            );

            const schoolChildren = children
                .filter(child => schoolClassIds.includes(child.klasId))
                .map(child => {
                    const childClass = schoolClasses.find(
                        klas => klas.klasId === child.klasId
                    );

                    const childGroup = schoolGroups.find(
                        group => group.groepId === childClass?.groepId
                    );

                    return {
                        naam: `${child.voornaam || ""} ${child.achternaam || ""}`.trim(),
                        school: school.naamSchool,
                        klas: childClass?.klasNaam || "—",
                        groep: childGroup?.groepNaam || "—",
                        afstand: "—",
                        deelname: "—",
                        opmerkingen: "—"
                    };
                });

            return {
                naam: school.naamSchool,
                contactpersoon: "—",
                email: "—",
                telefoon: "—",
                leerlingen: schoolChildren
            };
        });

        const intro = document.querySelector(".intro");

        if (intro) {
            intro.textContent =
                "Overzicht van scholen, groepen, klassen en kinderen.";
        }

        container.innerHTML = schoolsWithChildren
            .map(createSchoolCard)
            .join("");
    } catch (error) {
        console.error(error);

        container.innerHTML = `
            <div class="error">
                ${escapeHtml(error.message)}
            </div>
        `;
    }
}

function createSchoolCard(school) {
    const rows = school.leerlingen
        .map(student => `
            <tr>
                <td>${escapeHtml(student.naam)}</td>
                <td>${escapeHtml(student.school)}</td>
                <td>${escapeHtml(student.klas)}</td>
                <td>${escapeHtml(student.groep)}</td>
                <td>
                    <span class="badge">
                        ${escapeHtml(student.afstand)}
                    </span>
                </td>
                <td>${escapeHtml(student.deelname)}</td>
                <td>${escapeHtml(student.opmerkingen)}</td>
            </tr>
        `)
        .join("");

    return `
        <article class="school-card">
            <div class="school-heading">
                <span class="school-icon">♧</span>
                <h2>${escapeHtml(school.naam)}</h2>
            </div>

            <div class="details">
                <div>
                    Naam aangewezen contactpersoon:
                    <strong>${escapeHtml(school.contactpersoon)}</strong>
                </div>

                <div>
                    Email:
                    <strong>${escapeHtml(school.email)}</strong>
                </div>

                <div>
                    Telefoonnummer:
                    <strong>${escapeHtml(school.telefoon)}</strong>
                </div>
            </div>

            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Naam kind</th>
                            <th>School</th>
                            <th>Klas</th>
                            <th>Groep</th>
                            <th>Gekozen afstand</th>
                            <th>Deelname</th>
                            <th>Opmerkingen</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${rows || `
                            <tr>
                                <td colspan="7">
                                    Geen kinderen gevonden.
                                </td>
                            </tr>
                        `}
                    </tbody>
                </table>
            </div>
        </article>
    `;
}

async function loadSchoolRequests() {
    requestMessage.textContent = "Aanmeldingen laden...";

    try {
        const aanvragen = await apiRequest(
            "/SchoolaccountAanvragen/openstaand"
        );

        renderSchoolRequests(aanvragen);
        requestMessage.textContent = "";
    } catch (error) {
        console.error(error);
        requestMessage.textContent = error.message;
        requestBody.replaceChildren();
    }
}

async function updateSchoolRequest(id, actie) {
    const bevestiging = actie === "goedkeuren"
        ? "goedkeuren"
        : "afwijzen";

    if (!confirm(`Wil je deze aanvraag ${bevestiging}?`)) {
        return;
    }

    try {
        await apiRequest(
            `/SchoolaccountAanvragen/${id}/${actie}`,
            { method: "POST" }
        );

        await loadSchoolRequests();
    } catch (error) {
        requestMessage.textContent = error.message;
    }
}

refreshButton?.addEventListener("click", loadSchoolRequests);

loadSchoolRequests();
loadSchools();