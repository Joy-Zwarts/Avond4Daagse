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

function formatDate(dateString) {
    if (!dateString) return "Onbekende datum";

    return new Date(`${String(dateString).slice(0, 10)}T00:00:00`).toLocaleDateString(
        "nl-NL",
        { day: "numeric", month: "long", year: "numeric" }
    );
}

function formatTime(timeString) {
    if (!timeString) return "-";
    return String(timeString).slice(0, 5);
}

function createDirections(route) {
    const directions = route.directions
        .map((direction, index) => `
            <li ${index >= 3 ? "hidden" : ""}>
                ${escapeHtml(direction)}
            </li>
        `)
        .join("");

    return `
        <div class="routePreview">
            <h4>Routebeschrijving</h4>
            <ol class="directionsList">${directions}</ol>
            ${route.directions.length > 3 ? `
                <button class="showMoreDirections" type="button">
                    Meer routebeschrijving
                </button>
            ` : ""}
            <p class="routeLegend">
                <strong>RA</strong> = rechtsaf ·
                <strong>LA</strong> = linksaf ·
                <strong>RD</strong> = rechtdoor ·
                <strong>VR</strong> = verkeersregelaar
            </p>
        </div>
    `;
}

function createRouteCard(route, routeIndex) {
    const mapId = `route-map-${routeIndex}`;

    return `
        <div class="routeEntry">
            <article class="routeCard">
                <section class="cardTop">
                    <span class="iconTitle">
                        <i class="fa-solid fa-map-location-dot"></i>
                        <h3>Avond ${route.evening} · ${escapeHtml(route.distance)}</h3>
                    </span>
                    <p>${escapeHtml(route.note)}</p>
                </section>

                <div class="cardMiddle">
                    <div class="informatieBlok">
                        <section>
                            <span class="iconTitle"><i class="fa-regular fa-calendar"></i><h4>Datum &amp; tijd</h4></span>
                            <p>${escapeHtml(route.date)}<br>${escapeHtml(route.time)}</p>
                        </section>
                        <section>
                            <span class="iconTitle"><i class="fa-solid fa-circle-info"></i><h4>Afstand</h4></span>
                            <p>${escapeHtml(route.distance)}</p>
                        </section>
                        <section>
                            <span class="iconTitle"><i class="fa-solid fa-location-dot"></i><h4>Startlocatie</h4></span>
                            <p>${escapeHtml(route.start)}</p>
                        </section>
                        <section>
                            <span class="iconTitle"><i class="fa-solid fa-location-dot"></i><h4>Eindlocatie</h4></span>
                            <p>${escapeHtml(route.end)}</p>
                        </section>
                    </div>

                    <div class="routeContent">
                        ${createDirections(route)}
                        <div class="routeMap" id="${mapId}"
                             aria-label="Kaart van avond ${route.evening}, ${escapeHtml(route.distance)}"></div>
                    </div>
                </div>
            </article>

            <div class="routeActions">
                <button class="routeButton" type="button" data-route-index="${routeIndex}">
                    Ga naar Google Maps
                </button>
                ${route.hasPdf ? `
                    <button class="routePdfButton" type="button" data-route-index="${routeIndex}">
                        Open route-pdf
                    </button>
                ` : ""}
            </div>
        </div>
    `;
}

function mapApiRoute(apiRoute, avond) {
    const route = apiRoute.route ?? apiRoute;

    return {
        evening: avond.avondnummer,
        eveningId: avond.avondId ?? avond.id,
        date: formatDate(avond.datum),

        // De tijden komen uit de Avond en niet uit de route.
        time: `${formatTime(avond.starttijd)} - ${formatTime(avond.eindtijd)}`,

        distance: `${String(route.routeLengte ?? "").replace(".", ",")} km`,
        start: route.startlocatie ?? "",
        end: route.eindlocatie ?? "",
        stops: (route.tussenstops ?? [])
            .slice()
            .sort((a, b) => (a.volgorde ?? 0) - (b.volgorde ?? 0))
            .map(stop => typeof stop === "string" ? stop : stop.locatie)
            .filter(Boolean),
        note: route.korteBeschrijving ?? "",
        directions: (route.routebeschrijving ?? "")
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(Boolean),
        voorzieningen: route.voorzieningen ?? [],
        hasPdf: Boolean(route.routePdf),
        pdfUrl: route.routePdf
            ? `${API_BASE_URL}/Routes/${route.routeId ?? route.id}/pdf`
            : null
    };
}

async function loadRoutesFromApi(avondId) {
    const [routesResponse, avondResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/Avonden/${avondId}/routes`),
        fetch(`${API_BASE_URL}/Avonden/${avondId}`)
    ]);

    if (!routesResponse.ok) {
        throw new Error(`Routes API-fout: ${routesResponse.status}`);
    }

    if (!avondResponse.ok) {
        throw new Error(`Avond API-fout: ${avondResponse.status}`);
    }

    const [apiRoutes, avond] = await Promise.all([
        routesResponse.json(),
        avondResponse.json()
    ]);

    // Eerst de avond ophalen, daarna worden datum en tijden aan elke route gekoppeld.
    routeData = (apiRoutes ?? []).map(apiRoute => mapApiRoute(apiRoute, avond));
}

function renderVoorzieningen() {
    const grid = document.querySelector("#voorzieningenGrid");
    if (!grid) return;

    const uniekeVoorzieningen = new Map();
    routeData.forEach(route => {
        (route.voorzieningen ?? []).forEach(voorziening => {
            uniekeVoorzieningen.set(voorziening.voorzieningId, voorziening);
        });
    });

    const voorzieningen = [...uniekeVoorzieningen.values()];
    grid.innerHTML = voorzieningen.length
        ? voorzieningen.map(voorziening => `
            <article class="infoItem">
                <span class="icon"><i class="${escapeHtml(voorziening.icoon)}" aria-hidden="true"></i></span>
                <div>
                    <strong>${escapeHtml(voorziening.voorzieningNaam)}</strong>
                    <small>${escapeHtml(voorziening.beschrijving)}</small>
                </div>
            </article>
        `).join("")
        : "<p>Voor deze avond zijn nog geen voorzieningen beschikbaar.</p>";
}

async function renderRoutes() {
    const cards = document.querySelector("#cards");
    if (!cards) return;

    const routesForEvening = routeData
        .map((route, index) => ({ route, index }))
        .filter(({ route }) => route.evening === selectedEvening);

    const date = routesForEvening[0]?.route.date ?? "Geen routes beschikbaar";
    const time = routesForEvening[0]?.route.time ?? "Geen tijden beschikbaar";

    cards.innerHTML = `
        <div class="eveningSelector" aria-label="Avond selecteren">
            <button class="eveningArrow" id="previousEvening" type="button" aria-label="Vorige avond" ${selectedEvening === 1 ? "disabled" : ""}>
                <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
            </button>
            <div class="eveningSelectorContent" aria-live="polite">
                <span>Routes bekijken</span>
                <strong>Avond ${selectedEvening} van 4</strong>
                <small>${escapeHtml(date)} · ${escapeHtml(time)}</small>
            </div>
            <button class="eveningArrow" id="nextEvening" type="button" aria-label="Volgende avond" ${selectedEvening === 4 ? "disabled" : ""}>
                <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
            </button>
        </div>
        <div class="eveningGroup">
            ${routesForEvening.length
                ? routesForEvening.map(({ route, index }) => createRouteCard(route, index)).join("")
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

    cards.querySelectorAll(".showMoreDirections").forEach(button => {
        button.addEventListener("click", () => {
            const list = button.closest(".routePreview").querySelector(".directionsList");
            [...list.querySelectorAll("li[hidden]")]
                .slice(0, 2)
                .forEach(step => step.hidden = false);

            if (!list.querySelector("li[hidden]")) button.remove();
        });
    });

    cards.querySelectorAll(".routeButton").forEach(button => {
        button.addEventListener("click", () => {
            openGoogleMaps(routeData[Number(button.dataset.routeIndex)]);
        });
    });

    cards.querySelectorAll(".routePdfButton").forEach(button => {
        button.addEventListener("click", () => {
            const route = routeData[Number(button.dataset.routeIndex)];
            if (route.pdfUrl) {
                window.open(route.pdfUrl, "_blank", "noopener,noreferrer");
            }
        });
    });

    await loadMapsForVisibleRoutes(routesForEvening);
}

async function loadAndRenderRoutes() {
    const cards = document.querySelector("#cards");
    if (cards) cards.innerHTML = "<p>Routes laden...</p>";

    try {
        await loadRoutesFromApi(selectedEvening);
        await renderRoutes();
        renderVoorzieningen();
    } catch (error) {
        console.error("Verbinding met backend mislukt:", error);
        if (cards) {
            cards.innerHTML = "<p class=\"apiError\">De routes konden niet worden geladen.</p>";
        }
    }
}

function loadGoogleMaps() {
    if (window.google?.maps?.importLibrary) return Promise.resolve();
    if (googleMapsPromise) return googleMapsPromise;

    googleMapsPromise = new Promise((resolve, reject) => {
        const callbackName = "__initRoutesGoogleMaps";
        window[callbackName] = () => {
            delete window[callbackName];
            resolve();
        };

        const script = document.createElement("script");
        script.src = "https://maps.googleapis.com/maps/api/js" +
            `?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}` +
            "&v=weekly&loading=async" +
            `&callback=${callbackName}`;
        script.async = true;
        script.defer = true;
        script.onerror = () => reject(new Error("Google Maps kon niet worden geladen."));
        document.head.appendChild(script);
    });

    return googleMapsPromise;
}

async function loadMapsForVisibleRoutes(routesForEvening) {
    if (!routesForEvening.length) return;

    try {
        await loadGoogleMaps();
        for (const { route, index } of routesForEvening) {
            const mapElement = document.querySelector(`#route-map-${index}`);
            if (mapElement) await drawRouteMap(route, mapElement);
        }
    } catch (error) {
        console.error("Kaarten konden niet worden geladen:", error);
    }
}

async function drawRouteMap(route, mapElement) {
    const { Map: GoogleMap, Polyline } = await google.maps.importLibrary("maps");
    const { Route } = await google.maps.importLibrary("routes");
    const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");
    const stops = route.stops.filter(Boolean);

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

    const response = await Route.computeRoutes({
        origin: route.start,
        destination: route.end,
        intermediates: stops,
        travelMode: "WALKING",
        fields: ["path", "viewport", "legs"]
    });

    if (!response.routes?.length) throw new Error("Geen wandelroute gevonden.");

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
