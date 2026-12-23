const API_BASE_URL = "http://localhost:8080";
const LOGIN_URL = "inlogpaginaScholen.html";

const form = document.getElementById("loginForm");
const naamInput = document.getElementById("naam");
const schoolInput = document.getElementById("school");
const telefoonInput = document.getElementById("telefoonnummer");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("wachtwoord");
const submitButton = document.getElementById("loginButton");

function showMessage(message, type = "error") {
    let messageElement = document.getElementById("registerMessage");

    if (!messageElement) {
        messageElement = document.createElement("p");
        messageElement.id = "registerMessage";
        messageElement.setAttribute("role", "alert");
        form.prepend(messageElement);
    }

    messageElement.textContent = message;
    messageElement.dataset.type = type;
}

function getErrorMessage(response, body) {
    if (Array.isArray(body)) {
        return body.join(" ");
    }

    if (typeof body === "string" && body.trim()) {
        return body;
    }

    if (body?.errors) {
        return Object.values(body.errors)
            .flat()
            .join(" ");
    }

    return response.status === 409
        ? "Dit e-mailadres is al in gebruik."
        : "Aanmelden is mislukt. Probeer het opnieuw.";
}

async function readResponseBody(response) {
    const contentType = response.headers.get("content-type") ?? "";

    if (contentType.includes("application/json")) {
        return response.json();
    }

    return response.text();
}

form.addEventListener("submit", async event => {
    event.preventDefault();

    const naam = naamInput.value.trim();
    const schoolnaam = schoolInput.value.trim();
    const telefoonnummer = telefoonInput.value.trim();
    const emailadres = emailInput.value.trim().toLowerCase();
    const wachtwoord = passwordInput.value;

    if (!naam || !schoolnaam || !telefoonnummer || !emailadres || !wachtwoord) {
        showMessage("Vul alle velden in.");
        return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Aanvraag wordt verstuurd...";

    try {
        const response = await fetch(
            `${API_BASE_URL}/api/account-registrations/school`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json"
                },
                body: JSON.stringify({
                    naam,
                    schoolnaam,
                    emailadres,
                    wachtwoord,
                    telefoonnummer
                })
            }
        );

        const body = await readResponseBody(response);

        if (!response.ok) {
            throw new Error(getErrorMessage(response, body));
        }

        form.reset();
        showMessage(
            "Je aanvraag is verstuurd. Je kunt inloggen zodra het bestuur de aanvraag heeft goedgekeurd.",
            "success"
        );
    } catch (error) {
        showMessage(
            error instanceof Error
                ? error.message
                : "Er is een onbekende fout opgetreden."
        );
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Doe aanmeldverzoek";
    }
});
