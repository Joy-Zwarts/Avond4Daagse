const GOOGLE_MAPS_API_KEY =
    "AIzaSyAMvyVnmeVLrnbToSkyje2rToL5VMhIfAI";

const API_BASE_URL = "http://localhost:8080/api";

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
    return new Date(`${value}T00:00:00`).toLocaleDateString("nl-NL", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function formatTime(value) {
    return value ? value.slice(0, 5) : "-";
}

function mapApiRoute(apiRoute, avond) {
    const route = apiRoute.route;

    return {
        routeId: route.routeId,
        evening: avond.avondnummer,
        date: formatDate(avond.datum),
        time: `${formatTime(apiRoute.starttijd)} - ${formatTime(apiRoute.eindtijd)}`,
        distance: `${String(route.routeLengte).replace(".", ",")} km`,
        start: route.startlocatie,
        end: route.eindlocatie,
        note: route.korteBeschrijving,
        pdf: route.routePdf ?? null,
        stops: (route.tussenstops ?? [])
            .slice()
            .sort((a, b) => a.volgorde - b.volgorde)
            .map(stop => stop.locatie)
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
                    <div class="school-route-map" id="${mapId}" aria-label="Kaart van avond ${route.evening}, ${escapeHtml(route.distance)}"></div>
                </div>
            </div>

            <div class="school-route-actions">
                <button class="route-map-button google-route-button" type="button" data-route-index="${index}">
                    Ga naar Google Maps
                </button>
                ${route.pdf ? `
                    <button class="route-map-button pdf-route-button" type="button" data-route-index="${index}">
                        <i class="fa-solid fa-file-pdf"></i> Open route-pdf
                    </button>
                ` : ""}
            </div>
        </article>
    `;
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
            <button class="eveningArrow" id="previousEvening" type="button" ${selectedEvening === 1 ? "disabled" : ""}>
                <i class="fa-solid fa-chevron-left"></i>
            </button>
            <div class="eveningSelectorContent">
                <span>Routes bekijken</span>
                <strong>Avond ${selectedEvening} van 4</strong>
                <small>${escapeHtml(routes[0]?.route.date ?? "Geen routes beschikbaar")}</small>
            </div>
            <button class="eveningArrow" id="nextEvening" type="button" ${selectedEvening === 4 ? "disabled" : ""}>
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
        if (selectedEvening < 4) {
            selectedEvening++;
            await loadAndRenderRoutes();
        }
    });

    grid.querySelectorAll(".route-more-button").forEach(button => {
        button.addEventListener("click", () => {
            const list = button.closest(".route-preview").querySelector(".route-steps");
            [...list.querySelectorAll("li[hidden]")].slice(0, 2).forEach(step => step.hidden = false);
            if (!list.querySelector("li[hidden]")) button.remove();
        });
    });

    grid.querySelectorAll(".google-route-button").forEach(button => {
        button.addEventListener("click", () => openGoogleMaps(routeData[Number(button.dataset.routeIndex)]));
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

document.addEventListener("DOMContentLoaded", loadAndRenderRoutes);