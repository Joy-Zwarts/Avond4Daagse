const apiBase = (window.AVOND4DAAGSE_API_BASE_URL || "").replace(/\/$/, "");

async function maakContactaanvraag(aanvraag) {
    if (!apiBase) {
        throw new Error("API-adres ontbreekt. Stel window.AVOND4DAAGSE_API_BASE_URL in op de URL van je backend.");
    }

    const response = await fetch(`${apiBase}/api/Contactaanvragen`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(aanvraag)
    });
    const contentType = response.headers.get("content-type") || "";
    const result = contentType.includes("json") ? await response.json() : await response.text();
    if (!response.ok) {
        const message = typeof result === "string" ? result :
            result?.detail || result?.title ||
            (result?.errors && Object.values(result.errors).flat().join(" ")) || `HTTP ${response.status}`;
        throw new Error(message || `HTTP ${response.status}`);
    }
    return result;
}

const form = document.querySelector("#contactForm");
const submitButton = form.querySelector('[type="submit"]');
const feedback = document.createElement("p");
feedback.setAttribute("role", "status");
feedback.setAttribute("aria-live", "polite");
form.append(feedback);

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const aanvraag = {
        naamPersoon: form.querySelector("#naam").value.trim(),
        emailadres: form.querySelector("#email").value.trim(),
        onderwerp: form.querySelector("#onderwerp").value.trim(),
        bericht: form.querySelector("#bericht").value.trim()
    };

    submitButton.disabled = true;
    feedback.textContent = "Bericht wordt verzonden...";
    try {
        await maakContactaanvraag(aanvraag);
        form.reset();
        feedback.textContent = "Je bericht is verzonden.";
    } catch (error) {
        feedback.textContent = `Verzenden mislukt: ${error.message}`;
    } finally {
        submitButton.disabled = false;
    }
});