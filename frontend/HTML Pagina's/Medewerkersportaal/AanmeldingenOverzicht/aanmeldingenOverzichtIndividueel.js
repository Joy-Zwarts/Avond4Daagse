const API_BASE_URL = "http://localhost:8080/api";
const AUTH_BASE_URL = "http://localhost:8080";
const LOGIN_URL = "../inlogpaginaMedewerkers.html";

const container = document.getElementById("individual-signups");
const titleElement = document.getElementById("title");
const subtitleElement = document.querySelector(".intro");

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

function redirectToLogin() {
    clearAuthentication();
    window.location.href = LOGIN_URL;
}

async function refreshAccessToken() {
    const refreshToken = localStorage.getItem("refreshToken")
        ?? sessionStorage.getItem("refreshToken");

    if (!refreshToken) {
        return false;
    }

    const response = await fetch(
        `${AUTH_BASE_URL}/auth/refresh`,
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
    const storage = localStorage.getItem("refreshToken")
        ? localStorage
        : sessionStorage;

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
        cache: "no-store"
    });

    if (response.status === 401 && retry && await refreshAccessToken()) {
        return apiRequest(path, options, false);
    }

    if (response.status === 401) {
        redirectToLogin();
        throw new Error("Je sessie is verlopen.");
    }

    if (response.status === 403) {
        throw new Error(
            "Je hebt geen toestemming om dit overzicht te bekijken."
        );
    }

    if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `API-fout (${response.status}).`);
    }

    return response.json();
}

function escapeHtml(value = "") {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function valueOf(object, ...properties) {
    for (const property of properties) {
        if (object?.[property] !== undefined && object[property] !== null) {
            return object[property];
        }
    }

    return "";
}

function asArray(value) {
    if (Array.isArray(value)) return value;
    return value?.items ?? value?.data ?? value?.value ?? [];
}

function idOf(object, ...properties) {
    return valueOf(object, ...properties);
}

function byId(items, id, ...idProperties) {
    return items.find(item =>
        String(idOf(item, ...idProperties)) === String(id)
    ) ?? null;
}

function formatDistance(value) {
    return Number(value) === 5
        ? "5 kilometer"
        : "2,5 kilometer";
}

function formatDate(value) {
    if (!value) return "Niet beschikbaar";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Niet beschikbaar";
    }

    return new Intl.DateTimeFormat("nl-NL", {
        dateStyle: "short",
        timeStyle: "short"
    }).format(date);
}

function createRows(registration, lookup) {
    const children = registration.kinderen
        ?? registration.Kinderen
        ?? [];

    return children.map(link => {
        const kindId = idOf(link, "kindId", "KindId");
        const child = byId(
            lookup.children,
            kindId,
            "kindId",
            "KindId"
        ) ?? {};

        const klasId = idOf(child, "klasId", "KlasId");
        const klas = byId(
            lookup.classes,
            klasId,
            "klasId",
            "KlasId"
        ) ?? {};

        const groepId = idOf(klas, "groepId", "GroepId");
        const groep = byId(
            lookup.groups,
            groepId,
            "groepId",
            "GroepId"
        ) ?? {};

        const schoolId = idOf(groep, "schoolId", "SchoolId");
        const school = byId(
            lookup.schools,
            schoolId,
            "schoolId",
            "SchoolId"
        ) ?? {};

        const childName = [
            valueOf(child, "voornaam", "Voornaam"),
            valueOf(child, "achternaam", "Achternaam")
        ].filter(Boolean).join(" ");

        const schoolName = valueOf(
            school,
            "naamSchool",
            "NaamSchool",
            "naam",
            "Naam"
        );

        const className = valueOf(
            klas,
            "klasNaam",
            "KlasNaam",
            "naam",
            "Naam"
        );

        const groupName = valueOf(
            groep,
            "groepNaam",
            "GroepNaam",
            "naam",
            "Naam"
        );

        const distance = valueOf(
            link,
            "gekozenAfstand",
            "GekozenAfstand"
        );

        const participation = valueOf(
            link,
            "deelnameNummer",
            "DeelnameNummer"
        );

        const remarks = valueOf(
            link,
            "opmerkingen",
            "Opmerkingen"
        );

        return `
            <tr>
                <td>${escapeHtml(childName || "Niet beschikbaar")}</td>
                <td>${escapeHtml(schoolName || "Individueel")}</td>
                <td>${escapeHtml(className || "Niet van toepassing")}</td>
                <td>${escapeHtml(groupName || "Niet van toepassing")}</td>
                <td>
                    <span class="badge">
                        ${escapeHtml(formatDistance(distance))}
                    </span>
                </td>
                <td>${escapeHtml(participation || "Niet beschikbaar")} keer</td>
                <td>${escapeHtml(remarks || "n.v.t.")}</td>
            </tr>
        `;
    }).join("");
}

function createSignupCard(registration, lookup) {
    const contactpersoonId = valueOf(
        registration,
        "contactpersoonId",
        "ContactpersoonId"
    );

    const contact = byId(
        lookup.contacts,
        contactpersoonId,
        "contactpersoonId",
        "ContactpersoonId"
    ) ?? {};

    const fullName = [
        valueOf(contact, "voornaam", "Voornaam"),
        valueOf(contact, "achternaam", "Achternaam")
    ].filter(Boolean).join(" ");

    const phone = valueOf(
        contact,
        "telefoonnummer",
        "Telefoonnummer"
    );

    const email = valueOf(
        contact,
        "emailadres",
        "Emailadres",
        "email",
        "Email"
    );

    const postcode = valueOf(contact, "postcode", "Postcode");
    const registrationId = valueOf(
        registration,
        "inschrijvingId",
        "InschrijvingId"
    );

    const submittedAt = valueOf(
        registration,
        "aanmelddatum",
        "Aanmelddatum"
    );

    return `
        <article class="signup-card">
            <div class="contact-details">
                <div>Inschrijvingsnummer: <strong>${escapeHtml(registrationId)}</strong></div>
                <div>Naam contactpersoon: <strong>${escapeHtml(fullName || "Niet beschikbaar")}</strong></div>
                <div>Telefoonnummer: <strong>${escapeHtml(phone || "Niet beschikbaar")}</strong></div>
                <div>Email: <strong>${escapeHtml(email || "Niet beschikbaar")}</strong></div>
                <div>Postcode: <strong>${escapeHtml(postcode || "Niet beschikbaar")}</strong></div>
                <div>Ingediend op: <strong>${escapeHtml(formatDate(submittedAt))}</strong></div>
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
                            <th>Eerdere deelname</th>
                            <th>Opmerkingen</th>
                        </tr>
                    </thead>
                    <tbody>${createRows(registration, lookup)}</tbody>
                </table>
            </div>
        </article>
    `;
}

async function loadIndividualSignups() {
    try {
        const [
            registrationsResult,
            contactsResult,
            childrenResult,
            classesResult,
            groupsResult,
            schoolsResult
        ] = await Promise.all([
            apiRequest("/Inschrijvingen"),
            apiRequest("/Contactpersonen"),
            apiRequest("/Kinderen"),
            apiRequest("/Klassen"),
            apiRequest("/Groepen"),
            apiRequest("/Scholen")
        ]);

        const lookup = {
            contacts: asArray(contactsResult),
            children: asArray(childrenResult),
            classes: asArray(classesResult),
            groups: asArray(groupsResult),
            schools: asArray(schoolsResult)
        };

        const paidIndividualRegistrations = asArray(
            registrationsResult
        ).filter(registration => {
            const status = String(
                valueOf(registration, "status", "Status")
            ).trim().toLowerCase();

            const contactpersoonId = valueOf(
                registration,
                "contactpersoonId",
                "ContactpersoonId"
            );

            const schoolaccountId = valueOf(
                registration,
                "schoolaccountId",
                "SchoolaccountId"
            );

            return status === "betaald" &&
                contactpersoonId !== "" &&
                contactpersoonId !== null &&
                contactpersoonId !== undefined &&
                (schoolaccountId === "" ||
                    schoolaccountId === null ||
                    schoolaccountId === undefined);
        });

        titleElement.textContent =
            "Betaalde individuele aanmeldingen";

        subtitleElement.textContent =
            `${paidIndividualRegistrations.length} betaalde individuele inschrijving(en)`;

        if (paidIndividualRegistrations.length === 0) {
            container.innerHTML =
                '<p class="empty">Er zijn nog geen betaalde individuele aanmeldingen.</p>';
            return;
        }

        container.innerHTML = paidIndividualRegistrations
            .map(registration =>
                createSignupCard(registration, lookup))
            .join("");
    } catch (error) {
        console.error(error);

        container.innerHTML = `
            <div class="error">
                De betaalde individuele aanmeldingen konden niet worden geladen.<br>
                ${escapeHtml(error.message)}
            </div>
        `;
    }
}

loadIndividualSignups();
