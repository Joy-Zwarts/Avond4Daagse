const GOOGLE_MAPS_API_KEY =
    "AIzaSyAMvyVnmeVLrnbToSkyje2rToL5VMhIfAI";

const API_ROOT = String(
    window.AVOND4DAAGSE_API_BASE_URL || "http://localhost:8080"
).replace(/\/$/, "");

const API_URL = `${API_ROOT}/api`;
const TOTAL_EVENINGS = 4;

let selectedEvening = 1;
let currentEvening = null;
let currentRoutes = [];
let availableVoorzieningen = [];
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

function getAuthentication() {
    const localAccessToken = localStorage.getItem("accessToken");

    if (localAccessToken) {
        return {
            accessToken: localAccessToken,
            refreshToken: localStorage.getItem("refreshToken"),
            storage: localStorage
        };
    }

    const sessionAccessToken = sessionStorage.getItem("accessToken");

    if (sessionAccessToken) {
        return {
            accessToken: sessionAccessToken,
            refreshToken: sessionStorage.getItem("refreshToken"),
            storage: sessionStorage
        };
    }

    return null;
}

function clearAuthentication() {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("refreshToken");
}

function redirectToLogin() {
    clearAuthentication();
    window.location.href = "inlogpaginaMedewerkers.html";
}

async function refreshAccessToken() {
    const authentication = getAuthentication();

    if (!authentication?.refreshToken) {
        return false;
    }

    try {
        const response = await fetch(`${API_ROOT}/auth/refresh`, {
            method: "POST",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                refreshToken: authentication.refreshToken
            })
        });

        if (!response.ok) {
            return false;
        }

        const result = await response.json();

        if (!result.accessToken) {
            return false;
        }

        authentication.storage.setItem("accessToken", result.accessToken);

        if (result.refreshToken) {
            authentication.storage.setItem("refreshToken", result.refreshToken);
        }

        return true;
    } catch {
        return false;
    }
}

async function apiRequest(url, options = {}, retry = true) {
    const authentication = getAuthentication();

    if (!authentication?.accessToken) {
        redirectToLogin();
        throw new Error("Je bent niet ingelogd.");
    }

    const requestOptions = { ...options };
    const isFormData = requestOptions.body instanceof FormData;

    requestOptions.headers = {
        Accept: "application/json",
        Authorization: `Bearer ${authentication.accessToken}`,
        ...(isFormData || !requestOptions.body
            ? {}
            : { "Content-Type": "application/json" }),
        ...(options.headers ?? {})
    };

    const response = await fetch(`${API_URL}${url}`, requestOptions);

    if (response.status === 401 && retry) {
        const refreshed = await refreshAccessToken();

        if (refreshed) {
            return apiRequest(url, options, false);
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
        const responseText = await response.text();
        let message = responseText;

        try {
            const parsed = JSON.parse(responseText);
            message =
                parsed.detail ??
                parsed.title ??
                parsed.message ??
                (typeof parsed === "string" ? parsed : responseText);
        } catch {
            // De API gaf gewone tekst terug.
        }

        throw new Error(
            `${options.method ?? "GET"} ${url} mislukt (${response.status}): ${
                message || "Onbekende API-fout."
            }`
        );
    }

    if (response.status === 204) {
        return null;
    }

    const contentType = response.headers.get("content-type") ?? "";

    return contentType.includes("application/json")
        ? response.json()
        : null;
}

function getRouteObject(apiRoute) {
    return apiRoute?.route ?? apiRoute ?? {};
}

function getProvisionId(provision) {
    return provision?.voorzieningId ?? provision?.id ?? null;
}

function getProvisionName(provision) {
    return provision?.voorzieningNaam ?? provision?.naam ?? provision?.name ?? "Voorziening";
}

function getProvisionDescription(provision) {
    return provision?.beschrijving ?? "";
}

function getProvisionIcon(provision) {
    return provision?.icoon ?? "fa-solid fa-circle-info";
}

function mapApiRoute(apiRoute, index) {
    const route = getRouteObject(apiRoute);

    return {
        apiRoute,
        index,
        routeId: route.routeId ?? route.id ?? null,
        avondId: apiRoute?.avondId ?? currentEvening?.avondId ?? selectedEvening,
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
        pdf: route.routePdf ?? null,
        voorzieningen: Array.isArray(route.voorzieningen) ? route.voorzieningen : []
    };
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

function formatTimeForApi(value) {
    if (!value) return null;
    const time = String(value).slice(0, 5);
    return time.length === 5 ? `${time}:00` : time;
}

function createEmptyRoutes() {
    return [0, 1].map(index => ({
        apiRoute: null,
        index,
        routeId: null,
        avondId: currentEvening?.avondId ?? selectedEvening,
        distance: "",
        start: "",
        end: "",
        shortDescription: "",
        description: "",
        stops: [],
        pdf: null,
        voorzieningen: []
    }));
}

async function loadVoorzieningen() {
    try {
        const response = await apiRequest("/Voorzieningen");
        availableVoorzieningen = Array.isArray(response) ? response : [];
    } catch (error) {
        console.warn("Voorzieningen konden niet worden geladen:", error);
        availableVoorzieningen = [];
    }
}

async function loadEveningFromApi() {
    const [routes, evening] = await Promise.all([
        apiRequest(`/Avonden/${selectedEvening}/routes`),
        apiRequest(`/Avonden/${selectedEvening}`),
        loadVoorzieningen()
    ]);

    currentEvening = evening;
    const apiRoutes = Array.isArray(routes) ? routes : [];
    currentRoutes = apiRoutes.length
        ? apiRoutes.map(mapApiRoute)
        : createEmptyRoutes();
}

function getRoute(routeOption) {
    return currentRoutes[Number(routeOption.dataset.routeIndex)];
}

function stopTemplate(value, index) {
    return `
        <div class="stop-row">
            <span class="stop-number">${index + 1}</span>
            <input class="route-stop" type="text" value="${escapeHtml(value)}"
                   placeholder="Bijv. Madurodam, Den Haag">
            <button class="remove-stop-button" type="button"
                    aria-label="Tussenstop ${index + 1} verwijderen">
                <i class="fa-solid fa-minus" aria-hidden="true"></i>
            </button>
        </div>
    `;
}

function routeVoorzieningenTemplate(route, routeIndex) {
    const gekoppelde = route.voorzieningen ?? [];
    const options = availableVoorzieningen.map(provision => `
        <option value="${escapeHtml(String(getProvisionId(provision)))}">
            ${escapeHtml(getProvisionName(provision))}
        </option>
    `).join("");

    return `
        <details class="route-voorzieningen-section" data-route-index="${routeIndex}">
            <summary class="route-voorzieningen-heading">
                <span class="route-voorzieningen-heading-text">
                    <strong><i class="fa-solid fa-hand-holding-heart" aria-hidden="true"></i> Voorzieningen</strong>
                    <small>${gekoppelde.length} gekoppeld · klik om te beheren</small>
                </span>
                <i class="fa-solid fa-chevron-down route-section-chevron" aria-hidden="true"></i>
            </summary>

            <div class="route-voorzieningen-body">
                <div class="route-voorzieningen-form">
                    <div class="section-label">
                        <span class="section-label-icon"><i class="fa-solid fa-link" aria-hidden="true"></i></span>
                        <span><strong>Bestaande voorziening koppelen</strong><small>Kies een voorziening die al bestaat.</small></span>
                    </div>
                    <label>
                        Voorziening
                        <select class="route-voorziening-select" ${options ? "" : "disabled"}>
                            <option value="">Kies een voorziening</option>
                            ${options}
                        </select>
                    </label>
                    <button class="add-route-voorziening-button" type="button" ${options ? "" : "disabled"}>
                        <i class="fa-solid fa-plus" aria-hidden="true"></i>
                        Toevoegen
                    </button>
                </div>

                <details class="new-route-voorziening-details">
                    <summary><i class="fa-solid fa-plus-circle" aria-hidden="true"></i> Nieuwe voorziening aanmaken</summary>
                    <div class="new-route-voorziening-form">
                        <label>Naam
                            <input class="new-voorziening-naam" type="text" placeholder="Bijv. EHBO">
                        </label>
                        <label>Beschrijving
                            <textarea class="new-voorziening-beschrijving" rows="3" placeholder="Beschrijf de voorziening..."></textarea>
                        </label>
                        <label>Font Awesome-icoon
                            <input class="new-voorziening-icoon" type="text" value="fa-solid fa-circle-info" placeholder="fa-solid fa-kit-medical">
                        </label>
                        <button class="create-route-voorziening-button" type="button">
                            <i class="fa-solid fa-plus" aria-hidden="true"></i>
                            Maken en aan route toevoegen
                        </button>
                    </div>
                </details>

                <p class="route-voorzieningen-status" role="status"></p>

                <div class="route-voorzieningen-list">
                    <div class="section-label existing-label">
                        <span class="section-label-icon"><i class="fa-solid fa-list-check" aria-hidden="true"></i></span>
                        <span><strong>Gekoppelde voorzieningen</strong><small>${gekoppelde.length ? "Pas gegevens aan of verwijder een koppeling." : "Nog geen voorzieningen gekoppeld."}</small></span>
                    </div>
                    ${gekoppelde.length ? gekoppelde.map(provision => `
                        <div class="route-voorziening-item" data-voorziening-id="${escapeHtml(String(getProvisionId(provision)))}">
                            <span class="route-voorziening-icon"><i class="${escapeHtml(getProvisionIcon(provision))}" aria-hidden="true"></i></span>
                            <div class="route-voorziening-content">
                                <strong>${escapeHtml(getProvisionName(provision))}</strong>
                                <small>${escapeHtml(getProvisionDescription(provision))}</small>
                                <code>${escapeHtml(getProvisionIcon(provision))}</code>
                            </div>
                            <div class="route-voorziening-actions">
                                <button class="edit-route-voorziening-button" type="button" aria-label="${escapeHtml(getProvisionName(provision))} bewerken"><i class="fa-solid fa-pen" aria-hidden="true"></i></button>
                                <button class="delete-route-voorziening-button" type="button" aria-label="${escapeHtml(getProvisionName(provision))} verwijderen"><i class="fa-solid fa-trash" aria-hidden="true"></i></button>
                            </div>
                        </div>
                    `).join("") : `<p class="route-voorzieningen-empty">Nog geen voorzieningen toegevoegd.</p>`}
                </div>
            </div>
        </details>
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
        <section class="route-option" data-route-index="${index}"
                 data-route-id="${route.routeId ?? ""}">
            <div class="route-option-header">
                <h3>Route ${label}</h3>
                <span class="route-distance-badge">${label}</span>
            </div>

            <div class="route-option-fields">
                <label>Afstand
                    <input class="route-distance" type="number" step="0.1"
                           value="${escapeHtml(route.distance)}">
                </label>

                <label>Startlocatie
                    <input class="route-start" value="${escapeHtml(route.start)}"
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

                <label>Eindlocatie
                    <input class="route-end" value="${escapeHtml(route.end)}"
                           placeholder="Typ hier de eindlocatie...">
                </label>

                <label>Korte beschrijving
                    <input class="route-short-description"
                           value="${escapeHtml(route.shortDescription)}"
                           placeholder="Typ hier een korte beschrijving...">
                </label>

                <label>Routebeschrijving
                    <textarea class="route-description"
                              placeholder="Geef hier een uitgebreide beschrijving van de route...">${escapeHtml(route.description)}</textarea>
                </label>
            </div>

            ${routeVoorzieningenTemplate(route, index)}

            <div class="route-map" id="${mapId}" aria-label="Kaart van route ${label}"></div>

            <div class="route-pdf-section">
                <label class="route-pdf-label" for="route-pdf-${selectedEvening}-${index}">
                    <i class="fa-solid fa-file-pdf" aria-hidden="true"></i>
                    <span>Route-pdf</span>
                </label>
                <div class="route-pdf-controls">
                    <input class="route-pdf-input" id="route-pdf-${selectedEvening}-${index}"
                           type="file" accept="application/pdf,.pdf">
                    <button class="upload-pdf-button" type="button">
                        <i class="fa-solid fa-file-arrow-up" aria-hidden="true"></i>
                        PDF uploaden
                    </button>
                </div>
                <small class="route-pdf-status">
                    <i class="fa-solid ${route.pdf ? "fa-circle-check" : "fa-circle-info"}" aria-hidden="true"></i>
                    <span>${route.pdf ? "Er is al een PDF gekoppeld." : "Nog geen PDF gekoppeld."}</span>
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
                ${currentRoutes.map(routeTemplate).join("")}
            </div>
        </article>
    `;
}

function renderEvenings() {
    const container = document.querySelector("#route-grid");
    if (!container) return;

    const eveningNumber = currentEvening?.avondnummer ?? selectedEvening;
    const date = currentEvening?.datum
        ? formatDate(currentEvening.datum)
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
    container.querySelectorAll(".route-option").forEach(routeOption => {
        bindRouteEvents(routeOption);
        bindRouteProvisionEvents(routeOption);
    });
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

        const savedEvening = await apiRequest(`/Avonden/${eveningId}`, {
            method: "PUT",
            body: JSON.stringify(payload)
        });

        currentEvening = savedEvening ?? { ...currentEvening, ...payload };
        button.disabled = false;
        button.textContent = "Opgeslagen";
        setTimeout(() => button.textContent = "Avond opslaan", 2000);
    } catch (error) {
        console.error("Avond opslaan mislukt:", error);
        button.disabled = false;
        button.textContent = "Opslaan mislukt";
    }
}

function getRouteFormData(routeOption) {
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
        const stops = routeOption.querySelector(".stops-container");
        const index = stops.querySelectorAll(".stop-row").length;
        stops.insertAdjacentHTML("beforeend", stopTemplate("", index));
        updateStopNumbers(routeOption);
        stops.lastElementChild.querySelector(".route-stop").focus();
    });

    routeOption.addEventListener("click", event => {
        const removeButton = event.target.closest(".remove-stop-button");
        if (!removeButton) return;
        removeButton.closest(".stop-row").remove();
        updateStopNumbers(routeOption);
    });

    routeOption.querySelector(".route-option-button")?.addEventListener("click", () => showRoute(routeOption));
    routeOption.querySelector(".save-route-button")?.addEventListener("click", () => saveRoute(routeOption));
    routeOption.querySelector(".upload-pdf-button")?.addEventListener("click", () => uploadRoutePdf(routeOption));
}

function routePayload(route) {
    return {
        routeLengte: Number(String(route.distance).replace(",", ".")),
        startlocatie: route.start,
        eindlocatie: route.end,
        korteBeschrijving: route.shortDescription,
        routebeschrijving: route.description,
        tussenstops: route.stops.map((locatie, index) => ({ locatie, volgorde: index + 1 }))
    };
}

async function saveRoute(routeOption) {
    const button = routeOption.querySelector(".save-route-button");
    const route = getRouteFormData(routeOption);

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
            const newRouteId = createdRoute?.routeId ?? createdRoute?.id ?? createdRoute?.route?.routeId;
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
        formData.append("bestand", file);
        await apiRequest(`/Routes/${route.routeId}/pdf`, {
            method: "POST",
            body: formData
        });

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

function rerenderProvisionSection(routeOption, message = "") {
    const section = routeOption.querySelector(".route-voorzieningen-section");
    if (!section) return;

    const replacement = document.createElement("div");
    replacement.innerHTML = routeVoorzieningenTemplate(
        getRoute(routeOption),
        Number(routeOption.dataset.routeIndex)
    );
    section.replaceWith(replacement.firstElementChild);
    bindRouteProvisionEvents(routeOption);

    const status = routeOption.querySelector(".route-voorzieningen-status");
    if (status) status.textContent = message;
}

async function createProvisionForRoute(routeOption) {
    const route = getRoute(routeOption);
    const section = routeOption.querySelector(".route-voorzieningen-section");
    const status = section.querySelector(".route-voorzieningen-status");
    const button = section.querySelector(".create-route-voorziening-button");
    const naam = section.querySelector(".new-voorziening-naam").value.trim();
    const beschrijving = section.querySelector(".new-voorziening-beschrijving").value.trim();
    const icoon = section.querySelector(".new-voorziening-icoon").value.trim();

    if (!route?.routeId) {
        status.textContent = "Sla de route eerst op.";
        return;
    }
    if (!naam || !beschrijving || !icoon) {
        status.textContent = "Vul naam, beschrijving en icoon in.";
        return;
    }

    button.disabled = true;
    status.textContent = "Voorziening maken...";

    try {
        const response = await apiRequest("/Voorzieningen", {
            method: "POST",
            body: JSON.stringify({ voorzieningNaam: naam, beschrijving, icoon })
        });
        const provision = response?.voorziening ?? response;
        const provisionId = getProvisionId(provision);
        if (!provisionId) throw new Error("De API gaf geen voorzieningId terug.");

        await linkProvisionToRoute(route, provisionId);
        availableVoorzieningen.push(provision);
        route.voorzieningen ??= [];
        route.voorzieningen.push(provision);
        rerenderProvisionSection(routeOption, "Voorziening gemaakt en toegevoegd.");
    } catch (error) {
        console.error("Voorziening maken mislukt:", error);
        status.textContent = "Voorziening kon niet worden gemaakt.";
        button.disabled = false;
    }
}

async function linkProvisionToRoute(route, provisionId) {
    await apiRequest(`/Routes/${route.routeId}/voorzieningen/${encodeURIComponent(provisionId)}`, {
        method: "POST",
        body: JSON.stringify({})
    });
}

async function addExistingProvisionToRoute(routeOption) {
    const route = getRoute(routeOption);
    const section = routeOption.querySelector(".route-voorzieningen-section");
    const select = section.querySelector(".route-voorziening-select");
    const button = section.querySelector(".add-route-voorziening-button");
    const status = section.querySelector(".route-voorzieningen-status");
    const provisionId = select.value;

    if (!route?.routeId) {
        status.textContent = "Sla de route eerst op.";
        return;
    }
    if (!provisionId) {
        status.textContent = "Kies eerst een voorziening.";
        return;
    }

    button.disabled = true;
    status.textContent = "Voorziening toevoegen...";

    try {
        await linkProvisionToRoute(route, provisionId);
        const provision = availableVoorzieningen.find(item =>
            String(getProvisionId(item)) === String(provisionId)
        );

        route.voorzieningen ??= [];
        if (provision && !route.voorzieningen.some(item =>
            String(getProvisionId(item)) === String(provisionId)
        )) {
            route.voorzieningen.push(provision);
        }

        rerenderProvisionSection(routeOption, "Voorziening toegevoegd.");
    } catch (error) {
        console.error("Voorziening toevoegen mislukt:", error);
        status.textContent = "Voorziening kon niet worden toegevoegd.";
        button.disabled = false;
    }
}

async function editProvision(routeOption, provision) {
    const id = getProvisionId(provision);
    if (!id) return;

    const naam = window.prompt("Naam van de voorziening:", getProvisionName(provision));
    if (naam === null) return;
    const beschrijving = window.prompt("Beschrijving van de voorziening:", getProvisionDescription(provision));
    if (beschrijving === null) return;
    const icoon = window.prompt("Font Awesome-icoon:", getProvisionIcon(provision));
    if (icoon === null) return;

    if (!naam.trim() || !beschrijving.trim() || !icoon.trim()) {
        window.alert("Naam, beschrijving en icoon zijn verplicht.");
        return;
    }

    const section = routeOption.querySelector(".route-voorzieningen-section");
    const status = section.querySelector(".route-voorzieningen-status");
    status.textContent = "Voorziening bijwerken...";

    try {
        const updated = {
            voorzieningNaam: naam.trim(),
            beschrijving: beschrijving.trim(),
            icoon: icoon.trim()
        };

        const response = await apiRequest(`/Voorzieningen/${encodeURIComponent(id)}`, {
            method: "PUT",
            body: JSON.stringify(updated)
        });
        const saved = response?.voorziening ?? response ?? updated;

        Object.assign(provision, saved, { voorzieningId: id });
        const available = availableVoorzieningen.find(item =>
            String(getProvisionId(item)) === String(id)
        );
        if (available) Object.assign(available, saved, { voorzieningId: id });

        rerenderProvisionSection(routeOption, "Voorziening bijgewerkt.");
    } catch (error) {
        console.error("Voorziening bijwerken mislukt:", error);
        status.textContent = "Voorziening kon niet worden bijgewerkt.";
    }
}

async function deleteProvision(routeOption, provision) {
    const id = getProvisionId(provision);
    if (!id) return;

    if (!window.confirm(`Wil je de voorziening '${getProvisionName(provision)}' verwijderen?`)) return;

    const section = routeOption.querySelector(".route-voorzieningen-section");
    const status = section.querySelector(".route-voorzieningen-status");
    status.textContent = "Voorziening verwijderen...";

    try {
        // Dit verwijdert de voorziening globaal. Gebruik een route-koppelendpoint
        // wanneer de backend alleen de koppeling mag verwijderen.
        await apiRequest(`/Voorzieningen/${encodeURIComponent(id)}`, {
            method: "DELETE"
        });

        const route = getRoute(routeOption);
        route.voorzieningen = (route.voorzieningen ?? []).filter(item =>
            String(getProvisionId(item)) !== String(id)
        );
        availableVoorzieningen = availableVoorzieningen.filter(item =>
            String(getProvisionId(item)) !== String(id)
        );
        rerenderProvisionSection(routeOption, "Voorziening verwijderd.");
    } catch (error) {
        console.error("Voorziening verwijderen mislukt:", error);
        status.textContent = "Voorziening kon niet worden verwijderd.";
    }
}

function bindRouteProvisionEvents(routeOption) {
    const section = routeOption.querySelector(".route-voorzieningen-section");
    if (!section) return;

    section.querySelector(".create-route-voorziening-button")?.addEventListener(
        "click",
        () => createProvisionForRoute(routeOption)
    );

    section.querySelector(".add-route-voorziening-button")?.addEventListener(
        "click",
        () => addExistingProvisionToRoute(routeOption)
    );

    section.querySelectorAll(".route-voorziening-item").forEach(item => {
        const id = item.dataset.voorzieningId;
        const provision = (getRoute(routeOption).voorzieningen ?? []).find(value =>
            String(getProvisionId(value)) === String(id)
        );
        if (!provision) return;

        item.querySelector(".edit-route-voorziening-button")?.addEventListener(
            "click",
            () => editProvision(routeOption, provision)
        );
        item.querySelector(".delete-route-voorziening-button")?.addEventListener(
            "click",
            () => deleteProvision(routeOption, provision)
        );
    });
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
    const route = getRouteFormData(routeOption);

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
                    <code>${escapeHtml(API_URL)}</code>.
                </p>
            `;
        }
    }
}

document.addEventListener("DOMContentLoaded", loadAndRenderRoutes);
