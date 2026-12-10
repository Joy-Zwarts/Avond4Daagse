const GOOGLE_MAPS_API_KEY =
    "AIzaSyAMvyVnmeVLrnbToSkyje2rToL5VMhIfAI";

const API_BASE_URL = "http://localhost:8080/api";
const TOTAL_EVENINGS = 4;

let routeData = [];
let selectedEvening = 1;
const mapInstances = new Map();
let googleMapsPromise = null;

function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function formatDate(value) {
    if (!value) return "Onbekende datum";

    return new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString(
        "nl-NL",
        { day: "numeric", month: "long", year: "numeric" }
    );
}

function formatTime(value) {
    return value ? String(value).slice(0, 5) : "-";
}

function websiteAdres(value) {
    if (!value) return "";

    try {
        const url = new URL(value);
        return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
        return "";
    }
}

function logoAdres(value) {
    if (!value) return "";

    if (
        value.startsWith("data:image/") ||
        /^https?:\/\//i.test(value)
    ) {
        return value;
    }

    if (value.startsWith("/")) {
        return new URL(value, `${API_BASE_URL}/`).href;
    }

    return `../Images/${encodeURIComponent(value)}`;
}

function getRouteObject(apiRoute) {
    return apiRoute.route ?? apiRoute;
}

function mapApiRoute(apiRoute, avond) {
    const route = getRouteObject(apiRoute);

    return {
        routeId: route.routeId ?? route.id ?? null,
        evening: avond.avondnummer,
        date: formatDate(avond.datum),
        time: `${formatTime(avond.starttijd ?? apiRoute.starttijd)} - ${formatTime(avond.eindtijd ?? apiRoute.eindtijd)}`,
        distance: `${String(route.routeLengte ?? "").replace(".", ",")} km`,
        start: route.startlocatie ?? "",
        end: route.eindlocatie ?? "",
        note: route.korteBeschrijving ?? "",
        pdf: route.routePdf ?? null,
        stops: (route.tussenstops ?? [])
            .slice()
            .sort((a, b) => (a.volgorde ?? 0) - (b.volgorde ?? 0))
            .map(stop => typeof stop === "string" ? stop : stop.locatie)
            .filter(Boolean),
        directions: (route.routebeschrijving ?? "")
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(Boolean),
        voorzieningen: route.voorzieningen ?? []
    };
}

function createDirections(route) {
    const steps = route.directions.map((direction, index) => `
        <li ${index >= 3 ? "hidden" : ""}>
            ${escapeHtml(direction)}
        </li>
    `).join("");

    return `
        <div class="route-preview">
            <h3>Routebeschrijving</h3>
            <ol class="route-steps">${steps}</ol>
            ${route.directions.length > 3 ? `
                <button class="route-more-button" type="button">
                    Meer routebeschrijving
                </button>
            ` : ""}
            <p class="route-legend">
                <strong>RA</strong> = rechtsaf ·
                <strong>LA</strong> = linksaf ·
                <strong>RD</strong> = rechtdoor ·
                <strong>VR</strong> = verkeersregelaar
            </p>
        </div>
    `;
}

function createRouteCard(route, index) {
    const mapId = `school-route-map-${index}`;

    return `
        <article class="school-route-card">
            <div class="school-route-title">
                <span class="route-title-icon">
                    <i class="fa-solid fa-map-location-dot"></i>
                </span>
                <h2>Avond ${route.evening} · ${escapeHtml(route.distance)}</h2>
            </div>

            <p class="school-route-summary">${escapeHtml(route.note)}</p>

            <div class="school-route-body">
                <div class="school-route-details">
                    <div class="route-detail-box">
                        <strong><i class="fa-regular fa-calendar"></i>Datum &amp; tijd</strong>
                        <small>${escapeHtml(route.date)}<br>${escapeHtml(route.time)}</small>
                    </div>
                    <div class="route-detail-box">
                        <strong><i class="fa-solid fa-circle-info"></i>Afstand</strong>
                        <small>${escapeHtml(route.distance)}</small>
                    </div>
                    <div class="route-detail-box">
                        <strong><i class="fa-solid fa-location-dot"></i>Startlocatie</strong>
                        <small>${escapeHtml(route.start)}</small>
                    </div>
                    <div class="route-detail-box">
                        <strong><i class="fa-solid fa-location-dot"></i>Eindlocatie</strong>
                        <small>${escapeHtml(route.end)}</small>
                    </div>
                </div>

                <div class="route-content">
                    ${createDirections(route)}
                    <div class="school-route-map" id="${mapId}"
                         aria-label="Kaart van avond ${route.evening}, ${escapeHtml(route.distance)}"></div>
                </div>
            </div>

            <div class="school-route-actions">
                <button class="route-map-button google-route-button" type="button" data-route-index="${index}">
                    Ga naar Google Maps
                </button>
                ${route.pdf ? `
                    <button class="route-map-button pdf-route-button" type="button" data-route-index="${index}">
                        <i class="fa-solid fa-file-pdf" aria-hidden="true"></i>
                        Open route-pdf
                    </button>
                ` : ""}
            </div>
        </article>
    `;
}

function createSponsorCard(sponsor) {
    const website = websiteAdres(sponsor.website ?? sponsor.websiteUrl);
    const card = document.createElement("article");
    card.className = "sponsorCard";

    if (website) {
        card.setAttribute("role", "link");
        card.setAttribute("tabindex", "0");
        card.setAttribute("aria-label", `Website van ${sponsor.naam ?? "sponsor"}`);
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

    const logo = logoAdres(sponsor.logo ?? sponsor.logoUrl);
    if (logo) {
        const logoWrapper = document.createElement("span");
        logoWrapper.className = "sponsorLogo";

        const image = document.createElement("img");
        image.src = logo;
        image.alt = "";
        image.loading = "lazy";
        logoWrapper.append(image);
        card.append(logoWrapper);
    }

    const info = document.createElement("div");
    info.className = "sponsor-info";

    const name = document.createElement("h3");
    name.textContent = sponsor.naam ?? "Sponsor";
    info.append(name);

    if (sponsor.beschrijving) {
        const description = document.createElement("p");
        description.textContent = sponsor.beschrijving;
        info.append(description);
    }

    card.append(info);
    return card;
}

async function loadSponsors() {
    const grid = document.querySelector("#sponsoren .sponsorGrid, #sponsorGrid, .sponsorGrid");
    if (!grid) return;

    try {
        const response = await fetch(`${API_BASE_URL}/Sponsoren`);
        if (!response.ok) throw new Error(`Sponsoren API-fout: ${response.status}`);

        const result = await response.json();
        const sponsors = Array.isArray(result)
            ? result
            : result.sponsoren ?? result.data ?? [];

        grid.replaceChildren();

        if (!sponsors.length) {
            grid.textContent = "Er zijn momenteel geen sponsoren.";
            return;
        }

        sponsors.forEach(sponsor => {
            grid.append(createSponsorCard(sponsor));
        });
    } catch (error) {
        console.error("Sponsoren konden niet worden geladen:", error);
        grid.textContent = "De sponsoren konden niet worden geladen.";
    }
}

async function loadRoutesFromApi(avondId) {
    const [routesResponse, avondResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/Avonden/${avondId}/routes`),
        fetch(`${API_BASE_URL}/Avonden/${avondId}`)
    ]);

    if (!routesResponse.ok || !avondResponse.ok) {
        throw new Error("Routes konden niet worden geladen.");
    }

    const [apiRoutes, avond] = await Promise.all([
        routesResponse.json(),
        avondResponse.json()
    ]);

    routeData = apiRoutes.map(route => mapApiRoute(route, avond));
}

function renderVoorzieningen() {
    const grid = document.querySelector("#schoolVoorzieningenGrid");
    if (!grid) return;

    const voorzieningen = new Map();
    routeData.forEach(route => {
        (route.voorzieningen ?? []).forEach(item => {
            voorzieningen.set(item.voorzieningId, item);
        });
    });

    grid.innerHTML = [...voorzieningen.values()].map(item => `
        <article class="infoItem">
            <span class="icon">
                <i class="${escapeHtml(item.icoon)}" aria-hidden="true"></i>
            </span>
            <div>
                <strong>${escapeHtml(item.voorzieningNaam)}</strong>
                <small>${escapeHtml(item.beschrijving)}</small>
            </div>
        </article>
    `).join("");
}

async function renderRoutes() {
    const grid = document.querySelector("#route-grid");
    if (!grid) return;

    const routes = routeData
        .map((route, index) => ({ route, index }))
        .filter(item => item.route.evening === selectedEvening);

    grid.innerHTML = `
        <div class="eveningSelector">
            <button class="eveningArrow" id="previousEvening" type="button"
                    aria-label="Vorige avond" ${selectedEvening === 1 ? "disabled" : ""}>
                <i class="fa-solid fa-chevron-left"></i>
            </button>
            <div class="eveningSelectorContent">
                <span>Routes bekijken</span>
                <strong>Avond ${selectedEvening} van ${TOTAL_EVENINGS}</strong>
                <small>${escapeHtml(routes[0]?.route.date ?? "Geen routes beschikbaar")}</small>
            </div>
            <button class="eveningArrow" id="nextEvening" type="button"
                    aria-label="Volgende avond" ${selectedEvening === TOTAL_EVENINGS ? "disabled" : ""}>
                <i class="fa-solid fa-chevron-right"></i>
            </button>
        </div>
        <div class="eveningGroup">
            ${routes.length
                ? routes.map(item => createRouteCard(item.route, item.index)).join("")
                : "<p>Voor deze avond zijn nog geen routes beschikbaar.</p>"}
        </div>
    `;

    document.querySelector("#previousEvening")?.addEventListener("click", async () => {
        if (selectedEvening > 1) {
            selectedEvening--;
            await loadAndRenderRoutes();
        }
    });

    document.querySelector("#nextEvening")?.addEventListener("click", async () => {
        if (selectedEvening < TOTAL_EVENINGS) {
            selectedEvening++;
            await loadAndRenderRoutes();
        }
    });

    grid.querySelectorAll(".route-more-button").forEach(button => {
        button.addEventListener("click", () => {
            const list = button.closest(".route-preview").querySelector(".route-steps");
            [...list.querySelectorAll("li[hidden]")]
                .slice(0, 2)
                .forEach(step => step.hidden = false);

            if (!list.querySelector("li[hidden]")) button.remove();
        });
    });

    grid.querySelectorAll(".google-route-button").forEach(button => {
        button.addEventListener("click", () => {
            openGoogleMaps(routeData[Number(button.dataset.routeIndex)]);
        });
    });

    grid.querySelectorAll(".pdf-route-button").forEach(button => {
        button.addEventListener("click", () => {
            const route = routeData[Number(button.dataset.routeIndex)];
            window.open(`${API_BASE_URL}/Routes/${route.routeId}/pdf`, "_blank", "noopener,noreferrer");
        });
    });

    await loadMapsForVisibleRoutes(routes);
}

async function loadAndRenderRoutes() {
    const grid = document.querySelector("#route-grid");
    if (grid) grid.innerHTML = "<p>Routes laden...</p>";

    try {
        await loadRoutesFromApi(selectedEvening);
        await renderRoutes();
        renderVoorzieningen();
    } catch (error) {
        console.error(error);
        if (grid) grid.innerHTML = "<p>De routes konden niet worden geladen.</p>";
    }
}

function loadGoogleMaps() {
    if (window.google?.maps?.importLibrary) return Promise.resolve();
    if (googleMapsPromise) return googleMapsPromise;

    googleMapsPromise = new Promise((resolve, reject) => {
        const callbackName = "__initSchoolRoutesGoogleMaps";
        window[callbackName] = () => {
            delete window[callbackName];
            resolve();
        };

        const script = document.createElement("script");
        script.src = "https://maps.googleapis.com/maps/api/js" +
            `?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}&v=weekly&loading=async&callback=${callbackName}`;
        script.async = true;
        script.defer = true;
        script.onerror = () => reject(new Error("Google Maps kon niet worden geladen."));
        document.head.appendChild(script);
    });

    return googleMapsPromise;
}

async function loadMapsForVisibleRoutes(routes) {
    if (!routes.length) return;

    await loadGoogleMaps();
    for (const { route, index } of routes) {
        const map = document.querySelector(`#school-route-map-${index}`);
        if (map) await drawRouteMap(route, map);
    }
}

async function drawRouteMap(route, mapElement) {
    const { Map: GoogleMap, Polyline } = await google.maps.importLibrary("maps");
    const { Route } = await google.maps.importLibrary("routes");
    const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");

    const response = await Route.computeRoutes({
        origin: route.start,
        destination: route.end,
        intermediates: route.stops,
        travelMode: "WALKING",
        fields: ["path", "viewport", "legs"]
    });

    if (!response.routes?.length) return;

    let map = mapInstances.get(mapElement.id);
    if (!map) {
        map = new GoogleMap(mapElement, {
            center: { lat: 52.095, lng: 4.334 },
            zoom: 13,
            mapId: "DEMO_MAP_ID",
            mapTypeId: "roadmap",
            renderingType: "VECTOR"
        });
        mapInstances.set(mapElement.id, map);
    }

    const calculatedRoute = response.routes[0];
    const firstLeg = calculatedRoute.legs[0];
    const lastLeg = calculatedRoute.legs.at(-1);

    map.__routeOverlays?.forEach(overlay => overlay.map = null);
    map.__routeOverlays = [
        new Polyline({
            map,
            path: calculatedRoute.path,
            strokeOpacity: 0,
            icons: [{
                icon: {
                    path: google.maps.SymbolPath.CIRCLE,
                    fillColor: "#587719",
                    fillOpacity: 1,
                    strokeColor: "#587719",
                    strokeOpacity: 1,
                    scale: 2
                },
                offset: "0",
                repeat: "10px"
            }]
        }),
        new AdvancedMarkerElement({ map, position: firstLeg.startLocation, title: "Startpunt" }),
        new AdvancedMarkerElement({ map, position: lastLeg.endLocation, title: "Eindpunt" })
    ];

    if (calculatedRoute.viewport) map.fitBounds(calculatedRoute.viewport);
}

function openGoogleMaps(route) {
    const url = new URL("https://www.google.com/maps/dir/");
    url.search = new URLSearchParams({
        api: "1",
        origin: route.start,
        destination: route.end,
        waypoints: route.stops.join("|"),
        travelmode: "walking"
    }).toString();
    window.open(url.href, "_blank", "noopener,noreferrer");
}

document.addEventListener("DOMContentLoaded", async () => {
    await Promise.all([
        loadAndRenderRoutes(),
        loadSponsors()
    ]);
});
