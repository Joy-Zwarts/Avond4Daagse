const storageKey = "avond4daagseInschrijving";
const paymentStorageKey = "avond4daagseBetaling";
const apiBaseUrl = "http://localhost:8080/api";

const emailJsServiceId = "service_qbo75gi";
const emailJsTemplateId = "template_mz9pm9n";

// Gebruik hier bestaande IDs uit je database.
const overzichtId = 1;
const medewerkersaccountId = 1;

const contactSummary = document.getElementById("contactSummary");
const participantCount = document.getElementById("participantCount");
const totalPrice = document.getElementById("totalPrice");
const paymentForm = document.getElementById("paymentForm");
const paymentMessage = document.getElementById("paymentMessage");
const submitButton = paymentForm?.querySelector("button[type=submit]");

function getId(value) {
    return value?.inschrijvingId
        ?? value?.InschrijvingId
        ?? value?.id
        ?? null;
}

function euro(value) {
    return new Intl.NumberFormat("nl-NL", {
        style: "currency",
        currency: "EUR"
    }).format(Number(value) || 0);
}

function readStorage(key) {
    try {
        const value = sessionStorage.getItem(key);
        return value ? JSON.parse(value) : null;
    } catch (error) {
        console.error(`Ongeldige sessionStorage-data voor ${key}.`, error);
        return null;
    }
}

async function readResponse(response) {
    const text = await response.text();
    let data = null;

    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        // De API gaf geen JSON terug.
    }

    if (!response.ok) {
        const error = new Error(
            data?.detail ||
            data?.title ||
            data?.message ||
            text ||
            `API-fout (${response.status}).`
        );
        error.status = response.status;
        throw error;
    }

    return data;
}

async function getPayment(inschrijvingId) {
    const response = await fetch(
        `${apiBaseUrl}/Inschrijvingen/${inschrijvingId}/betaling`,
        { headers: { Accept: "application/json" } }
    );

    return readResponse(response);
}

async function markPaymentAsPaid(
    inschrijvingId,
    betaalwijze,
    transactienummer
) {
    const url = new URL(
        `${apiBaseUrl}/Inschrijvingen/${inschrijvingId}/betaling/betaald`
    );

    url.searchParams.set("overzichtId", String(overzichtId));
    url.searchParams.set(
        "medewerkersaccountId",
        String(medewerkersaccountId)
    );

    console.log("Betaalverzoek:", url.toString());

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
        },
        body: JSON.stringify({
            betaalwijze,
            transactienummer
        })
    });

    const text = await response.text();

    console.log("Betaalresponse:", response.status, text);

    let data = null;
    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        // Geen JSON-response.
    }

    if (!response.ok) {
        throw new Error(
            data?.detail ||
            data?.title ||
            data?.message ||
            text ||
            `Betaling verwerken mislukt (${response.status}).`
        );
    }

    return data;
}

const paymentRecord = readStorage(paymentStorageKey);
const registrationRecord = readStorage(storageKey);

const formData = paymentRecord?.formData
    ?? registrationRecord?.formData
    ?? registrationRecord;

const savedRegistration = paymentRecord?.savedRegistration
    ?? registrationRecord?.savedRegistration
    ?? null;

const inschrijvingId = paymentRecord?.inschrijvingId
    ?? getId(savedRegistration);

const participants = Array.isArray(formData?.kinderen)
    ? formData.kinderen
    : [];

const contact = formData?.contactpersoon ?? {};

function showError(message) {
    contactSummary.textContent = "Geen geldige inschrijving gevonden";
    participantCount.textContent = "0";
    totalPrice.textContent = "€ 0,00";
    paymentMessage.textContent = message;
    paymentMessage.classList.add("error");

    if (submitButton) {
        submitButton.disabled = true;
    }
}

async function loadPaymentPage() {
    if (!inschrijvingId || participants.length === 0) {
        showError(
            "Ga eerst terug naar het overzicht en maak een geldige inschrijving aan."
        );
        return;
    }

    try {
        const payment = await getPayment(inschrijvingId);
        const amount = Number(
            payment?.teBetalenBedrag
            ?? payment?.TeBetalenBedrag
            ?? 0
        );

        contactSummary.textContent = [
            contact.voornaam,
            contact.achternaam
        ].filter(Boolean).join(" ") || contact.emailadres || "Niet ingevuld";

        participantCount.textContent = String(participants.length);
        totalPrice.textContent = euro(amount);

        sessionStorage.setItem(paymentStorageKey, JSON.stringify({
            ...paymentRecord,
            inschrijvingId,
            formData,
            savedRegistration,
            betaling: payment
        }));
    } catch (error) {
        console.error("Betaling ophalen mislukt.", error);
        showError(
            "Er is geen openstaande betaling gevonden. Ga terug naar het overzicht en klik opnieuw op ‘Doorgaan naar betalen’."
        );
    }
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>'"]/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "'": "&#039;",
        '"': "&quot;"
    }[character]));
}

async function sendConfirmationEmail(paymentResult) {
    const betaling =
        paymentResult?.betaling ??
        paymentResult?.Betaling ??
        {};

    const inschrijving =
        paymentResult?.inschrijving ??
        paymentResult?.Inschrijving ??
        savedRegistration ??
        {};

    const emailadres = String(contact.emailadres ?? "").trim();

    if (!emailadres || !emailadres.includes("@")) {
        throw new Error(
            `Ongeldig e-mailadres: ${emailadres || "(leeg)"}`
        );
    }

    const contactnaam = [
        contact.voornaam,
        contact.achternaam
    ]
        .filter(Boolean)
        .join(" ");

    const bedrag = Number(
        betaling.teBetalenBedrag ??
        betaling.TeBetalenBedrag ??
        0
    );

    const betaalwijze =
        betaling.betaalwijze ??
        betaling.Betaalwijze ??
        paymentForm.querySelector(
            'input[name="paymentMethod"]:checked'
        )?.value ??
        "";

    const templateParams = {
        emailadres,
        contactnaam,
        inschrijving_id: String(
            getId(inschrijving) ?? inschrijvingId
        ),
        aantal_kinderen: String(participants.length),
        betaalwijze,
        bedrag: euro(bedrag),

        kinderen: participants.map((child, index) => ({
            nummer: String(index + 1),
            naam: `${child.voornaam || ""} ${child.achternaam || ""}`.trim(),
            afstand: Number(child.gekozenAfstand) === 5
                ? "5 kilometer"
                : "2,5 kilometer",
            deelname: String(child.deelnameNummer ?? ""),
            opmerkingen: child.opmerkingen || "Geen ondersteuning opgegeven"
        }))
    };

    console.log("EmailJS parameters:", templateParams);

    return emailjs.send(
        emailJsServiceId,
        emailJsTemplateId,
        templateParams
    );
}

paymentForm?.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!inschrijvingId || participants.length === 0) {
        return;
    }

    const selectedMethod = paymentForm.querySelector(
        'input[name="paymentMethod"]:checked'
    )?.value;

    if (!selectedMethod) {
        paymentMessage.textContent = "Kies eerst een betaalmethode.";
        return;
    }

    const agreement = document.getElementById("agreement");

    if (agreement && !agreement.checked) {
        paymentMessage.textContent =
            "Ga akkoord met de privacyverklaring voordat je doorgaat.";
        return;
    }

    if (submitButton) {
        submitButton.disabled = true;
    }

    paymentMessage.textContent = "Betaling wordt verwerkt...";

    // Tijdelijke demo-transactie. Vervang dit later door het transactienummer
    // dat je echte betaalprovider teruggeeft.
    const transactienummer = `DEMO-${Date.now()}`;

    try {
        const result = await markPaymentAsPaid(
            inschrijvingId,
            selectedMethod,
            transactienummer
        );

        const updatedPayment = result?.betaling
            ?? result?.Betaling
            ?? null;

        const updatedRegistration = result?.inschrijving
            ?? result?.Inschrijving
            ?? savedRegistration;

        sessionStorage.setItem(paymentStorageKey, JSON.stringify({
            inschrijvingId,
            formData,
            savedRegistration: updatedRegistration,
            betaling: updatedPayment,
            payment: updatedPayment
        }));

        sessionStorage.setItem(
            "avond4daagseBetaalmethode",
            selectedMethod
        );

        paymentMessage.textContent =
            "Betaling verwerkt. Bevestigingsmail wordt verzonden...";

        try {
            await sendConfirmationEmail(result);

            paymentMessage.textContent =
                "Betaling verwerkt. De bevestigingsmail is verzonden.";

            window.location.href = "inschrijvingVoltooidDeelnemers.html";
        } catch (emailError) {
            console.error("Bevestigingsmail verzenden mislukt:", emailError);

            paymentMessage.textContent =
                "De betaling is verwerkt, maar de bevestigingsmail kon niet worden verzonden.";

            if (submitButton) {
                submitButton.disabled = false;
            }
        }
    } catch (error) {
        console.error("Betaling verwerken mislukt.", error);
        paymentMessage.textContent =
            `De betaling kon niet worden verwerkt: ${error.message}`;
        paymentMessage.classList.add("error");

        if (submitButton) {
            submitButton.disabled = false;
        }
    }
});

loadPaymentPage();
