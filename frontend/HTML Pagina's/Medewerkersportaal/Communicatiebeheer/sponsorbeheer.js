import { volgSponsoren, wijzigSponsor } from "../../Sponsoren/sponsorOpslag.js";
import { logoAdres, toonSponsor, websiteAdres } from "../../Sponsoren/sponsorKaarten.js";

const lijst = document.querySelector("#sponsor-lijst");
const status = document.querySelector("#sponsor-status");
const toevoegen = document.querySelector("#sponsor-toevoegen");
const dialog = document.querySelector("#sponsor-dialog");
const formulier = document.querySelector("#sponsor-formulier");
const { naam, beschrijving, website, logo } = formulier.elements;
const opslaan = formulier.querySelector('[type="submit"]');
const fout = document.querySelector("#sponsor-fout");
const voorbeeld = document.querySelector("#logo-voorbeeld");
const afbeelding = voorbeeld.querySelector("img");
let bewerkteSponsor = null;
let gekozenLogo = "";
let bezigMetOpslaan = false;

function toonLogo() {
    voorbeeld.hidden = !gekozenLogo && !logo.files.length;
    afbeelding.hidden = !gekozenLogo;
    if (gekozenLogo) afbeelding.src = logoAdres(gekozenLogo);
    else afbeelding.removeAttribute("src");
}

function openFormulier(sponsor) {
    formulier.reset();
    bewerkteSponsor = sponsor;
    gekozenLogo = sponsor?.logo || "";
    naam.value = sponsor?.naam || "";
    beschrijving.value = sponsor?.beschrijving || "";
    website.value = sponsor?.website || "";
    for (const veld of [naam, website, logo]) veld.setCustomValidity("");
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

logo.addEventListener("change", async () => {
    const bestand = logo.files[0];
    logo.setCustomValidity("");
    fout.textContent = "";
    opslaan.disabled = Boolean(bestand);
    if (!bestand) {
        toonLogo();
        return;
    }
    try {
        if (!["image/png", "image/jpeg", "image/webp"].includes(bestand.type)) {
            throw new Error();
        }
        const bron = await leesAfbeelding(bestand);
        const controle = new Image();
        controle.src = bron;
        await controle.decode();
        if (logo.files[0] === bestand) gekozenLogo = bron;
    } catch {
        if (logo.files[0] === bestand) {
            fout.textContent = "Kies een leesbare PNG-, JPG- of WebP-afbeelding.";
            logo.setCustomValidity(fout.textContent);
        }
    } finally {
        if (logo.files[0] === bestand) {
            opslaan.disabled = false;
            toonLogo();
        }
    }
});

document.querySelector("#logo-wissen").addEventListener("click", () => {
    gekozenLogo = "";
    logo.value = "";
    logo.setCustomValidity("");
    fout.textContent = "";
    opslaan.disabled = false;
    toonLogo();
});

toevoegen.addEventListener("click", () => openFormulier(null));
document.querySelector("#sponsor-annuleren").addEventListener("click", () => {
    if (!bezigMetOpslaan) dialog.close();
});
dialog.addEventListener("cancel", event => {
    if (bezigMetOpslaan) event.preventDefault();
});
naam.addEventListener("input", () => naam.setCustomValidity(""));
website.addEventListener("input", () => website.setCustomValidity(""));

function opslagfout(error) {
    if (error?.name === "Error") return error.message;
    if (error?.name === "QuotaExceededError") {
        return "De browseropslag is vol. Probeer een kleiner logo.";
    }
    return "De wijziging kon niet worden opgeslagen. Controleer de browseropslag en probeer het opnieuw.";
}

formulier.addEventListener("submit", async event => {
    event.preventDefault();
    if (opslaan.disabled || bezigMetOpslaan) return;
    const adres = websiteAdres(website.value.trim());
    if (!naam.value.trim()) naam.setCustomValidity("Vul de naam van de sponsor in.");
    if (website.value && !adres) website.setCustomValidity("Gebruik een website met https:// of http://.");
    if (!formulier.reportValidity()) return;

    bezigMetOpslaan = true;
    opslaan.disabled = true;
    try {
        await wijzigSponsor(bewerkteSponsor, {
            naam: naam.value.trim(), beschrijving: beschrijving.value.trim(), website: adres, logo: gekozenLogo
        });
        status.textContent = bewerkteSponsor ? "Sponsor bijgewerkt." : "Sponsor toegevoegd.";
        dialog.close();
    } catch (error) {
        fout.textContent = opslagfout(error);
    } finally {
        bezigMetOpslaan = false;
        opslaan.disabled = false;
    }
});

async function verwijder(sponsor) {
    if (!window.confirm("Wil je " + sponsor.naam + " verwijderen van beide homepages?")) return;
    try {
        await wijzigSponsor(sponsor, null);
        status.textContent = sponsor.naam + " is verwijderd.";
        toevoegen.focus();
    } catch (error) {
        status.textContent = opslagfout(error);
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
        bewerk.setAttribute("aria-label", sponsor.naam + " bewerken");
        bewerk.addEventListener("click", () => openFormulier(sponsor));
        const wis = document.createElement("button");
        wis.type = "button";
        wis.className = "secondary-button verwijderen";
        wis.textContent = "Verwijderen";
        wis.setAttribute("aria-label", sponsor.naam + " verwijderen");
        wis.addEventListener("click", () => verwijder(sponsor));
        rij.append(bewerk, wis);
        return rij;
    });
    lijst.replaceChildren(...rijen);
    if (!rijen.length) {
        const leeg = document.createElement("li");
        leeg.textContent = "Er zijn nog geen sponsoren.";
        lijst.append(leeg);
    }
}

volgSponsoren(toonLijst, melding => { status.textContent = melding; });
