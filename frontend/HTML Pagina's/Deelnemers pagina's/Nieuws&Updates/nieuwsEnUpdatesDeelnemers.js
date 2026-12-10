const API_BASE_URL = "http://localhost:8080/api";
const NIEUWSBERICHTEN_URL = `${API_BASE_URL}/Nieuwsberichten`;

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

function formatDatum(value) {
    if (!value) return "";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("nl-NL", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function nieuwsKaart(item) {
    const id = encodeURIComponent(nieuwsId(item));
    const titel = nieuwsTitel(item);
    const datum = formatDatum(item.publicatieDatum);

    return `
        <article class="newscard">
            ${datum ? `<span class="newsDate">${escapeHtml(datum)}</span>` : ""}
            <div class="newsImage">
                <img
                    class="newsCover"
                    src="${escapeHtml(nieuwsAfbeelding(item))}"
                    alt="${escapeHtml(titel)}"
                    loading="lazy">
            </div>
            <h3>${escapeHtml(titel)}</h3>
            <p>${escapeHtml(nieuwsBeschrijving(item))}</p>
            <a href="updateLezenDeelnemers.html?artikel=${id}">
                <strong>
                    Lees meer
                    <i class="fa-solid fa-arrow-right-long" aria-hidden="true"></i>
                </strong>
            </a>
        </article>
    `;
}

async function laadNieuwsberichten() {
    const response = await fetch(NIEUWSBERICHTEN_URL, {
        headers: { Accept: "application/json" },
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(`Nieuwsberichten konden niet worden geladen (${response.status}).`);
    }

    const data = await response.json();
    return Array.isArray(data) ? data : [];
}

function toonFout(container, message) {
    container.innerHTML = `
        <p class="news-load-error" role="alert">
            ${escapeHtml(message)}
        </p>
    `;
}

async function renderNieuwsberichten() {
    const main = document.querySelector("main");
    if (!main) return;

    const titleCard = main.querySelector(".titlecard");
    const bestaandeKaarten = [...main.querySelectorAll(":scope > .newscard")];
    const laadmelding = document.createElement("p");
    laadmelding.className = "news-load-message";
    laadmelding.textContent = "Nieuwsberichten laden...";

    // Verwijder de vaste voorbeeldkaarten. De nieuwe kaarten worden direct
    // onder .titlecard geplaatst, zodat de bestaande CSS exact blijft werken.
    bestaandeKaarten.forEach(card => card.remove());

    if (titleCard) {
        titleCard.insertAdjacentElement("afterend", laadmelding);
    } else {
        main.prepend(laadmelding);
    }

    try {
        const berichten = await laadNieuwsberichten();
        berichten.sort((a, b) =>
            new Date(b.publicatieDatum ?? 0) - new Date(a.publicatieDatum ?? 0)
        );

        laadmelding.remove();

        if (!berichten.length) {
            const leegmelding = document.createElement("p");
            leegmelding.className = "news-load-message";
            leegmelding.textContent = "Er zijn nog geen nieuwsberichten.";
            titleCard?.insertAdjacentElement("afterend", leegmelding) ?? main.appendChild(leegmelding);
            return;
        }

        // Geen wrapper gebruiken: .newscard blijft een direct child van main.
        // Daardoor werken main > .newscard en de bestaande responsive CSS.
        const kaartenHtml = berichten.map(nieuwsKaart).join("");
        if (titleCard) {
            titleCard.insertAdjacentHTML("afterend", kaartenHtml);
        } else {
            main.insertAdjacentHTML("beforeend", kaartenHtml);
        }
    } catch (error) {
        console.error("Nieuwsberichten laden mislukt:", error);
        laadmelding.className = "news-load-error";
        laadmelding.textContent = "De nieuwsberichten konden niet worden geladen.";
    }
}

document.addEventListener("DOMContentLoaded", renderNieuwsberichten);
