const API_BASE_URL = "http://localhost:8080/api";
const REQUESTS_URL = `${API_BASE_URL}/SchoolaccountAanvragen`;

const requestBody = document.querySelector("#request-table-body");
const requestMessage = document.querySelector("#request-message");
const refreshButton = document.querySelector("#refresh-requests");  

function formatRequestDate(value) {
    if (!value) return "—";

    return new Date(value).toLocaleDateString("nl-NL", {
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

const schoolsDataUrl = "./aanmeldingenScholen.json";

async function loadSchools() {
    const container = document.querySelector("#schools");

    if (!container) return;

    try {
        const response = await fetch(schoolsDataUrl, {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("De schoolgegevens konden niet worden geladen.");
        }

        const data = await response.json();

        const intro = document.querySelector(".intro");

        if (intro) {
            intro.textContent = data.subtitel || "";
        }

        container.innerHTML = data.scholen
            .map(createSchoolCard)
            .join("");
    } catch (error) {
        container.innerHTML = `
            <div class="error">
                De schoolaanmeldingen konden niet worden geladen.
            </div>
        `;

        console.error(error);
    }
}

function createSchoolCard(school) {
    const rows = school.leerlingen
        .map(student => `
            <tr>
                <td>${student.naam || "—"}</td>
                <td>${school.naam || "—"}</td>
                <td>${student.klas || "—"}</td>
                <td>${student.groep || "—"}</td>
                <td>
                    <span class="badge">
                        ${student.afstand || "—"}
                    </span>
                </td>
                <td>${student.deelname || "—"}</td>
                <td>${student.opmerkingen || "—"}</td>
            </tr>
        `)
        .join("");

    return `
        <article class="school-card">
            <div class="school-heading">
                <span class="school-icon">♧</span>
                <h2>${school.naam}</h2>
            </div>

            <div class="details">
                <div>
                    Naam aangewezen contactpersoon:
                    <strong>${school.contactpersoon || "—"}</strong>
                </div>
                <div>
                    Email:
                    <strong>${school.email || "—"}</strong>
                </div>
                <div>
                    Telefoonnummer:
                    <strong>${school.telefoon || "—"}</strong>
                </div>
            </div>

            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Naam kind</th>
                            <th>School</th>
                            <th>Klas</th>
                            <th>Schooljaar</th>
                            <th>Gekozen afstand</th>
                            <th>Deelname</th>
                            <th>Opmerkingen</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows}
                    </tbody>
                </table>
            </div>
        </article>
    `;
} 

async function loadSchoolRequests() {
    requestMessage.textContent = "Aanmeldingen laden...";

    try {
        const response = await fetch(REQUESTS_URL, {
            headers: {
                Accept: "application/json"
            },
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error(
                `Aanmeldingen konden niet worden geladen (${response.status}).`
            );
        }

        const aanvragen = await response.json();

        const openstaand = aanvragen.filter(aanvraag =>
            String(aanvraag.status).toLowerCase() === "in behandeling"
        );

        renderSchoolRequests(openstaand);
        requestMessage.textContent = "";
    } catch (error) {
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

    const response = await fetch(
        `${REQUESTS_URL}/${id}/${actie}`,
        {
            method: "POST",
            headers: {
                Accept: "application/json"
            }
        }
    );

    if (!response.ok) {
        const message = await response.text();
        requestMessage.textContent =
            message || "De aanvraag kon niet worden verwerkt.";
        return;
    }

    await loadSchoolRequests();
}

refreshButton?.addEventListener("click", loadSchoolRequests);
loadSchoolRequests();

loadSchools();