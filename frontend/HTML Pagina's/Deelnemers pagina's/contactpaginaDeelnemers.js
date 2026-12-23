const apiBase = String(
    window.AVOND4DAAGSE_API_BASE_URL || "http://localhost:8080"
).replace(/\/$/, "");

function getAccessToken() {
    return (
        localStorage.getItem("accessToken") ||
        sessionStorage.getItem("accessToken")
    );
}

function setContactValue(selector, value) {
    document.querySelectorAll(selector).forEach(element => {
        element.textContent = value || "Nog te bevestigen";
    });
}

function formatAvailability(value) {
    return String(value || "Nog te bevestigen")
        .split("\n")
        .join(" • ");
}

async function laadContactgegevens() {
    const token = getAccessToken();

    const headers = {
        Accept: "application/json"
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(
        `${apiBase}/api/ContactgegevensOrganisatie`,
        {
            method: "GET",
            headers,
            cache: "no-store"
        }
    );

    if (!response.ok) {
        throw new Error(
            `Contactgegevens konden niet worden geladen (${response.status}).`
        );
    }

    const gegevens = await response.json();

    const contactgegevens = Array.isArray(gegevens)
        ? gegevens[0]
        : gegevens;

    if (!contactgegevens) {
        throw new Error("Er zijn geen contactgegevens gevonden.");
    }

    const email = contactgegevens.emailadres || "Nog te bevestigen";
    const telefoon =
        contactgegevens.telefoonnummer || "Nog te bevestigen";
    const beschikbaarheid =
        formatAvailability(contactgegevens.beschikbaarheid);

    // De drie kaarten in contactInfoCard
    const infoItems = document.querySelectorAll(
        "#contactInfoCard .infoItem"
    );

    if (infoItems[0]) {
        infoItems[0].querySelector("small").textContent = email;
    }

    if (infoItems[1]) {
        infoItems[1].querySelector("small").textContent = telefoon;
    }

    if (infoItems[2]) {
        infoItems[2].querySelector("small").textContent =
            beschikbaarheid;
    }

    // De drie gegevens in de footer
    setContactValue("[data-contact-email] .contact-value", email);
    setContactValue("[data-contact-telefoon] .contact-value", telefoon);
    setContactValue(
        "[data-contact-beschikbaarheid] .contact-value",
        beschikbaarheid
    );
}

laadContactgegevens().catch(error => {
    console.error("Contactgegevens laden mislukt:", error);
});