const API_ROOT = String(
    window.AVOND4DAAGSE_API_BASE_URL || "http://localhost:8080"
).replace(/\/$/, "");

const API_BASE_URL = `${API_ROOT}/api`;
const NIEUWSBERICHTEN_URL = `${API_BASE_URL}/Nieuwsberichten`;
const SPONSOREN_URL = `${API_BASE_URL}/Sponsoren`;
const CONTACTGEGEVENS_URL =
    `${API_BASE_URL}/ContactgegevensOrganisatie`;

let canEditNews = false;
let canEditSponsors = false;
let canEditContactgegevens = false;

function escapeHtml(value = "") {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function getAuthentication() {
    const localAccessToken =
        localStorage.getItem("accessToken");

    if (localAccessToken) {
        return {
            accessToken: localAccessToken,
            refreshToken: localStorage.getItem("refreshToken"),
            storage: localStorage
        };
    }

    const sessionAccessToken =
        sessionStorage.getItem("accessToken");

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
    window.location.href = "../inlogpaginaMedewerkers.html";
}

async function refreshAccessToken() {
    const authentication = getAuthentication();

    if (!authentication?.refreshToken) {
        return false;
    }

    try {
        const response = await fetch(
            `${API_ROOT}/auth/refresh`,
            {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    refreshToken: authentication.refreshToken
                })
            }
        );

        if (!response.ok) {
            return false;
        }

        const result = await response.json();

        if (!result.accessToken) {
            return false;
        }

        authentication.storage.setItem(
            "accessToken",
            result.accessToken
        );

        if (result.refreshToken) {
            authentication.storage.setItem(
                "refreshToken",
                result.refreshToken
            );
        }

        return true;
    } catch {
        return false;
    }
}

async function apiRequest(
    url,
    options = {},
    retry = true
) {
    const authentication = getAuthentication();

    if (!authentication?.accessToken) {
        redirectToLogin();
        throw new Error("Je bent niet ingelogd.");
    }

    const isFormData =
        options.body instanceof FormData;

    const response = await fetch(url, {
        ...options,
        headers: {
            Accept: "application/json",
            Authorization:
                `Bearer ${authentication.accessToken}`,

            ...(options.body && !isFormData
                ? {
                    "Content-Type":
                        "application/json"
                }
                : {}),

            ...(options.headers ?? {})
        }
    });

    if (response.status === 401 && retry) {
        if (await refreshAccessToken()) {
            return apiRequest(url, options, false);
        }

        redirectToLogin();
        throw new Error("Je sessie is verlopen.");
    }

    if (response.status === 401) {
        redirectToLogin();
        throw new Error("Je sessie is verlopen.");
    }

    const responseText = await response.text();

    let result = null;

    try {
        result = responseText
            ? JSON.parse(responseText)
            : null;
    } catch {
        result = responseText;
    }

    if (response.status === 403) {
        throw new Error(
            "Je hebt geen toestemming om deze actie uit te voeren."
        );
    }

    if (!response.ok) {
        const message =
            typeof result === "string"
                ? result
                : result?.detail ||
                  result?.title ||
                  result?.message ||
                  responseText ||
                  `API-fout (${response.status})`;

        throw new Error(message);
    }

    return response.status === 204
        ? null
        : result;
}

function permissionValue(permission) {
    if (typeof permission === "string") {
        return permission;
    }

    return (
        permission?.permissionCode ??
        permission?.PermissionCode ??
        permission?.permissionNaam ??
        permission?.PermissionNaam ??
        permission?.naam ??
        permission?.Naam ??
        permission?.name ??
        permission?.Name ??
        permission?.code ??
        permission?.Code ??
        ""
    );
}

async function loadPermissions() {
    const profile =
        await apiRequest(`${API_BASE_URL}/me`);

    const permissions =
        profile?.permissions ??
        profile?.Permissions ??
        profile?.permissionCodes ??
        profile?.PermissionCodes ??
        [];

    const permissionSet = new Set(
        Array.isArray(permissions)
            ? permissions
                .map(permissionValue)
                .filter(Boolean)
                .map(permission =>
                    String(permission)
                        .trim()
                        .toUpperCase()
                )
            : []
    );

    canEditNews =
        permissionSet.has(
            "NIEUWSBERICHTEN_AANPASSEN"
        );

    canEditSponsors =
        permissionSet.has(
            "SPONSOREN_AANPASSEN"
        );

    canEditContactgegevens =
        permissionSet.has(
            "CONTACTGEGEVENS_ORGANISATIE_AANPASSEN"
        );

    console.log(
        "Ingelogde permissions:",
        [...permissionSet]
    );
}

function hideElement(element, shouldHide) {
    if (!element) {
        return;
    }

    element.hidden = shouldHide;
    element.disabled = shouldHide;
    element.style.display =
        shouldHide ? "none" : "";
}

function applyPermissions() {
    const newPostButton =
        document.querySelector(
            'a[href="communicatiebeheerNieuwePost.html"]'
        );

    hideElement(
        newPostButton,
        !canEditNews
    );

    const sponsorAddButton =
        document.querySelector(
            "#sponsor-toevoegen"
        );

    hideElement(
        sponsorAddButton,
        !canEditSponsors
    );

    const contactForm =
        document.querySelector(
            "#contactgegevens-formulier"
        );

    if (contactForm) {
        contactForm.querySelectorAll(
            "input, textarea"
        ).forEach(field => {
            field.disabled =
                !canEditContactgegevens;
        });

        const saveButton =
            contactForm.querySelector(
                ".contactgegevens-save-button"
            );

        hideElement(
            saveButton,
            !canEditContactgegevens
        );
    }
}

function nieuwsId(item) {
    return item?.nieuwsberichtId ??
        item?.id ??
        "";
}

function nieuwsTitel(item) {
    return item?.nieuwsTitel ??
        item?.titel ??
        "Zonder titel";
}

function nieuwsBeschrijving(item) {
    return String(
        item?.beschrijving ??
        item?.Beschrijving ??
        "Lees meer over dit nieuwsbericht."
    ).trim();
}

function nieuwsAfbeelding(item) {
    const value =
        item?.thumbnailImage ??
        item?.afbeelding ??
        "";

    if (!value) {
        return "../../Images/schoolkids.png";
    }

    if (/^(https?:|data:image\/)/i.test(value)) {
        return value;
    }

    const marker = "Images/";
    const markerIndex = value.indexOf(marker);

    if (markerIndex >= 0) {
        const file =
            value.slice(markerIndex + marker.length);

        return `../../Images/${file
            .split("/")
            .map(encodeURIComponent)
            .join("/")}`;
    }

    return value.startsWith("/")
        ? value
        : `../../${value
            .split("/")
            .map(encodeURIComponent)
            .join("/")}`;
}

function formatNieuwsDatum(value) {
    if (!value) {
        return "";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toLocaleDateString(
        "nl-NL",
        {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        }
    );
}

function postTemplate(item) {
    const id =
        encodeURIComponent(nieuwsId(item));

    const title =
        nieuwsTitel(item);

    const date =
        formatNieuwsDatum(
            item.publicatieDatum
        );

    return `
        <article class="card post">
            <div class="post-image">
                <img
                    class="newsCover"
                    src="${escapeHtml(
                        nieuwsAfbeelding(item)
                    )}"
                    alt="${escapeHtml(title)}"
                    loading="lazy">
            </div>

            ${
                date
                    ? `
                        <span class="tag">
                            ${escapeHtml(date)}
                        </span>
                    `
                    : ""
            }

            <h2>
                ${escapeHtml(title)}
            </h2>

            <p>
                ${escapeHtml(
                    nieuwsBeschrijving(item)
                )}
            </p>

            <a
                class="read-more"
                href="communicatieBeheerEditPost.html?artikel=${id}">

                Lees meer
                <span aria-hidden="true">→</span>
            </a>
        </article>
    `;
}

async function getJson(url) {
    return apiRequest(url, {
        headers: {
            Accept: "application/json"
        },
        cache: "no-store"
    });
}

async function loadPosts() {
    const list =
        document.querySelector(".post-list");

    if (!list) {
        return;
    }

    list.innerHTML =
        "<p>Nieuwsberichten laden…</p>";

    try {
        const data =
            await getJson(NIEUWSBERICHTEN_URL);

        const posts =
            Array.isArray(data)
                ? data
                : [];

        posts.sort((a, b) =>
            new Date(
                b.publicatieDatum ?? 0
            ) -
            new Date(
                a.publicatieDatum ?? 0
            )
        );

        list.innerHTML =
            posts.length
                ? posts.map(postTemplate).join("")
                : "<p>Er zijn nog geen nieuwsberichten.</p>";
    } catch (error) {
        console.error(
            "Nieuwsberichten laden mislukt:",
            error
        );

        list.innerHTML = `
            <p class="load-error">
                Nieuwsberichten konden niet worden geladen.
            </p>
        `;
    }
}

function websiteAdres(value) {
    if (!value) {
        return "";
    }

    try {
        const url = new URL(value);

        return [
            "http:",
            "https:"
        ].includes(url.protocol)
            ? url.href
            : "";
    } catch {
        return "";
    }
}

function sponsorId(sponsor) {
    return sponsor?.sponsorId ??
        sponsor?.id ??
        null;
}

function sponsorNaam(sponsor) {
    return sponsor?.sponsorNaam ??
        sponsor?.naam ??
        "Naamloze sponsor";
}

function sponsorLogo(sponsor) {
    return sponsor?.logoUrl ??
        sponsor?.logo ??
        "";
}

function sponsorWebsite(sponsor) {
    return sponsor?.websiteUrl ??
        sponsor?.website ??
        "";
}

async function loadSponsors() {
    const data =
        await getJson(SPONSOREN_URL);

    return Array.isArray(data)
        ? data
        : [];
}

async function saveSponsor(
    existing,
    values
) {
    const id =
        sponsorId(existing);

    const payload = {
        sponsorNaam: values.naam,
        beschrijving: values.beschrijving,
        logoUrl: values.logo,
        websiteUrl: values.website
    };

    await apiRequest(
        id
            ? `${SPONSOREN_URL}/${id}`
            : SPONSOREN_URL,
        {
            method: id
                ? "PUT"
                : "POST",

            body: JSON.stringify(payload)
        }
    );
}

async function deleteSponsor(sponsor) {
    const id =
        sponsorId(sponsor);

    if (!id) {
        throw new Error(
            "De sponsor heeft geen geldig ID."
        );
    }

    await apiRequest(
        `${SPONSOREN_URL}/${id}`,
        {
            method: "DELETE"
        }
    );
}

function renderSponsor(element, sponsor) {
    element.replaceChildren();

    const logo =
        document.createElement("img");

    logo.alt =
        `${sponsorNaam(sponsor)} logo`;

    logo.src =
        sponsorLogo(sponsor);

    logo.hidden =
        !logo.src;

    const info =
        document.createElement("div");

    info.className =
        "sponsor-info";

    const title =
        document.createElement("h3");

    title.textContent =
        sponsorNaam(sponsor);

    const description =
        document.createElement("p");

    description.textContent =
        sponsor.beschrijving ||
        "Sponsor";

    info.append(
        title,
        description
    );

    element.append(
        logo,
        info
    );
}

async function initialiseerSponsorbeheer() {
    const list =
        document.querySelector(
            "#sponsor-lijst"
        );

    const status =
        document.querySelector(
            "#sponsor-status"
        );

    const addButton =
        document.querySelector(
            "#sponsor-toevoegen"
        );

    const dialog =
        document.querySelector(
            "#sponsor-dialog"
        );

    const form =
        document.querySelector(
            "#sponsor-formulier"
        );

    if (
        !list ||
        !status ||
        !addButton ||
        !dialog ||
        !form
    ) {
        return;
    }

    const name =
        form.elements.naam;

    const description =
        form.elements.beschrijving;

    const website =
        form.elements.website;

    const logoInput =
        form.elements.logo;

    const submit =
        form.querySelector(
            '[type="submit"]'
        );

    const error =
        document.querySelector(
            "#sponsor-fout"
        );

    const preview =
        document.querySelector(
            "#logo-voorbeeld"
        );

    const previewImage =
        preview?.querySelector("img");

    let editing = null;
    let selectedLogo = "";

    const readImage =
        file =>
            new Promise(
                (resolve, reject) => {
                    const reader =
                        new FileReader();

                    reader.onload =
                        () => resolve(
                            reader.result
                        );

                    reader.onerror =
                        () => reject(
                            reader.error
                        );

                    reader.readAsDataURL(file);
                }
            );

    function updatePreview() {
        if (!preview || !previewImage) {
            return;
        }

        preview.hidden =
            !selectedLogo;

        previewImage.hidden =
            !selectedLogo;

        if (selectedLogo) {
            previewImage.src =
                selectedLogo;
        }
    }

    function openForm(sponsor = null) {
        if (!canEditSponsors) {
            return;
        }

        editing =
            sponsor;

        form.reset();

        selectedLogo =
            sponsorLogo(
                sponsor ?? {}
            );

        name.value =
            sponsor
                ? sponsorNaam(sponsor)
                : "";

        description.value =
            sponsor?.beschrijving ??
            "";

        website.value =
            sponsorWebsite(
                sponsor ?? {}
            );

        error.textContent =
            "";

        document.querySelector(
            "#sponsor-formuliertitel"
        ).textContent =
            sponsor
                ? "Sponsor bewerken"
                : "Sponsor toevoegen";

        updatePreview();

        dialog.showModal();
        name.focus();
    }

    async function renderList() {
        const sponsors =
            await loadSponsors();

        const rows =
            sponsors.map(sponsor => {
                const row =
                    document.createElement("li");

                renderSponsor(
                    row,
                    sponsor
                );

                if (canEditSponsors) {
                    const edit =
                        document.createElement(
                            "button"
                        );

                    edit.type =
                        "button";

                    edit.className =
                        "secondary-button";

                    edit.textContent =
                        "Bewerken";

                    edit.addEventListener(
                        "click",
                        () => openForm(sponsor)
                    );

                    const remove =
                        document.createElement(
                            "button"
                        );

                    remove.type =
                        "button";

                    remove.className =
                        "secondary-button verwijderen";

                    remove.textContent =
                        "Verwijderen";

                    remove.addEventListener(
                        "click",
                        async () => {
                            if (
                                !confirm(
                                    `Wil je ${
                                        sponsorNaam(
                                            sponsor
                                        )
                                    } verwijderen?`
                                )
                            ) {
                                return;
                            }

                            try {
                                await deleteSponsor(
                                    sponsor
                                );

                                status.textContent =
                                    "Sponsor verwijderd.";

                                await renderList();
                            } catch (error) {
                                status.textContent =
                                    error.message;
                            }
                        }
                    );

                    row.append(
                        edit,
                        remove
                    );
                }

                return row;
            });

        list.replaceChildren(...rows);

        if (!rows.length) {
            list.innerHTML =
                "<li>Er zijn nog geen sponsoren.</li>";
        }
    }

    logoInput?.addEventListener(
        "change",
        async () => {
            const file =
                logoInput.files?.[0];

            if (!file) {
                return;
            }

            const allowedTypes = [
                "image/png",
                "image/jpeg",
                "image/webp"
            ];

            if (!allowedTypes.includes(file.type)) {
                error.textContent =
                    "Kies een PNG-, JPG- of WebP-afbeelding.";

                logoInput.value =
                    "";

                return;
            }

            selectedLogo =
                await readImage(file);

            updatePreview();
        }
    );

    document.querySelector(
        "#logo-wissen"
    )?.addEventListener(
        "click",
        () => {
            selectedLogo =
                "";

            logoInput.value =
                "";

            updatePreview();
        }
    );

    addButton.addEventListener(
        "click",
        () => openForm()
    );

    document.querySelector(
        "#sponsor-annuleren"
    )?.addEventListener(
        "click",
        () => dialog.close()
    );

    form.addEventListener(
        "submit",
        async event => {
            event.preventDefault();

            if (!canEditSponsors) {
                return;
            }

            if (!form.reportValidity()) {
                return;
            }

            const validWebsite =
                websiteAdres(
                    website.value.trim()
                );

            if (
                website.value.trim() &&
                !validWebsite
            ) {
                website.setCustomValidity(
                    "Gebruik een URL met http:// of https://."
                );

                website.reportValidity();
                return;
            }

            website.setCustomValidity("");
            submit.disabled = true;

            try {
                await saveSponsor(
                    editing,
                    {
                        naam:
                            name.value.trim(),

                        beschrijving:
                            description.value.trim(),

                        website:
                            validWebsite,

                        logo:
                            selectedLogo
                    }
                );

                dialog.close();

                status.textContent =
                    editing
                        ? "Sponsor bijgewerkt."
                        : "Sponsor toegevoegd.";

                await renderList();
            } catch (saveError) {
                error.textContent =
                    saveError.message;
            } finally {
                submit.disabled =
                    false;
            }
        }
    );

    try {
        await renderList();
    } catch (error) {
        status.textContent =
            error.message;

        list.innerHTML = `
            <li class="load-error">
                ${escapeHtml(error.message)}
            </li>
        `;
    }
}

function normaliseerContactgegevens(data) {
    return Array.isArray(data)
        ? data[0] ?? null
        : data;
}

async function laadContactgegevens() {
    const data =
        await getJson(
            CONTACTGEGEVENS_URL
        );

    return normaliseerContactgegevens(
        data
    );
}

async function slaContactgegevensOp(
    id,
    values
) {
    const payload = {
        emailadres:
            values.emailadres.trim(),

        telefoonnummer:
            values.telefoonnummer.trim(),

        beschikbaarheid:
            values.beschikbaarheid.trim()
    };

    return apiRequest(
        id
            ? `${CONTACTGEGEVENS_URL}/${id}`
            : CONTACTGEGEVENS_URL,
        {
            method: id
                ? "PUT"
                : "POST",

            body: JSON.stringify(payload)
        }
    ).then(result =>
        result ?? payload
    );
}

async function initialiseerContactgegevens() {
    const form =
        document.querySelector(
            "#contactgegevens-formulier"
        );

    if (!form) {
        return;
    }

    const email =
        form.elements.emailadres;

    const phone =
        form.elements.telefoonnummer;

    const availability =
        form.elements.beschikbaarheid;

    const status =
        document.querySelector(
            "#contactgegevens-status"
        );

    const submit =
        form.querySelector(
            '[type="submit"]'
        );

    let id = null;

    try {
        const data =
            await laadContactgegevens();

        if (data) {
            id =
                data.contactgegevensId ??
                data.id ??
                null;

            email.value =
                data.emailadres ??
                "";

            phone.value =
                data.telefoonnummer ??
                "";

            availability.value =
                data.beschikbaarheid ??
                "";
        }
    } catch (error) {
        console.error(
            "Contactgegevens laden mislukt:",
            error
        );

        status.textContent =
            error.message;

        status.className =
            "contactgegevens-status error";
    }

    form.addEventListener(
        "submit",
        async event => {
            event.preventDefault();

            if (!canEditContactgegevens) {
                return;
            }

            if (!form.reportValidity()) {
                return;
            }

            submit.disabled =
                true;

            status.textContent =
                "Contactgegevens opslaan...";

            status.className =
                "contactgegevens-status";

            try {
                const saved =
                    await slaContactgegevensOp(
                        id,
                        {
                            emailadres:
                                email.value,

                            telefoonnummer:
                                phone.value,

                            beschikbaarheid:
                                availability.value
                        }
                    );

                id =
                    saved?.contactgegevensId ??
                    saved?.id ??
                    id;

                status.textContent =
                    "Contactgegevens opgeslagen.";
            } catch (error) {
                console.error(
                    "Contactgegevens opslaan mislukt:",
                    error
                );

                status.textContent =
                    error.message;

                status.className =
                    "contactgegevens-status error";
            } finally {
                submit.disabled =
                    false;
            }
        }
    );
}

async function initialisePage() {
    try {
        await loadPermissions();

        applyPermissions();

        await Promise.all([
            loadPosts(),
            initialiseerSponsorbeheer(),
            initialiseerContactgegevens()
        ]);

        applyPermissions();
    } catch (error) {
        console.error(
            "Communicatiebeheer laden mislukt:",
            error
        );
    }
}

document.addEventListener(
    "DOMContentLoaded",
    initialisePage
);