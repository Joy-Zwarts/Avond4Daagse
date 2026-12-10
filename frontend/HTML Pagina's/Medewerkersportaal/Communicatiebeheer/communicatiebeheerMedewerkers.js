const POSTS_KEY = "avond4daagse-communicatieberichten";
const POSTS_JSON_URL = "./communicatieberichten.json";
const API_BASE_URL = "http://localhost:8080/api";
const SPONSOREN_URL = `${API_BASE_URL}/Sponsoren`;
const CONTACTGEGEVENS_URL = `${API_BASE_URL}/ContactgegevensOrganisatie`;

const escapeHtml = (value = "") => String(value).replace(/[&<>'"]/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;"
}[character]));

function getSavedPosts() {
    try {
        const saved = JSON.parse(localStorage.getItem(POSTS_KEY) || "[]");
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

function mergePosts(jsonPosts) {
    const savedPosts = getSavedPosts();
    const savedById = new Map(savedPosts.map(post => [String(post.id), post]));

    return jsonPosts
        .map(post => savedById.get(String(post.id)) || post)
        .concat(savedPosts.filter(saved =>
            !jsonPosts.some(post => String(post.id) === String(saved.id))
        ));
}

function postTemplate(post) {
    const id = encodeURIComponent(post.id || crypto.randomUUID());
    const image = escapeHtml(post.afbeelding || "../../Images/schoolkids.png");
    const alt = escapeHtml(post.alt || post.titel || "Nieuwsbericht");

    return `
        <article class="card post">
            <div class="post-image">
                <img class="newsCover" src="${image}" alt="${alt}">
            </div>
            <h2>${escapeHtml(post.titel || "Zonder titel")}</h2>
            <p>${escapeHtml(post.beschrijving || "")}</p>
            <a class="read-more" href="communicatieBeheerEditPost.html?artikel=${id}">
                Lees meer <span aria-hidden="true">→</span>
            </a>
        </article>`;
}

async function loadPosts() {
    const list = document.querySelector(".post-list");
    if (!list) return;

    try {
        const response = await fetch(POSTS_JSON_URL, { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const jsonPosts = await response.json();
        const posts = mergePosts(Array.isArray(jsonPosts) ? jsonPosts : []);

        list.innerHTML = posts.length
            ? posts.map(postTemplate).join("")
            : "<p>Er zijn nog geen nieuwsberichten.</p>";
    } catch (error) {
        const posts = getSavedPosts();

        list.innerHTML = posts.length
            ? posts.map(postTemplate).join("")
            : `<p class="load-error">
                De nieuwsberichten konden niet worden geladen. Open deze pagina via een lokale webserver.
               </p>`;

        console.error("Fout bij laden van communicatieberichten.json:", error);
    }
}

function websiteAdres(website) {
    if (!website) return "";

    try {
        const url = new URL(website);
        return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch {
        return null;
    }
}

function logoAdres(logo) {
    return logo || "";
}

function sponsorNaam(sponsor) {
    return sponsor.sponsorNaam || sponsor.naam || "Naamloze sponsor";
}

function sponsorLogo(sponsor) {
    return sponsor.logoUrl || sponsor.logo || "";
}

function sponsorWebsite(sponsor) {
    return sponsor.websiteUrl || sponsor.website || "";
}

function toonSponsor(element, sponsor) {
    element.replaceChildren();

    const logo = document.createElement("img");
    logo.alt = `${sponsorNaam(sponsor)} logo`;
    logo.src = sponsorLogo(sponsor);
    logo.hidden = !logo.src;

    const informatie = document.createElement("div");
    informatie.className = "sponsor-info";

    const titel = document.createElement("h3");
    titel.textContent = sponsorNaam(sponsor);

    const beschrijving = document.createElement("p");
    beschrijving.textContent = sponsor.beschrijving || "Sponsor";

    informatie.append(titel, beschrijving);

    const website = sponsorWebsite(sponsor);
    if (website) {
        const link = document.createElement("a");
        link.href = website;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Website bekijken";
        informatie.appendChild(link);
    }

    element.append(logo, informatie);
}

async function laadSponsoren() {
    const response = await fetch(SPONSOREN_URL, {
        headers: { Accept: "application/json" },
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(`Sponsoren konden niet worden geladen (${response.status}).`);
    }

    return response.json();
}

async function wijzigSponsor(bestaandeSponsor, nieuweSponsor) {
    if (nieuweSponsor === null) {
        const sponsorId = bestaandeSponsor?.sponsorId ?? bestaandeSponsor?.id;

        if (!sponsorId) {
            throw new Error("De sponsor heeft geen geldig ID.");
        }

        const response = await fetch(
            `${SPONSOREN_URL}/${encodeURIComponent(sponsorId)}`,
            { method: "DELETE" }
        );

        if (!response.ok) {
            throw new Error("De sponsor kon niet worden verwijderd.");
        }

        return;
    }

    const payload = {
        sponsorNaam: nieuweSponsor.naam,
        beschrijving: nieuweSponsor.beschrijving || "",
        logoUrl: nieuweSponsor.logo || "",
        websiteUrl: nieuweSponsor.website || ""
    };

    const sponsorId = bestaandeSponsor?.sponsorId ?? bestaandeSponsor?.id;
    const isUpdate = Boolean(sponsorId);
    const response = await fetch(
        isUpdate
            ? `${SPONSOREN_URL}/${encodeURIComponent(sponsorId)}`
            : SPONSOREN_URL,
        {
            method: isUpdate ? "PUT" : "POST",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        }
    );

    if (!response.ok) {
        const message = await response.text();
        throw new Error(message || "De sponsor kon niet worden opgeslagen.");
    }

    return response.json();
}

function opslagfout(error) {
    if (error?.name === "QuotaExceededError") {
        return "De browseropslag is vol. Probeer een kleiner logo.";
    }

    return error?.message ||
        "De wijziging kon niet worden opgeslagen. Controleer de browseropslag.";
}

async function initialiseerSponsorbeheer() {
    const lijst = document.querySelector("#sponsor-lijst");
    const status = document.querySelector("#sponsor-status");
    const toevoegen = document.querySelector("#sponsor-toevoegen");
    const dialog = document.querySelector("#sponsor-dialog");
    const formulier = document.querySelector("#sponsor-formulier");

    if (!lijst || !status || !toevoegen || !dialog || !formulier) return;

    const naam = formulier.elements.naam;
    const beschrijving = formulier.elements.beschrijving;
    const website = formulier.elements.website;
    const logo = formulier.elements.logo;
    const opslaan = formulier.querySelector('[type="submit"]');
    const fout = document.querySelector("#sponsor-fout");
    const voorbeeld = document.querySelector("#logo-voorbeeld");
    const afbeelding = voorbeeld?.querySelector("img");

    let bewerkteSponsor = null;
    let gekozenLogo = "";
    let bezigMetOpslaan = false;

    function toonLogo() {
        if (!voorbeeld || !afbeelding) return;

        const heeftBestand = Boolean(logo.files?.length);
        voorbeeld.hidden = !gekozenLogo && !heeftBestand;
        afbeelding.hidden = !gekozenLogo;

        if (gekozenLogo) {
            afbeelding.src = logoAdres(gekozenLogo);
        } else {
            afbeelding.removeAttribute("src");
        }
    }

    function openFormulier(sponsor) {
        formulier.reset();
        bewerkteSponsor = sponsor;
        gekozenLogo = sponsorLogo(sponsor || {});

        naam.value = sponsorNaam(sponsor || {});
        beschrijving.value = sponsor?.beschrijving || "";
        website.value = sponsorWebsite(sponsor || {});

        [naam, website, logo].forEach(veld => veld.setCustomValidity(""));
        fout.textContent = "";
        opslaan.disabled = false;

        document.querySelector("#sponsor-formuliertitel").textContent =
            sponsor ? "Sponsor bewerken" : "Sponsor toevoegen";

        toonLogo();
        dialog.showModal();
        naam.focus();
    }

    function leesAfbeelding(bestand) {
        return new Promise((resolve, reject) => {
            const lezer = new FileReader();
            lezer.onload = () => resolve(lezer.result);
            lezer.onerror = () => reject(lezer.error);
            lezer.readAsDataURL(bestand);
        });
    }

    async function verwerkLogo() {
        const bestand = logo.files[0];
        logo.setCustomValidity("");
        fout.textContent = "";

        if (!bestand) {
            toonLogo();
            return;
        }

        opslaan.disabled = true;

        try {
            const toegestaneTypes = [
                "image/png",
                "image/jpeg",
                "image/webp"
            ];

            if (!toegestaneTypes.includes(bestand.type)) {
                throw new Error(
                    "Kies een leesbare PNG-, JPG- of WebP-afbeelding."
                );
            }

            const bron = await leesAfbeelding(bestand);
            const controle = new Image();
            controle.src = bron;
            await controle.decode();

            if (logo.files[0] === bestand) {
                gekozenLogo = bron;
            }
        } catch (error) {
            if (logo.files[0] === bestand) {
                fout.textContent = error.message;
                logo.setCustomValidity(error.message);
            }
        } finally {
            if (logo.files[0] === bestand) {
                opslaan.disabled = false;
                toonLogo();
            }
        }
    }

    function toonLijst(sponsoren) {
        const rijen = sponsoren.map(sponsor => {
            const rij = document.createElement("li");
            toonSponsor(rij, sponsor);

            const bewerk = document.createElement("button");
            bewerk.type = "button";
            bewerk.className = "secondary-button";
            bewerk.textContent = "Bewerken";
            bewerk.addEventListener("click", () => openFormulier(sponsor));

            const wis = document.createElement("button");
            wis.type = "button";
            wis.className = "secondary-button verwijderen";
            wis.textContent = "Verwijderen";
            wis.addEventListener("click", async () => {
                if (!window.confirm(
                    `Wil je ${sponsor.naam} verwijderen van beide homepages?`
                )) return;

                try {
                    await wijzigSponsor(sponsor, null);
                    status.textContent = `${sponsorNaam(sponsor)} is verwijderd.`;
                    toonLijst(await laadSponsoren());
                    toevoegen.focus();
                } catch (error) {
                    status.textContent = opslagfout(error);
                }
            });

            rij.append(bewerk, wis);
            return rij;
        });

        lijst.replaceChildren(...rijen);

        if (rijen.length === 0) {
            const leeg = document.createElement("li");
            leeg.textContent = "Er zijn nog geen sponsoren.";
            lijst.appendChild(leeg);
        }
    }

    logo.addEventListener("change", verwerkLogo);

    document.querySelector("#logo-wissen")?.addEventListener("click", () => {
        gekozenLogo = "";
        logo.value = "";
        logo.setCustomValidity("");
        fout.textContent = "";
        opslaan.disabled = false;
        toonLogo();
    });

    toevoegen.addEventListener("click", () => openFormulier(null));

    document.querySelector("#sponsor-annuleren")?.addEventListener("click", () => {
        if (!bezigMetOpslaan) dialog.close();
    });

    dialog.addEventListener("cancel", event => {
        if (bezigMetOpslaan) event.preventDefault();
    });

    naam.addEventListener("input", () => naam.setCustomValidity(""));
    website.addEventListener("input", () => website.setCustomValidity(""));

    formulier.addEventListener("submit", async event => {
        event.preventDefault();
        if (opslaan.disabled || bezigMetOpslaan) return;

        const adres = websiteAdres(website.value.trim());

        if (!naam.value.trim()) {
            naam.setCustomValidity("Vul de naam van de sponsor in.");
        }

        if (website.value && !adres) {
            website.setCustomValidity(
                "Gebruik een website met https:// of http://."
            );
        }

        if (!formulier.reportValidity()) return;

        bezigMetOpslaan = true;
        opslaan.disabled = true;

        try {
            await wijzigSponsor(bewerkteSponsor, {
                naam: naam.value.trim(),
                beschrijving: beschrijving.value.trim(),
                website: adres,
                logo: gekozenLogo
            });

            status.textContent = bewerkteSponsor
                ? "Sponsor bijgewerkt."
                : "Sponsor toegevoegd.";

            dialog.close();
            toonLijst(await laadSponsoren());
        } catch (error) {
            fout.textContent = opslagfout(error);
        } finally {
            bezigMetOpslaan = false;
            opslaan.disabled = false;
        }
    });

    try {
        const sponsoren = await laadSponsoren();
        toonLijst(sponsoren);
    } catch (error) {
        status.textContent = error.message;

        lijst.innerHTML = `
            <li class="load-error">
                ${escapeHtml(error.message)}
            </li>
        `;
    }
}

async function laadContactgegevens() {
    const response = await fetch(CONTACTGEGEVENS_URL, {
        headers: { Accept: "application/json" },
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(`Contactgegevens konden niet worden geladen (${response.status}).`);
    }

    const data = await response.json();
    return Array.isArray(data) ? data[0] ?? null : data;
}

async function slaContactgegevensOp(contactgegevens, contactgegevensId) {
    const payload = {
        emailadres: contactgegevens.emailadres.trim(),
        telefoonnummer: contactgegevens.telefoonnummer.trim(),
        beschikbaarheid: contactgegevens.beschikbaarheid.trim()
    };

    const isUpdate = Boolean(contactgegevensId);
    const response = await fetch(
        isUpdate
            ? `${CONTACTGEGEVENS_URL}/${encodeURIComponent(contactgegevensId)}`
            : CONTACTGEGEVENS_URL,
        {
            method: isUpdate ? "PUT" : "POST",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        }
    );

    if (!response.ok) {
        const message = await response.text();
        throw new Error(message || "Contactgegevens konden niet worden opgeslagen.");
    }

    return response.status === 204 ? payload : response.json();
}

async function initialiseerContactgegevens() {
    const formulier = document.querySelector("#contactgegevens-formulier");
    if (!formulier) return;

    const email = formulier.elements.emailadres;
    const telefoon = formulier.elements.telefoonnummer;
    const beschikbaarheid = formulier.elements.beschikbaarheid;
    const status = document.querySelector("#contactgegevens-status");
    const opslaan = formulier.querySelector('[type="submit"]');

    let contactgegevensId = null;

    try {
        const contactgegevens = await laadContactgegevens();

        if (contactgegevens) {
            contactgegevensId = contactgegevens.contactgegevensId ?? contactgegevens.id ?? null;
            email.value = contactgegevens.emailadres ?? "";
            telefoon.value = contactgegevens.telefoonnummer ?? "";
            beschikbaarheid.value = contactgegevens.beschikbaarheid ?? "";
        }
    } catch (error) {
        console.error("Contactgegevens laden mislukt:", error);
        status.textContent = error.message;
        status.className = "contactgegevens-status error";
    }

    formulier.addEventListener("submit", async event => {
        event.preventDefault();
        if (!formulier.reportValidity()) return;

        opslaan.disabled = true;
        status.textContent = "Contactgegevens opslaan...";
        status.className = "contactgegevens-status";

        try {
            const saved = await slaContactgegevensOp(
                {
                    emailadres: email.value,
                    telefoonnummer: telefoon.value,
                    beschikbaarheid: beschikbaarheid.value
                },
                contactgegevensId
            );

            contactgegevensId = saved?.contactgegevensId ?? saved?.id ?? contactgegevensId;
            status.textContent = "Contactgegevens opgeslagen.";
        } catch (error) {
            console.error("Contactgegevens opslaan mislukt:", error);
            status.textContent = error.message;
            status.className = "contactgegevens-status error";
        } finally {
            opslaan.disabled = false;
        }
    });
}

document.addEventListener("DOMContentLoaded", () => {
    loadPosts();
    initialiseerSponsorbeheer();
    initialiseerContactgegevens();
});