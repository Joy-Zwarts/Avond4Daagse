const FOOTER_CONTACTGEGEVENS_URL =
    "http://localhost:8080/api/ContactgegevensOrganisatie";

const FOOTER_CONTACT_FALLBACK = "Nog te bevestigen";

function footerNormaliseerContactgegevens(data) {
    return Array.isArray(data) ? data[0] ?? null : data;
}

function footerWaarde(value) {
    return String(value ?? "").trim() || FOOTER_CONTACT_FALLBACK;
}

function footerBehoudIcoon(element) {
    if (!element) return null;

    const icon = element.querySelector(":scope > i");
    element.replaceChildren();

    if (icon) {
        element.append(icon);
    }

    return element;
}

function footerVulElement(element, value, type = "text") {
    if (!element) return;

    const valueText = footerWaarde(value);

    // Zoek eerst een bestaande tekstcontainer.
    let valueElement = element.querySelector(":scope > .contact-value");

    if (!valueElement) {
        valueElement = document.createElement("span");
        valueElement.className = "contact-value";

        // Verwijder alleen losse tekstnodes.
        // i/svg-iconen van Font Awesome blijven behouden.
        [...element.childNodes]
            .filter(node => node.nodeType === Node.TEXT_NODE)
            .forEach(node => node.remove());

        element.append(valueElement);
    }

    valueElement.replaceChildren();

    if (valueText === FOOTER_CONTACT_FALLBACK || type === "text") {
        valueElement.textContent = valueText;
        return;
    }

    const link = document.createElement("a");
    link.href = type === "email"
        ? `mailto:${valueText}`
        : `tel:${valueText.replace(/[^+\d]/g, "")}`;

    link.textContent = valueText;
    valueElement.append(link);
}

function footerContactElementen() {
    // Werkt met <footer> én met <div class="footer">.
    const footer = document.querySelector("footer, .footer");
    if (!footer) return {};

    const explicit = {
        email: footer.querySelector("[data-contact-email]"),
        phone: footer.querySelector("[data-contact-telefoon]"),
        availability: footer.querySelector("[data-contact-beschikbaarheid]")
    };

    if (explicit.email || explicit.phone || explicit.availability) {
        return explicit;
    }

    const columns = footer.querySelectorAll(":scope > div");
    const contactColumn = columns[columns.length - 1];
    if (!contactColumn) return {};

    const rows = contactColumn.querySelectorAll(".iconTitle");
    return {
        email: rows[0] ?? null,
        phone: rows[1] ?? null,
        availability: rows[2] ?? null
    };
}

function footerToonContactgegevens(data) {
    const elements = footerContactElementen();
    if (!elements.email && !elements.phone && !elements.availability) return;

    footerVulElement(elements.email, data?.emailadres, "email");
    footerVulElement(elements.phone, data?.telefoonnummer, "phone");
    footerVulElement(elements.availability, data?.beschikbaarheid, "text");
}

async function footerLaadContactgegevens() {
    const response = await fetch(FOOTER_CONTACTGEGEVENS_URL, {
        headers: { Accept: "application/json" },
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(
            `Contactgegevens konden niet worden geladen (${response.status}).`
        );
    }

    return footerNormaliseerContactgegevens(await response.json());
}

async function initialiseerFooterContactgegevens() {
    if (!document.querySelector("footer, .footer")) return;

    try {
        const gegevens = await footerLaadContactgegevens();
        footerToonContactgegevens(gegevens);
    } catch (error) {
        console.error("Contactgegevens in footer laden mislukt:", error);
        footerToonContactgegevens(null);
    }
}

document.addEventListener(
    "DOMContentLoaded",
    initialiseerFooterContactgegevens
);