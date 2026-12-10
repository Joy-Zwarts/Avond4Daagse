const API_BASE_URL = "http://localhost:8080/api";
const CONTACTPAGINA_CONTACTGEGEVENS_URL = `${API_BASE_URL}/ContactgegevensOrganisatie`;

function normaliseerContactgegevens(data) {
    return Array.isArray(data) ? data[0] ?? null : data;
}

function waardeOfFallback(value, fallback = "Nog te bevestigen") {
    return String(value ?? "").trim() || fallback;
}

function maakEmailLink(element, emailadres) {
    if (!element) return;

    const waarde = waardeOfFallback(emailadres);
    element.replaceChildren();

    if (waarde === "Nog te bevestigen") {
        element.textContent = waarde;
        return;
    }

    const link = document.createElement("a");
    link.href = `mailto:${waarde}`;
    link.textContent = waarde;
    element.appendChild(link);
}

function maakTelefoonLink(element, telefoonnummer) {
    if (!element) return;

    const waarde = waardeOfFallback(telefoonnummer);
    element.replaceChildren();

    if (waarde === "Nog te bevestigen") {
        element.textContent = waarde;
        return;
    }

    const link = document.createElement("a");
    link.href = `tel:${waarde.replace(/[^+\d]/g, "")}`;
    link.textContent = waarde;
    element.appendChild(link);
}

function zetTekst(element, value, fallback = "Nog te bevestigen") {
    if (!element) return;
    element.textContent = waardeOfFallback(value, fallback);
}

function vindInfoItem(titel) {
    return [...document.querySelectorAll("#infocardRight .infoItem")]
        .find(item =>
            item.querySelector("strong")?.textContent.trim().toLowerCase() === titel
        );
}

function toonContactgegevens(gegevens) {
    const emailadres = gegevens?.emailadres;
    const telefoonnummer = gegevens?.telefoonnummer;
    const beschikbaarheid = gegevens?.beschikbaarheid;

    const emailItem = vindInfoItem("e-mail");
    const telefoonItem = vindInfoItem("telefoon");
    const beschikbaarheidItem = vindInfoItem("beschikbaarheid");

    maakEmailLink(emailItem?.querySelector("small"), emailadres);
    maakTelefoonLink(telefoonItem?.querySelector("small"), telefoonnummer);
    zetTekst(beschikbaarheidItem?.querySelector("small"), beschikbaarheid);
}

async function laadContactgegevens() {
    const response = await fetch(CONTACTPAGINA_CONTACTGEGEVENS_URL, {
        headers: { Accept: "application/json" },
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(`Contactgegevens konden niet worden geladen (${response.status}).`);
    }

    const gegevens = normaliseerContactgegevens(await response.json());

    if (!gegevens) {
        throw new Error("Er zijn nog geen contactgegevens beschikbaar.");
    }

    return gegevens;
}

function toonLaadfout(error) {
    console.error("Contactgegevens laden mislukt:", error);

    const fallback = "Nog te bevestigen";
    document.querySelectorAll("#infocardRight .infoItem small")
        .forEach(element => element.textContent = fallback);
}

document.addEventListener("DOMContentLoaded", async () => {
    try {
        const gegevens = await laadContactgegevens();
        toonContactgegevens(gegevens);
    } catch (error) {
        toonLaadfout(error);
    }
});
