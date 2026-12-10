const API_BASE_URL = "http://localhost:8080/api";

function escapeHtml(value = "") {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

async function getJson(endpoint) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`);

    if (!response.ok) {
        throw new Error(`${endpoint} gaf status ${response.status}`);
    }

    return response.json();
}

function getValue(object, ...names) {
    for (const name of names) {
        if (object?.[name] !== undefined && object[name] !== null) {
            return object[name];
        }
    }

    return "";
}

function getId(object) {
    return getValue(object, "avond4DaagseId", "Avond4DaagseId", "id", "Id");
}

function formatDate(dateValue, fallback = "Nog te bevestigen") {
    if (!dateValue) return fallback;

    const date = new Date(`${String(dateValue).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(date.getTime())) return fallback;

    return date.toLocaleDateString("nl-NL", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
}

function formatTime(timeValue, fallback = "Nog te bevestigen") {
    if (!timeValue) return fallback;
    return String(timeValue).slice(0, 5);
}

function absoluteUrl(value) {
    if (!value) return "";

    try {
        return new URL(value, `${API_BASE_URL}/`).href;
    } catch {
        return value;
    }
}

function sortByDate(items) {
    return [...items].sort((a, b) => {
        const dateA = new Date(getValue(
            a,
            "startdatum",
            "Startdatum",
            "datum",
            "Datum"
        ) || 0).getTime();
        const dateB = new Date(getValue(
            b,
            "startdatum",
            "Startdatum",
            "datum",
            "Datum"
        ) || 0).getTime();
        return dateB - dateA;
    });
}

function getEvenings(event) {
    return getValue(event, "avonden", "Avonden") ?? [];
}

function getRouteObject(apiRoute) {
    return apiRoute?.route ?? apiRoute ?? {};
}

function getRouteLocation(route, ...names) {
    return getValue(route, ...names);
}

function updateEventCards(event, firstEvening, route) {
    const detailCards = document.querySelectorAll(".detailCards .detail");
    if (detailCards.length < 3) return;

    const eventName = getValue(event, "naam", "Naam") || "Avond4Daagse";
    const startDate = getValue(event, "startdatum", "Startdatum");
    const endDate = getValue(event, "einddatum", "Einddatum");

    detailCards[0].innerHTML = `
        <span class="iconTitle">
            <i class="fa-regular fa-calendar"></i>
            <strong>Avond4Daagse</strong>
        </span>
        <small>${escapeHtml(eventName)}</small>
    `;

    detailCards[1].innerHTML = `
        <span class="iconTitle">
            <i class="fa-solid fa-hourglass-start"></i>
            <strong>Start</strong>
        </span>
        <small>Startdatum<br>${escapeHtml(formatDate(startDate))}</small>
    `;

    detailCards[2].innerHTML = `
        <span class="iconTitle">
            <i class="fa-solid fa-hourglass-half"></i>
            <strong>Eind</strong>
        </span>
        <small>Einddatum<br>${escapeHtml(formatDate(endDate))}</small>
    `;

    const infoItems = document.querySelectorAll(".informationGrid .infoItem");
    if (infoItems.length >= 2) {
        const eveningStart = formatTime(getValue(firstEvening, "starttijd", "Starttijd"));
        const eveningEnd = formatTime(getValue(firstEvening, "eindtijd", "Eindtijd"));

        infoItems[1].innerHTML = `
            <span class="icon"><i class="fa-regular fa-clock"></i></span>
            <div>
                <strong>Tijden</strong>
                <small>
                    Starttijd: ${escapeHtml(eveningStart)}<br>
                    Eindtijd: ${escapeHtml(eveningEnd)}
                </small>
            </div>
        `;
    }

    if (infoItems.length >= 3) {
        const start = getRouteLocation(route, "startlocatie", "Startlocatie") || "Nog te bevestigen";
        const end = getRouteLocation(route, "eindlocatie", "Eindlocatie") || "Nog te bevestigen";

        infoItems[2].innerHTML = `
            <span class="icon"><i class="fa-solid fa-location-dot"></i></span>
            <div>
                <strong>Start- en eindlocatie</strong>
                <small>
                    Start: ${escapeHtml(start)}<br>
                    Eind: ${escapeHtml(end)}
                </small>
            </div>
        `;
    }
}

function websiteAdres(value) {
    if (!value) return "";

    try {
        const url = new URL(value, window.location.href);
        return ["https:", "http:"].includes(url.protocol) ? url.href : "";
    } catch {
        return "";
    }
}

function logoAdres(value) {
    if (!value) return "";
    if (value.startsWith("data:image/") || /^https?:\/\//i.test(value)) {
        return value;
    }

    // Een bestandsnaam uit de backend verwijst naar de Images-map.
    if (!value.startsWith("/")) {
        return `../Images/${encodeURIComponent(value)}`;
    }

    // Een relatief API-pad, bijvoorbeeld /uploads/sponsors/logo.png.
    return new URL(value, `${API_BASE_URL}/`).href;
}

function renderSponsors(sponsors) {
    const grid = document.querySelector("#sponsoren .sponsorGrid");
    if (!grid) return;

    if (!sponsors.length) {
        grid.textContent = "Er zijn momenteel geen sponsoren.";
        return;
    }

    const cards = sponsors.map(sponsor => {
        const card = document.createElement("article");
        card.className = "sponsorCard";

        const name = getValue(sponsor, "naam", "Naam", "sponsorNaam", "SponsorNaam") || "Sponsor";
        const description = getValue(
            sponsor,
            "beschrijving",
            "Beschrijving",
            "omschrijving",
            "Omschrijving"
        );
        const website = websiteAdres(getValue(
            sponsor,
            "website",
            "Website",
            "websiteUrl",
            "WebsiteUrl"
        ));
        const logo = logoAdres(getValue(
            sponsor,
            "logo",
            "Logo",
            "logoUrl",
            "LogoUrl"
        ));

        if (logo) {
            const kader = document.createElement("span");
            kader.className = "sponsorLogo";

            const image = document.createElement("img");
            image.src = logo;
            image.alt = `Logo ${name}`;
            image.addEventListener("error", () => kader.remove());

            kader.append(image);
            card.append(kader);
        }

        const info = document.createElement("div");
        info.className = "sponsor-info";

        const title = document.createElement("h3");
        title.textContent = name;
        info.append(title);

        if (description) {
            const text = document.createElement("p");
            text.textContent = description;
            info.append(text);
        }

        card.append(info);

        // De hele kaart verwijst naar de website van de sponsor.
        if (website) {
            card.setAttribute("role", "link");
            card.tabIndex = 0;
            card.addEventListener("click", () => {
                window.location.href = website;
            });
            card.addEventListener("keydown", event => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    window.location.href = website;
                }
            });
        }

        return card;
    });

    grid.replaceChildren(...cards);
}

async function loadLatestEventData() {
    const events = await getJson("/Avond4Daagses");
    const latestEvent = sortByDate(events ?? [])[0];

    if (!latestEvent) {
        throw new Error("Er is geen Avond4Daagse gevonden.");
    }

    const evenings = sortByDate(getEvenings(latestEvent));
    const eveningRoutes = await Promise.all(
        evenings.map(async evening => {
            const eveningId = getValue(evening, "avondId", "AvondId", "id", "Id");
            if (!eveningId) return { evening, routes: [] };

            try {
                return {
                    evening,
                    routes: await getJson(`/Avonden/${eveningId}/routes`)
                };
            } catch (error) {
                console.warn(`Routes voor avond ${eveningId} konden niet worden geladen.`, error);
                return { evening, routes: [] };
            }
        })
    );

    const eveningWithRoutes = eveningRoutes.find(item => item.routes?.length) ?? eveningRoutes[0];
    const firstRoute = eveningWithRoutes?.routes?.[0];
    const route = getRouteObject(firstRoute);

    updateEventCards(
        latestEvent,
        eveningWithRoutes?.evening ?? {},
        route
    );
}

async function loadSponsors() {
    // Verwacht endpoint: GET /api/Sponsoren
    const sponsors = await getJson("/Sponsoren");
    renderSponsors(sponsors ?? []);
}

async function loadHomepage() {
    const results = await Promise.allSettled([
        loadLatestEventData(),
        loadSponsors()
    ]);

    results.forEach(result => {
        if (result.status === "rejected") {
            console.error("Homepagegegevens konden niet worden geladen:", result.reason);
        }
    });
}

document.addEventListener("DOMContentLoaded", loadHomepage);
