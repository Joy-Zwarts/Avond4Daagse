import { leesVoorbeeldgegevens } from './voorbeeldgegevens.js';

const API_BASE_URL = 'http://localhost:8080/api';
const EVENTS_URL = `${API_BASE_URL}/Avond4Daagses`;
const UPCOMING_EVENT_ID = 1;

const elements = {
    eventForm: document.querySelector('#upcoming-event-form'),
    eventName: document.querySelector('#event-name'),
    eventStartDate: document.querySelector('#event-start-date'),
    eventEndDate: document.querySelector('#event-end-date'),
    eventId: document.querySelector('#event-edit-id'),
    eventMessage: document.querySelector('#event-edit-message'),
    eventSaveButton: document.querySelector('#event-save-button'),
    eventResetButton: document.querySelector('#event-reset-button'),
    openTotal: document.querySelector('#open-total'),
    openInvoices: document.querySelector('#open-invoices')
};

let currentEvent = null;

const money = cents =>
    (cents / 100).toLocaleString('nl-NL', {
        style: 'currency',
        currency: 'EUR'
    });

function setEventMessage(message, isError = false) {
    if (!elements.eventMessage) return;

    elements.eventMessage.textContent = message;
    elements.eventMessage.style.color = isError ? '#962e2e' : '';
}

function formatDateInput(value) {
    return value ? String(value).slice(0, 10) : '';
}

function fillEventForm(event) {
    if (!event) return;

    elements.eventName.value = event.naam ?? '';
    elements.eventStartDate.value = formatDateInput(event.startdatum);
    elements.eventEndDate.value = formatDateInput(event.einddatum);
    elements.eventId.textContent = `Event #${event.avond4DaagseId}`;
}

async function loadUpcomingEvent() {
    setEventMessage('Eventgegevens laden...');

    try {
        const response = await fetch(
            `${EVENTS_URL}/${UPCOMING_EVENT_ID}`,
            {
                method: 'GET',
                headers: { Accept: 'application/json' },
                cache: 'no-store'
            }
        );

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(
                errorText ||
                `Eventgegevens konden niet worden geladen (${response.status}).`
            );
        }

        currentEvent = await response.json();
        fillEventForm(currentEvent);
        setEventMessage('');

        elements.eventSaveButton.disabled = false;
        elements.eventResetButton.disabled = false;
    } catch (error) {
        currentEvent = null;
        setEventMessage(error.message, true);
        elements.eventSaveButton.disabled = true;
        elements.eventResetButton.disabled = true;
    }
}

function validateEventForm() {
    const naam = elements.eventName.value.trim();
    const startdatum = elements.eventStartDate.value;
    const einddatum = elements.eventEndDate.value;

    if (!naam || !startdatum || !einddatum) {
        return 'Vul de naam, startdatum en einddatum in.';
    }

    if (startdatum > einddatum) {
        return 'De startdatum mag niet na de einddatum liggen.';
    }

    return null;
}

async function saveUpcomingEvent(event) {
    event.preventDefault();

    if (!currentEvent) return;

    const validationMessage = validateEventForm();

    if (validationMessage) {
        setEventMessage(validationMessage, true);
        return;
    }

    elements.eventSaveButton.disabled = true;
    setEventMessage('Eventgegevens opslaan...');

    try {
        const response = await fetch(
            `${EVENTS_URL}/${UPCOMING_EVENT_ID}`,
            {
                method: 'PUT',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    naam: elements.eventName.value.trim(),
                    startdatum: elements.eventStartDate.value,
                    einddatum: elements.eventEndDate.value
                })
            }
        );

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(
                errorText ||
                'De eventgegevens konden niet worden opgeslagen.'
            );
        }

        currentEvent = await response.json();
        fillEventForm(currentEvent);
        setEventMessage('De eventgegevens zijn opgeslagen.');
    } catch (error) {
        setEventMessage(error.message, true);
    } finally {
        elements.eventSaveButton.disabled = false;
    }
}

function resetEventForm() {
    if (!currentEvent) return;

    fillEventForm(currentEvent);
    setEventMessage('Wijzigingen teruggezet.');
}

async function loadInvoices() {
    if (!elements.openTotal || !elements.openInvoices) return;

    try {
        const { invoices } = await leesVoorbeeldgegevens('financien.json');
        const open = invoices.filter(invoice => invoice.status === 'Openstaand');

        elements.openTotal.textContent = money(
            open.reduce((sum, invoice) => sum + invoice.cents, 0)
        );

        elements.openInvoices.replaceChildren();

        for (const invoice of open) {
            const link = document.createElement('a');
            link.href =
                'Financieel Dashboard/financieelDashboardFacturen.html?invoice=' +
                encodeURIComponent(invoice.id);
            link.textContent =
                `Factuur ${invoice.number} · ${money(invoice.cents)}`;
            elements.openInvoices.append(link, document.createElement('br'));
        }

        if (open.length === 0) {
            elements.openInvoices.textContent = 'Geen openstaande facturen.';
        }
    } catch (error) {
        elements.openInvoices.textContent = error.message;
    }
}

elements.eventForm?.addEventListener('submit', saveUpcomingEvent);
elements.eventResetButton?.addEventListener('click', resetEventForm);

loadUpcomingEvent();
loadInvoices();