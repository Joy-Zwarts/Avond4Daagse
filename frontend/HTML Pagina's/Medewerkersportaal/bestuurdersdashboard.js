import { leesVoorbeeldgegevens } from './voorbeeldgegevens.js';

const API_BASE_URL = 'http://localhost:8080';
const EVENTS_URL = `${API_BASE_URL}/api/Avond4Daagses`;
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

function getStorageWithToken() {
    if (localStorage.getItem('accessToken')) {
        return localStorage;
    }

    if (sessionStorage.getItem('accessToken')) {
        return sessionStorage;
    }

    return null;
}

function getAccessToken() {
    return getStorageWithToken()?.getItem('accessToken') ?? null;
}

function clearAuthentication() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    sessionStorage.removeItem('accessToken');
    sessionStorage.removeItem('refreshToken');
}

function redirectToLogin() {
    clearAuthentication();
    window.location.href = 'inlogpaginaMedewerkers.html';
}

async function refreshAccessToken() {
    const storage = getStorageWithToken();
    const refreshToken = storage?.getItem('refreshToken');

    if (!storage || !refreshToken) {
        return false;
    }

    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ refreshToken })
    });

    if (!response.ok) {
        return false;
    }

    const result = await response.json();

    storage.setItem('accessToken', result.accessToken);

    if (result.refreshToken) {
        storage.setItem('refreshToken', result.refreshToken);
    }

    return true;
}

async function apiRequest(path, options = {}, retry = true) {
    const token = getAccessToken();

    if (!token) {
        redirectToLogin();
        throw new Error('Je bent niet ingelogd.');
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            ...(options.body
                ? { 'Content-Type': 'application/json' }
                : {}),
            ...(options.headers ?? {})
        }
    });

    if (response.status === 401 && retry) {
        const refreshed = await refreshAccessToken();

        if (refreshed) {
            return apiRequest(path, options, false);
        }

        redirectToLogin();
        throw new Error('Je sessie is verlopen.');
    }

    if (response.status === 403) {
        throw new Error(
            'Je hebt geen toestemming om deze actie uit te voeren.'
        );
    }

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
            errorText || `API-fout (${response.status}).`
        );
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}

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
        currentEvent = await apiRequest(
            `/api/Avond4Daagses/${UPCOMING_EVENT_ID}`
        );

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
        currentEvent = await apiRequest(
            `/api/Avond4Daagses/${currentEvent.avond4DaagseId}`,
            {
                method: 'PUT',
                body: JSON.stringify({
                    naam: elements.eventName.value.trim(),
                    startdatum: elements.eventStartDate.value,
                    einddatum: elements.eventEndDate.value
                })
            }
        );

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
        const open = invoices.filter(invoice =>
            invoice.status === 'Openstaand');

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
            elements.openInvoices.textContent =
                'Geen openstaande facturen.';
        }
    } catch (error) {
        elements.openInvoices.textContent = error.message;
    }
}

elements.eventForm?.addEventListener('submit', saveUpcomingEvent);
elements.eventResetButton?.addEventListener('click', resetEventForm);

loadUpcomingEvent();
loadInvoices();
