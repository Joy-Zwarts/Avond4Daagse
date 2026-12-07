import { volgSponsoren } from "./sponsorOpslag.js";

export function websiteAdres(waarde) {
    try {
        const url = new URL(waarde);
        return ["https:", "http:"].includes(url.protocol) ? url.href : "";
    } catch {
        return "";
    }
}

export function logoAdres(logo) {
    if (!logo || logo.startsWith("data:image/")) return logo;
    return new URL("../Images/" + encodeURIComponent(logo), import.meta.url).href;
}

export function toonSponsor(element, sponsor) {
    if (sponsor.logo) {
        const kader = document.createElement("span");
        kader.className = "sponsorLogo";
        const img = document.createElement("img");
        img.alt = "";
        img.src = logoAdres(sponsor.logo);
        kader.append(img);
        element.append(kader);
    }

    const info = document.createElement("div");
    info.className = "sponsor-info";
    const naam = document.createElement("h3");
    naam.textContent = sponsor.naam;
    info.append(naam);
    if (sponsor.beschrijving) {
        const tekst = document.createElement("p");
        tekst.textContent = sponsor.beschrijving;
        info.append(tekst);
    }
    const adres = websiteAdres(sponsor.website);
    if (adres) {
        const link = document.createElement("a");
        link.href = adres;
        link.textContent = "Website van " + sponsor.naam;
        info.append(link);
    }
    element.append(info);
}

const raster = document.querySelector("#sponsoren .sponsorGrid");
if (raster) {
    volgSponsoren(sponsoren => {
        const kaarten = sponsoren.map(sponsor => {
            const kaart = document.createElement("article");
            kaart.className = "sponsorCard";
            toonSponsor(kaart, sponsor);
            return kaart;
        });
        raster.replaceChildren(...kaarten);
        if (!kaarten.length) raster.textContent = "Er zijn momenteel geen sponsoren.";
    }, melding => { raster.textContent = melding; });
}
