const API_BASE_URL = "http://localhost:8080/api";
const NIEUWSBERICHTEN_URL = `${API_BASE_URL}/Nieuwsberichten`;
const SPONSOREN_URL = `${API_BASE_URL}/Sponsoren`;
const CONTACTGEGEVENS_URL = `${API_BASE_URL}/ContactgegevensOrganisatie`;

function escapeHtml(value = "") {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function nieuwsId(item) {
    return item.nieuwsberichtId ?? item.id ?? "";
}

function nieuwsTitel(item) {
    return item.nieuwsTitel ?? item.titel ?? "Zonder titel";
}

function nieuwsBeschrijving(item) {
    return String(
        item.beschrijving ??
        item.Beschrijving ??
        "Lees meer over dit nieuwsbericht."
    ).trim();
}

function nieuwsAfbeelding(item) {
    const value = item.thumbnailImage ?? item.afbeelding ?? "";
    if (!value) return "../../Images/schoolkids.png";
    if (/^(https?:|data:image\/)/i.test(value)) return value;

    const marker = "Images/";
    const markerIndex = value.indexOf(marker);
    if (markerIndex >= 0) {
        const file = value.slice(markerIndex + marker.length);
        return `../../Images/${file.split("/").map(encodeURIComponent).join("/")}`;
    }

    return value.startsWith("/")
        ? value
        : `../../${value.split("/").map(encodeURIComponent).join("/")}`;
}

function formatNieuwsDatum(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("nl-NL", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
}

function postTemplate(item) {
    const id = encodeURIComponent(nieuwsId(item));
    const title = nieuwsTitel(item);
    const date = formatNieuwsDatum(item.publicatieDatum);

    return `
        <article class="card post">
            <div class="post-image">
                <img class="newsCover"
                     src="${escapeHtml(nieuwsAfbeelding(item))}"
                     alt="${escapeHtml(title)}"
                     loading="lazy">
            </div>
            ${date ? `<span class="tag">${escapeHtml(date)}</span>` : ""}
            <h2>${escapeHtml(title)}</h2>
            <p>${escapeHtml(nieuwsBeschrijving(item))}</p>
            <a class="read-more"
               href="communicatieBeheerEditPost.html?artikel=${id}">
                Lees meer <span aria-hidden="true">→</span>
            </a>
        </article>`;
}

async function getJson(url) {
    const response = await fetch(url, {
        headers: { Accept: "application/json" },
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(`${url} gaf status ${response.status}.`);
    }

    return response.status === 204 ? null : response.json();
}

async function loadPosts() {
    const list = document.querySelector(".post-list");
    if (!list) return;

    list.innerHTML = "<p>Nieuwsberichten laden…</p>";

    try {
        const data = await getJson(NIEUWSBERICHTEN_URL);
        const posts = Array.isArray(data) ? data : [];
        posts.sort((a, b) => new Date(b.publicatieDatum ?? 0) - new Date(a.publicatieDatum ?? 0));
        list.innerHTML = posts.length
            ? posts.map(postTemplate).join("")
            : "<p>Er zijn nog geen nieuwsberichten.</p>";
    } catch (error) {
        console.error("Nieuwsberichten laden mislukt:", error);
        list.innerHTML = `<p class="load-error">Nieuwsberichten konden niet worden geladen.</p>`;
    }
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

function sponsorId(sponsor) {
    return sponsor.sponsorId ?? sponsor.id ?? null;
}

function sponsorNaam(sponsor) {
    return sponsor.sponsorNaam ?? sponsor.naam ?? "Naamloze sponsor";
}

function sponsorLogo(sponsor) {
    return sponsor.logoUrl ?? sponsor.logo ?? "";
}

function sponsorWebsite(sponsor) {
    return sponsor.websiteUrl ?? sponsor.website ?? "";
}

function logoPreviewUrl(value) {
    if (!value) return "";
    if (/^(data:image\/|https?:\/\/)/i.test(value)) return value;
    return value;
}

function renderSponsor(element, sponsor) {
    element.replaceChildren();

    const logo = document.createElement("img");
    logo.alt = `${sponsorNaam(sponsor)} logo`;
    logo.src = logoPreviewUrl(sponsorLogo(sponsor));
    logo.hidden = !logo.src;

    const info = document.createElement("div");
    info.className = "sponsor-info";

    const title = document.createElement("h3");
    title.textContent = sponsorNaam(sponsor);

    const description = document.createElement("p");
    description.textContent = sponsor.beschrijving || "Sponsor";

    info.append(title, description);
    element.append(logo, info);
}

async function laadSponsoren() {
    const data = await getJson(SPONSOREN_URL);
    return Array.isArray(data) ? data : [];
}

async function saveSponsor(existing, values) {
    const id = sponsorId(existing);
    const payload = {
        sponsorNaam: values.naam,
        beschrijving: values.beschrijving,
        logoUrl: values.logo,
        websiteUrl: values.website
    };

    const response = await fetch(id ? `${SPONSOREN_URL}/${id}` : SPONSOREN_URL, {
        method: id ? "PUT" : "POST",
        headers: {
            Accept: "application/json",
            "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        throw new Error(await response.text() || "Sponsor kon niet worden opgeslagen.");
    }
}

async function deleteSponsor(sponsor) {
    const id = sponsorId(sponsor);
    if (!id) throw new Error("De sponsor heeft geen geldig ID.");

    const response = await fetch(`${SPONSOREN_URL}/${id}`, { method: "DELETE" });
    if (!response.ok) throw new Error("Sponsor kon niet worden verwijderd.");
}

async function initialiseerSponsorbeheer() {
    const list = document.querySelector("#sponsor-lijst");
    const status = document.querySelector("#sponsor-status");
    const addButton = document.querySelector("#sponsor-toevoegen");
    const dialog = document.querySelector("#sponsor-dialog");
    const form = document.querySelector("#sponsor-formulier");
    if (!list || !status || !addButton || !dialog || !form) return;

    const name = form.elements.naam;
    const description = form.elements.beschrijving;
    const website = form.elements.website;
    const logoInput = form.elements.logo;
    const submit = form.querySelector('[type="submit"]');
    const error = document.querySelector("#sponsor-fout");
    const preview = document.querySelector("#logo-voorbeeld");
    const previewImage = preview?.querySelector("img");
    let editing = null;
    let selectedLogo = "";

    const readImage = file => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });

    function updatePreview() {
        if (!preview || !previewImage) return;
        preview.hidden = !selectedLogo;
        previewImage.hidden = !selectedLogo;
        if (selectedLogo) previewImage.src = selectedLogo;
    }

    function openForm(sponsor = null) {
        editing = sponsor;
        form.reset();
        selectedLogo = sponsorLogo(sponsor ?? {});
        name.value = sponsor ? sponsorNaam(sponsor) : "";
        description.value = sponsor?.beschrijving ?? "";
        website.value = sponsorWebsite(sponsor ?? {});
        error.textContent = "";
        document.querySelector("#sponsor-formuliertitel").textContent = sponsor
            ? "Sponsor bewerken"
            : "Sponsor toevoegen";
        updatePreview();
        dialog.showModal();
        name.focus();
    }

    async function renderList() {
        const sponsors = await laadSponsoren();
        const rows = sponsors.map(sponsor => {
            const row = document.createElement("li");
            renderSponsor(row, sponsor);

            const edit = document.createElement("button");
            edit.type = "button";
            edit.className = "secondary-button";
            edit.textContent = "Bewerken";
            edit.addEventListener("click", () => openForm(sponsor));

            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "secondary-button verwijderen";
            remove.textContent = "Verwijderen";
            remove.addEventListener("click", async () => {
                if (!confirm(`Wil je ${sponsorNaam(sponsor)} verwijderen?`)) return;
                try {
                    await deleteSponsor(sponsor);
                    status.textContent = "Sponsor verwijderd.";
                    await renderList();
                } catch (error) {
                    status.textContent = error.message;
                }
            });

            row.append(edit, remove);
            return row;
        });

        list.replaceChildren(...rows);
        if (!rows.length) list.innerHTML = "<li>Er zijn nog geen sponsoren.</li>";
    }

    logoInput?.addEventListener("change", async () => {
        const file = logoInput.files?.[0];
        if (!file) return;
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
            error.textContent = "Kies een PNG-, JPG- of WebP-afbeelding.";
            logoInput.value = "";
            return;
        }
        selectedLogo = await readImage(file);
        updatePreview();
    });

    document.querySelector("#logo-wissen")?.addEventListener("click", () => {
        selectedLogo = "";
        logoInput.value = "";
        updatePreview();
    });

    addButton.addEventListener("click", () => openForm());
    document.querySelector("#sponsor-annuleren")?.addEventListener("click", () => dialog.close());

    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (!form.reportValidity()) return;

        const validWebsite = websiteAdres(website.value.trim());
        if (website.value.trim() && !validWebsite) {
            website.setCustomValidity("Gebruik een URL met http:// of https://.");
            website.reportValidity();
            return;
        }
        website.setCustomValidity("");
        submit.disabled = true;

        try {
            await saveSponsor(editing, {
                naam: name.value.trim(),
                beschrijving: description.value.trim(),
                website: validWebsite,
                logo: selectedLogo
            });
            dialog.close();
            status.textContent = editing ? "Sponsor bijgewerkt." : "Sponsor toegevoegd.";
            await renderList();
        } catch (saveError) {
            error.textContent = saveError.message;
        } finally {
            submit.disabled = false;
        }
    });

    try {
        await renderList();
    } catch (error) {
        status.textContent = error.message;
        list.innerHTML = `<li class="load-error">${escapeHtml(error.message)}</li>`;
    }
}

function normaliseerContactgegevens(data) {
    return Array.isArray(data) ? data[0] ?? null : data;
}

async function laadContactgegevens() {
    const data = await getJson(CONTACTGEGEVENS_URL);
    return normaliseerContactgegevens(data);
}

async function slaContactgegevensOp(id, values) {
    const payload = {
        emailadres: values.emailadres.trim(),
        telefoonnummer: values.telefoonnummer.trim(),
        beschikbaarheid: values.beschikbaarheid.trim()
    };

    const response = await fetch(id ? `${CONTACTGEGEVENS_URL}/${id}` : CONTACTGEGEVENS_URL, {
        method: id ? "PUT" : "POST",
        headers: {
            Accept: "application/json",
            "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error(await response.text() || "Contactgegevens konden niet worden opgeslagen.");
    return response.status === 204 ? payload : response.json();
}

async function initialiseerContactgegevens() {
    const form = document.querySelector("#contactgegevens-formulier");
    if (!form) return;

    const email = form.elements.emailadres;
    const phone = form.elements.telefoonnummer;
    const availability = form.elements.beschikbaarheid;
    const status = document.querySelector("#contactgegevens-status");
    const submit = form.querySelector('[type="submit"]');
    let id = null;

    try {
        const data = await laadContactgegevens();
        if (data) {
            id = data.contactgegevensId ?? data.id ?? null;
            email.value = data.emailadres ?? "";
            phone.value = data.telefoonnummer ?? "";
            availability.value = data.beschikbaarheid ?? "";
        }
    } catch (error) {
        console.error("Contactgegevens laden mislukt:", error);
        status.textContent = error.message;
        status.className = "contactgegevens-status error";
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        submit.disabled = true;
        status.textContent = "Contactgegevens opslaan...";
        status.className = "contactgegevens-status";

        try {
            const saved = await slaContactgegevensOp(id, {
                emailadres: email.value,
                telefoonnummer: phone.value,
                beschikbaarheid: availability.value
            });
            id = saved?.contactgegevensId ?? saved?.id ?? id;
            status.textContent = "Contactgegevens opgeslagen.";
        } catch (error) {
            console.error("Contactgegevens opslaan mislukt:", error);
            status.textContent = error.message;
            status.className = "contactgegevens-status error";
        } finally {
            submit.disabled = false;
        }
    });
}

document.addEventListener("DOMContentLoaded", () => {
    loadPosts();
    initialiseerSponsorbeheer();
    initialiseerContactgegevens();
});
