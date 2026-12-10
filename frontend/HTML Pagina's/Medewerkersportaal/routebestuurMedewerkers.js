const GOOGLE_MAPS_API_KEY =
    "AIzaSyAMvyVnmeVLrnbToSkyje2rToL5VMhIfAI";

const API_BASE_URL = "http://localhost:8080/api";
const TOTAL_EVENINGS = 4;

let selectedEvening = 1;
let currentEvening = null;
let currentRoutes = [];
let googleMapsPromise = null;
const mapInstances = new Map();

function escapeHtml(value = "") {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

async function apiRequest(url, options = {}) {
    const response = await fetch(`${API_BASE_URL}${url}`, {
        headers: {
            "Content-Type": "application/json",
            ...(options.headers ?? {})
        },
        ...options
    });

    if (!response.ok) {
        const message = await response.text();
        throw new Error(`${options.method ?? "GET"} ${url} mislukt (${response.status}): ${message}`);
    }

    if (response.status === 204) return null;
    return response.json();
}

function getRouteObject(apiRoute) {
    return apiRoute.route ?? apiRoute;
}

function mapApiRoute(apiRoute, index) {
    const route = getRouteObject(apiRoute);

    return {
        apiRoute,
        index,
        routeId: route.routeId ?? route.id ?? null,
        avondId: apiRoute.avondId ?? currentEvening?.avondId ?? selectedEvening,
        distance: String(route.routeLengte ?? route.afstand ?? ""),
        start: route.startlocatie ?? "",
        end: route.eindlocatie ?? "",
        shortDescription: route.korteBeschrijving ?? "",
        description: route.routebeschrijving ?? "",
        stops: (route.tussenstops ?? [])
            .slice()
            .sort((a, b) => (a.volgorde ?? 0) - (b.volgorde ?? 0))
            .map(stop => typeof stop === "string" ? stop : stop.locatie)
            .filter(Boolean),
        pdf: route.routePdf ?? null
    };
}

function formatDate(dateString) {
    if (!dateString) return "Onbekende datum";

    return new Date(`${dateString.slice(0, 10)}T00:00:00`).toLocaleDateString(
        "nl-NL",
        { day: "numeric", month: "long", year: "numeric" }
    );
}

function formatTime(timeString) {
    return timeString ? String(timeString).slice(0, 5) : "-";
}

function formatTimeForApi(timeString) {
    if (!timeString) return null;

    const value = String(timeString).slice(0, 5);
    return value.length === 5 ? `${value}:00` : value;
}

function createEmptyRoutes() {
    return [
        {
            apiRoute: null,
            index: 0,
            routeId: null,
            avondId: currentEvening?.avondId ?? selectedEvening,
            distance: "",
            start: "",
            end: "",
            shortDescription: "",
            description: "",
            stops: [],
            pdf: null
        },
        {
            apiRoute: null,
            index: 1,
            routeId: null,
            avondId: currentEvening?.avondId ?? selectedEvening,
            distance: "",
            start: "",
            end: "",
            shortDescription: "",
            description: "",
            stops: [],
            pdf: null
        }
    ];
}

async function loadEveningFromApi() {
    const [routes, evening] = await Promise.all([
        apiRequest(`/Avonden/${selectedEvening}/routes`),
        apiRequest(`/Avonden/${selectedEvening}`)
    ]);

    currentEvening = evening;
    const apiRoutes = routes ?? [];
    currentRoutes = apiRoutes.length
        ? apiRoutes.map(mapApiRoute)
        : createEmptyRoutes();
}

function getRoute(routeOption) {
    const index = Number(routeOption.dataset.routeIndex);
    return currentRoutes[index];
}

function stopTemplate(value, index) {
    return `
        <div class="stop-row">
            <span class="stop-number">${index + 1}</span>
            <input class="route-stop" type="text"
                   value="${escapeHtml(value)}"
                   placeholder="Bijv. Madurodam, Den Haag">
            <button class="remove-stop-button" type="button"
                    aria-label="Tussenstop ${index + 1} verwijderen">
                <i class="fa-solid fa-minus" aria-hidden="true"></i>
            </button>
        </div>
    `;
}

function routeTemplate(route, index) {
    const fallbackDistance = index === 0 ? "2,5" : "5";
    const displayDistance = route.distance || fallbackDistance;
    const label = displayDistance === "2.5" || displayDistance === "2,5"
        ? "2,5 km"
        : `${escapeHtml(displayDistance)} km`;
    const mapId = `map-evening-${selectedEvening}-route-${index}`;

    return `
        <section class="route-option"
                 data-route-index="${index}"
                 data-route-id="${route.routeId ?? ""}">
            <div class="route-option-header">
                <h3>Route ${label}</h3>
                <span class="route-distance-badge">${label}</span>
            </div>

            <div class="route-option-fields">
                <label>
                    Afstand
                    <input class="route-distance" type="number" step="0.1"
                           value="${escapeHtml(route.distance)}">
                </label>

                <label>
                    Startlocatie
                    <input class="route-start"
                           value="${escapeHtml(route.start)}"
                           placeholder="Typ hier de startlocatie...">
                </label>

                <div class="stops-section">
                    <div class="stops-heading">
                        <div>
                            <label class="stops-title">Tussenstops</label>
                            <small>Voeg optionele locaties toe tussen de start en het einde.</small>
                        </div>
                        <button class="add-stop-button" type="button">
                            <i class="fa-solid fa-plus" aria-hidden="true"></i>
                            Tussenstop toevoegen
                        </button>
                    </div>
                    <div class="stops-container">
                        ${route.stops.map(stopTemplate).join("")}
                    </div>
                </div>

                <label>
                    Eindlocatie
                    <input class="route-end"
                           value="${escapeHtml(route.end)}"
                           placeholder="Typ hier de eindlocatie...">
                </label>

                <label>
                    Korte beschrijving
                    <input class="route-short-description"
                           value="${escapeHtml(route.shortDescription)}"
                           placeholder="Typ hier een korte beschrijving...">
                </label>

                <label>
                    Routebeschrijving
                    <textarea class="route-description"
                              placeholder="Geef hier een uitgebreide beschrijving van de route...">${escapeHtml(route.description)}</textarea>
                </label>
            </div>

            <div class="route-map" id="${mapId}"
                 aria-label="Kaart van route ${label}"></div>

            <div class="route-pdf-section">
                <label class="route-pdf-label" for="route-pdf-${selectedEvening}-${index}">
                    Route-pdf
                </label>
                <div class="route-pdf-controls">
                    <input
                        class="route-pdf-input"
                        id="route-pdf-${selectedEvening}-${index}"
                        type="file"
                        accept="application/pdf,.pdf">
                    <button class="upload-pdf-button" type="button">
                        <i class="fa-solid fa-file-arrow-up" aria-hidden="true"></i>
                        PDF uploaden
                    </button>
                </div>
                <small class="route-pdf-status">
                    ${route.pdf ? "Er is al een PDF gekoppeld." : "Nog geen PDF gekoppeld."}
                </small>
            </div>

            <div class="route-actions">
                <button class="route-option-button" type="button">
                    <i class="fa-solid fa-map-location-dot" aria-hidden="true"></i>
                    Route op kaart tonen
                </button>
                <button class="save-route-button" type="button">
                    <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>
                    Route opslaan
                </button>
            </div>
        </section>
    `;
}

function eveningTemplate() {
    const date = currentEvening?.datum ?? "";
    const startTime = currentEvening?.starttijd ?? currentEvening?.startTime ?? "";
    const endTime = currentEvening?.eindtijd ?? currentEvening?.endTime ?? "";

    return `
        <article class="card evening-card" data-evening="${selectedEvening}">
            <div class="route-header">
                <span class="day-number">${selectedEvening}</span>
                <div>
                    <h2>Avond ${selectedEvening}</h2>
                    <p>Stel de routes voor deze avond in.</p>
                </div>
            </div>

            <div class="evening-settings">
                <label>Datum
                    <input class="evening-date" type="date"
                           value="${escapeHtml(String(date).slice(0, 10))}">
                </label>
                <label>Starttijd
                    <input class="evening-start-time" type="time"
                           value="${escapeHtml(formatTime(startTime))}">
                </label>
                <label>Eindtijd
                    <input class="evening-end-time" type="time"
                           value="${escapeHtml(formatTime(endTime))}">
                </label>
                <button class="save-evening-button" type="button">
                    <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>
                    Avond opslaan
                </button>
            </div>

            <div class="route-options">
                ${currentRoutes.length
                    ? currentRoutes.map(routeTemplate).join("")
                    : "<p>Voor deze avond zijn nog geen routes beschikbaar.</p>"}
            </div>
        </article>
    `;
}

function renderEvenings() {
    const container = document.querySelector("#route-grid");
    if (!container) return;

    const eveningNumber = currentEvening?.avondnummer ?? selectedEvening;
    const date = currentEvening?.datum
        ? formatDate(String(currentEvening.datum).slice(0, 10))
        : "Geen datum beschikbaar";

    container.innerHTML = `
        <div class="eveningSelector" aria-label="Avond selecteren">
            <button class="eveningArrow" id="previous-evening" type="button"
                    aria-label="Vorige avond" ${selectedEvening <= 1 ? "disabled" : ""}>
                <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
            </button>
            <div class="eveningSelectorContent">
                <small>Routebeheer</small>
                <strong>Avond ${eveningNumber} van ${TOTAL_EVENINGS}</strong>
                <span>${escapeHtml(date)}</span>
            </div>
            <button class="eveningArrow" id="next-evening" type="button"
                    aria-label="Volgende avond" ${selectedEvening >= TOTAL_EVENINGS ? "disabled" : ""}>
                <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
            </button>
        </div>
        ${eveningTemplate()}
    `;

    document.querySelector("#previous-evening")?.addEventListener("click", async () => {
        if (selectedEvening > 1) {
            selectedEvening--;
            await loadAndRenderRoutes();
        }
    });

    document.querySelector("#next-evening")?.addEventListener("click", async () => {
        if (selectedEvening < TOTAL_EVENINGS) {
            selectedEvening++;
            await loadAndRenderRoutes();
        }
    });

    document.querySelector(".save-evening-button")?.addEventListener("click", saveEvening);
    container.querySelectorAll(".route-option").forEach(bindRouteEvents);
}

function readEveningFromForm() {
    return {
        datum: document.querySelector(".evening-date")?.value ?? "",
        starttijd: document.querySelector(".evening-start-time")?.value ?? "",
        eindtijd: document.querySelector(".evening-end-time")?.value ?? ""
    };
}

async function saveEvening() {
    const button = document.querySelector(".save-evening-button");
    const evening = readEveningFromForm();

    if (!evening.datum || !evening.starttijd || !evening.eindtijd) {
        button.textContent = "Vul datum en tijden in";
        return;
    }

    if (evening.starttijd >= evening.eindtijd) {
        button.textContent = "Eindtijd moet later zijn";
        return;
    }

    const eveningId = currentEvening?.avondId ?? currentEvening?.id ?? selectedEvening;
    button.disabled = true;
    button.textContent = "Opslaan...";

    try {
        const payload = {
            avond4DaagseId: currentEvening?.avond4DaagseId,
            avondnummer: currentEvening?.avondnummer ?? selectedEvening,
            datum: evening.datum,
            starttijd: formatTimeForApi(evening.starttijd),
            eindtijd: formatTimeForApi(evening.eindtijd)
        };

        await apiRequest(`/Avonden/${eveningId}`, {
            method: "PUT",
            body: JSON.stringify(payload)
        });

        currentEvening = { ...currentEvening, ...payload };
        button.disabled = false;
        button.textContent = "Opgeslagen";
        setTimeout(() => button.textContent = "Avond opslaan", 2000);
    } catch (error) {
        console.error("Avond opslaan mislukt:", error);
        button.disabled = false;
        button.textContent = "Opslaan mislukt";
    }
}

function readRouteFromForm(routeOption) {
    const route = getRoute(routeOption);

    route.distance = routeOption.querySelector(".route-distance").value.trim();
    route.start = routeOption.querySelector(".route-start").value.trim();
    route.end = routeOption.querySelector(".route-end").value.trim();
    route.shortDescription = routeOption.querySelector(".route-short-description").value.trim();
    route.description = routeOption.querySelector(".route-description").value.trim();
    route.stops = [...routeOption.querySelectorAll(".route-stop")]
        .map(input => input.value.trim())
        .filter(Boolean);

    return route;
}

function updateStopNumbers(routeOption) {
    routeOption.querySelectorAll(".stop-row").forEach((row, index) => {
        row.querySelector(".stop-number").textContent = index + 1;
        row.querySelector(".remove-stop-button").setAttribute(
            "aria-label",
            `Tussenstop ${index + 1} verwijderen`
        );
    });
}

function bindRouteEvents(routeOption) {
    routeOption.querySelector(".add-stop-button")?.addEventListener("click", () => {
        const container = routeOption.querySelector(".stops-container");
        const index = container.querySelectorAll(".stop-row").length;
        container.insertAdjacentHTML("beforeend", stopTemplate("", index));
        updateStopNumbers(routeOption);
        container.lastElementChild.querySelector(".route-stop").focus();
    });

    routeOption.addEventListener("click", event => {
        const removeButton = event.target.closest(".remove-stop-button");
        if (!removeButton) return;
        removeButton.closest(".stop-row").remove();
        updateStopNumbers(routeOption);
    });

    routeOption.querySelector(".route-option-button")?.addEventListener("click", async () => {
        await showRoute(routeOption);
    });

    routeOption.querySelector(".save-route-button")?.addEventListener("click", async () => {
        await saveRoute(routeOption);
    });

    routeOption.querySelector(".upload-pdf-button")?.addEventListener("click", async () => {
        await uploadRoutePdf(routeOption);
    });
}

function routePayload(route) {
    return {
        routeLengte: Number(String(route.distance).replace(",", ".")),
        startlocatie: route.start,
        eindlocatie: route.end,
        korteBeschrijving: route.shortDescription,
        routebeschrijving: route.description,
        tussenstops: route.stops.map((locatie, index) => ({
            locatie,
            volgorde: index + 1
        }))
    };
}

async function saveRoute(routeOption) {
    const button = routeOption.querySelector(".save-route-button");
    const route = readRouteFromForm(routeOption);

    if (!route.start || !route.end || !route.distance) {
        button.textContent = "Vul afstand, start en einde in";
        return;
    }

    button.disabled = true;
    button.textContent = "Opslaan...";

    try {
        const payload = routePayload(route);

        if (route.routeId) {
            await apiRequest(`/Routes/${route.routeId}`, {
                method: "PUT",
                body: JSON.stringify(payload)
            });
        } else {
            const createdRoute = await apiRequest("/Routes", {
                method: "POST",
                body: JSON.stringify(payload)
            });

            const newRouteId = createdRoute.routeId ?? createdRoute.id ?? createdRoute.route?.routeId;
            if (!newRouteId) throw new Error("De API gaf geen routeId terug na POST /Routes.");

            const eveningId = currentEvening?.avondId ?? currentEvening?.id ?? selectedEvening;

            await apiRequest(`/Routes/${newRouteId}/avonden/${eveningId}`, {
                method: "POST",
                body: JSON.stringify({})
            });
            route.routeId = newRouteId;
        }

        button.disabled = false;
        button.textContent = "Opgeslagen";
        setTimeout(() => button.textContent = "Route opslaan", 2000);
    } catch (error) {
        console.error("Route opslaan mislukt:", error);
        button.disabled = false;
        button.textContent = "Opslaan mislukt";
    }
}

async function uploadRoutePdf(routeOption) {
    const route = getRoute(routeOption);
    const input = routeOption.querySelector(".route-pdf-input");
    const button = routeOption.querySelector(".upload-pdf-button");
    const status = routeOption.querySelector(".route-pdf-status");
    const file = input?.files?.[0];

    if (!route.routeId) {
        status.textContent = "Sla de route eerst op voordat je een PDF uploadt.";
        return;
    }

    if (!file) {
        status.textContent = "Selecteer eerst een PDF-bestand.";
        return;
    }

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
        status.textContent = "Alleen PDF-bestanden zijn toegestaan.";
        return;
    }

    button.disabled = true;
    button.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Uploaden...';

    try {
        const formData = new FormData();
        // De API verwacht de multipart/form-data-naam "bestand".
        formData.append("bestand", file);

        const response = await fetch(`${API_BASE_URL}/Routes/${route.routeId}/pdf`, {
            method: "POST",
            body: formData
        });

        if (!response.ok) {
            const message = await response.text();
            throw new Error(`PDF upload mislukt (${response.status}): ${message}`);
        }

        route.pdf = file.name;
        status.textContent = `PDF geüpload: ${file.name}`;
        input.value = "";
    } catch (error) {
        console.error("PDF upload mislukt:", error);
        status.textContent = "PDF uploaden mislukt.";
    } finally {
        button.disabled = false;
        button.innerHTML = '<i class="fa-solid fa-file-arrow-up" aria-hidden="true"></i> PDF uploaden';
    }
}

function loadGoogleMaps() {
    if (window.google?.maps?.importLibrary) return Promise.resolve();
    if (googleMapsPromise) return googleMapsPromise;

    googleMapsPromise = new Promise((resolve, reject) => {
        const callbackName = "__initRoutebeheerGoogleMaps";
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

async function showRoute(routeOption) {
    const button = routeOption.querySelector(".route-option-button");
    const mapElement = routeOption.querySelector(".route-map");
    const route = readRouteFromForm(routeOption);

    if (!route.start || !route.end) {
        button.textContent = "Vul start en einde in";
        return;
    }

    button.disabled = true;
    button.textContent = "Route laden...";

    try {
        await loadGoogleMaps();
        const { Map: GoogleMap, Polyline } = await google.maps.importLibrary("maps");
        const { Route } = await google.maps.importLibrary("routes");
        const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");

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

        const result = await Route.computeRoutes({
            origin: route.start,
            destination: route.end,
            intermediates: route.stops,
            travelMode: "WALKING",
            fields: ["path", "viewport", "legs"]
        });

        if (!result.routes?.length) throw new Error("Geen wandelroute gevonden.");

        const calculatedRoute = result.routes[0];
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
                        fillColor: "#405624",
                        fillOpacity: 1,
                        strokeColor: "#405624",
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
        button.disabled = false;
        button.textContent = "Route openen in Google Maps";
        button.onclick = () => openGoogleMaps(route);
    } catch (error) {
        console.error("Route tekenen mislukt:", error);
        button.disabled = false;
        button.textContent = "Route kon niet worden geladen";
    }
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

async function loadAndRenderRoutes() {
    const container = document.querySelector("#route-grid");
    if (container) container.innerHTML = "<p>Routes laden...</p>";

    try {
        await loadEveningFromApi();
        renderEvenings();
    } catch (error) {
        console.error("Routes konden niet worden geladen:", error);
        if (container) {
            container.innerHTML = `
                <p class="apiError">
                    De routes konden niet worden geladen. Controleer of de API draait op
                    <code>${escapeHtml(API_BASE_URL)}</code>.
                </p>
            `;
        }
    }
}

document.addEventListener("DOMContentLoaded", loadAndRenderRoutes);
