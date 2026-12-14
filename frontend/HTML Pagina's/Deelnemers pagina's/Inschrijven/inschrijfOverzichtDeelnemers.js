const storageKey = "avond4daagseInschrijving";
const paymentStorageKey = "avond4daagseBetaling";
const editingKey = "avond4daagseInschrijvingBewerken";
const apiBaseUrl = "http://localhost:8080/api";

const participantsOverview = document.getElementById("participantsOverview");
const participantCount = document.getElementById("participantCount");
const totalPrice = document.getElementById("totalPrice");
const contactSummary = document.getElementById("contactSummary");
const continueButton = document.getElementById("continueButton");
const editButton = document.querySelector(".secondaryButton");

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>'"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#039;", '"': "&quot;" }[character]));
}
function displayValue(value, fallback = "Niet ingevuld") {
    return escapeHtml(value === null || value === undefined || value === "" ? fallback : value);
}
function formatDistance(value) { return value === "km5" || Number(value) === 5 ? "5 kilometer" : "2,5 kilometer"; }
function formatSchoolParticipation(value) { return value ? "Ja, via school" : "Nee, individuele deelname"; }
function getRegistrationId(value) { return value?.inschrijvingId ?? value?.InschrijvingId ?? value?.id ?? null; }
async function readResponse(response) {
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch {}
    if (!response.ok) {
        const error = new Error(data?.detail || data?.title || text || `API-fout (${response.status})`);
        error.status = response.status;
        throw error;
    }
    return data;
}
async function getPayment(id) { return readResponse(await fetch(`${apiBaseUrl}/Inschrijvingen/${id}/betaling`, { headers: { Accept: "application/json" } })); }
async function getAmount(id) { return readResponse(await fetch(`${apiBaseUrl}/Inschrijvingen/${id}/bedrag`, { headers: { Accept: "application/json" } })); }
async function post(url) { return readResponse(await fetch(url, { method: "POST", headers: { Accept: "application/json" } })); }
async function getRegistration(id) { return readResponse(await fetch(`${apiBaseUrl}/Inschrijvingen/${id}`, { headers: { Accept: "application/json" } })); }
function amountOf(value) { return Number(value?.teBetalenBedrag ?? value?.TeBetalenBedrag ?? value?.bedrag ?? value?.Bedrag ?? value ?? 0); }

const parsed = JSON.parse(sessionStorage.getItem(storageKey) || "null");
const record = parsed?.formData ? parsed : parsed?.contactpersoon ? { formData: parsed, savedRegistration: parsed } : null;

function render(record, amount) {
    const data = record.formData;
    const participants = data.kinderen || [];
    const contact = data.contactpersoon || {};
    const id = getRegistrationId(record.savedRegistration);
    contactSummary.innerHTML = `<strong>Naam:</strong> ${displayValue(`${contact.voornaam || ""} ${contact.achternaam || ""}`.trim())}<br><strong>E-mailadres:</strong> ${displayValue(contact.emailadres)}<br><strong>Telefoonnummer:</strong> ${displayValue(contact.telefoonnummer)}<br><strong>Postcode:</strong> ${displayValue(contact.postcode, "Niet opgegeven")}<br><strong>Nieuwsbrief:</strong> ${contact.nieuwsbriefRegistratie ? "Ja" : "Nee"}<br><strong>Inschrijvingsnummer:</strong> ${displayValue(id)}`;
    participantCount.textContent = `${participants.length} ${participants.length === 1 ? "kind" : "kinderen"}`;
    totalPrice.textContent = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(amount);
    participantsOverview.innerHTML = participants.map((participant, index) => `<article class="participantSummary"><div><h3>Kind ${index + 1}: ${displayValue(`${participant.voornaam} ${participant.achternaam}`.trim(), "Naam niet ingevuld")}</h3><p>${formatSchoolParticipation(participant.viaSchool)}</p></div><div class="participantDetail"><strong>Afstand</strong><span>${formatDistance(participant.gekozenAfstand)}</span></div><div class="participantDetail"><strong>Eerdere deelname</strong><span>${displayValue(participant.deelnameNummer)} keer</span></div><div class="participantDetail"><strong>Toegankelijkheid/ondersteuning</strong><span>${displayValue(participant.opmerkingen, "Geen ondersteuning opgegeven")}</span></div><div class="participantDetail"><strong>School</strong><span>${displayValue(participant.school, "Niet van toepassing")}</span></div><div class="participantDetail"><strong>Groep</strong><span>${displayValue(participant.groep, "Niet van toepassing")}</span></div><div class="participantDetail"><strong>Klas</strong><span>${displayValue(participant.klas, "Niet van toepassing")}</span></div></article>`).join("");
    continueButton.disabled = !id || participants.length === 0;
}

async function initialise() {
    if (!record) return;
    const id = getRegistrationId(record.savedRegistration);
    if (!id) return;
    let amount;
    try { amount = amountOf(await getPayment(id)); }
    catch (error) { if (error.status !== 404) throw error; amount = amountOf(await getAmount(id)); }
    render(record, amount);
}

editButton?.addEventListener("click", async event => {
    event.preventDefault();

    const registrationId = getRegistrationId(record?.savedRegistration);
    if (!registrationId) {
        window.location.href = "inschrijvenDeelnemers.html";
        return;
    }

    editButton.disabled = true;
    editButton.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Bewerken voorbereiden...`;

    try {
        // Zet de inschrijving terug naar "In behandeling" en verwijder
        // een eventuele openstaande betaling in de backend.
        const resetRegistration = await post(
            `${apiBaseUrl}/Inschrijvingen/${registrationId}/bewerken`
        );

        // Haal daarna de actuele inschrijving op. Zo gebruiken we het
        // bestaande inschrijvingId en de actuele kind-ID's.
        const latestRegistration = await getRegistration(registrationId);
        const currentRecord = JSON.parse(
            sessionStorage.getItem(storageKey) || "null"
        );

        if (!currentRecord?.formData) {
            throw new Error("De formuliergegevens van de inschrijving ontbreken.");
        }

        sessionStorage.setItem(editingKey, JSON.stringify({
            formData: currentRecord.formData,
            savedRegistration: latestRegistration || resetRegistration
        }));

        // Een oude betaling mag niet opnieuw worden gebruikt.
        sessionStorage.removeItem(paymentStorageKey);

        window.location.href = "inschrijvenDeelnemers.html";
    } catch (error) {
        console.error("Bewerken starten mislukt.", error);
        alert(`De inschrijving kan niet worden aangepast. ${error.message}`);
        editButton.disabled = false;
        editButton.innerHTML = `<i class="fa-solid fa-arrow-left"></i> Inschrijving aanpassen`;
    }
});

continueButton.addEventListener("click", async () => {
    const id = getRegistrationId(record?.savedRegistration);
    if (!id) return;
    continueButton.disabled = true;
    try {
        let saved = record.savedRegistration;
        let payment;
        try { payment = await getPayment(id); }
        catch (error) {
            if (error.status !== 404) throw error;
            saved = await post(`${apiBaseUrl}/Inschrijvingen/${id}/bevestigen`);
            payment = saved?.betaling ?? saved?.Betaling ?? await getPayment(id);
        }
        sessionStorage.setItem(paymentStorageKey, JSON.stringify({ inschrijvingId: id, savedRegistration: saved, formData: record.formData, betaling: payment }));
        window.location.href = "inschrijvingBetalingDeelnemers.html";
    } catch (error) {
        alert(`De betaling kon niet worden voorbereid. ${error.message}`);
        continueButton.disabled = false;
    }
});

initialise().catch(error => { console.error(error); contactSummary.textContent = error.message; });