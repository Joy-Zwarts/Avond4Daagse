import { leesVoorbeeldgegevens } from './voorbeeldgegevens.js';

// launchSettings.json gebruikt HTTPS 7143 en HTTP 5206.
const API_BASE_URL = 'https://localhost:7143/api';
const REQUESTS_URL = `${API_BASE_URL}/SchoolaccountAanvragen`;

const elements = {
    requestCount: document.querySelector('#open-request-count'),
    requestBody: document.querySelector('#request-table-body'),
    requestMessage: document.querySelector('#request-message'),
    refreshButton: document.querySelector('#refresh-requests')
};

const money = cents =>
    (cents / 100).toLocaleString('nl-NL', {
        style: 'currency',
        currency: 'EUR'
    });

function formatDate(dateValue) {
    if (!dateValue) return '—';

    return new Date(dateValue).toLocaleDateString('nl-NL', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
}

function createCell(value) {
    const cell = document.createElement('td');
    cell.textContent = value || '—';
    return cell;
}

function createActionCell(aanvraag) {
    const cell = document.createElement('td');
    cell.className = 'request-actions';

    const approveButton = document.createElement('button');
    approveButton.type = 'button';
    approveButton.className = 'action-button approve-button';
    approveButton.textContent = 'Goedkeuren';
    approveButton.addEventListener('click', () =>
        updateRequest(aanvraag.aanvraagId, 'goedkeuren'));

    const rejectButton = document.createElement('button');
    rejectButton.type = 'button';
    rejectButton.className = 'action-button reject-button';
    rejectButton.textContent = 'Afwijzen';
    rejectButton.addEventListener('click', () =>
        updateRequest(aanvraag.aanvraagId, 'afwijzen'));

    cell.append(approveButton, rejectButton);
    return cell;
}

function renderRequests(aanvragen) {
    elements.requestBody.replaceChildren();
    elements.requestCount.textContent = aanvragen.length;

    if (aanvragen.length === 0) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.colSpan = 6;
        cell.className = 'empty-state';
        cell.textContent = 'Er zijn geen openstaande aanmeldingen.';
        row.appendChild(cell);
        elements.requestBody.appendChild(row);
        return;
    }

    for (const aanvraag of aanvragen) {
        const row = document.createElement('tr');
        const naam = `${aanvraag.voornaam || ''} ${aanvraag.achternaam || ''}`.trim();

        row.append(
            createCell(naam),
            createCell(aanvraag.emailadres),
            createCell(aanvraag.telefoonnummer),
            createCell(aanvraag.schoolnaam),
            createCell(formatDate(aanvraag.aanvraagDatum)),
            createActionCell(aanvraag)
        );

        elements.requestBody.appendChild(row);
    }
}

async function loadRequests() {
    elements.requestMessage.textContent = 'Aanmeldingen laden...';

    try {
        const response = await fetch(`${REQUESTS_URL}/openstaand`, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            cache: 'no-store'
        });

        if (!response.ok) {
            throw new Error(
                `Aanmeldingen konden niet worden geladen (${response.status}).`
            );
        }

        const aanvragen = await response.json();
        renderRequests(aanvragen);
        elements.requestMessage.textContent = '';
    } catch (error) {
        elements.requestCount.textContent = '—';
        elements.requestBody.replaceChildren();
        elements.requestMessage.textContent = error.message;
    }
}

async function updateRequest(id, action) {
    const actionLabel = action === 'goedkeuren' ? 'goedkeuren' : 'afwijzen';

    if (!window.confirm(`Weet je zeker dat je deze aanmelding wilt ${actionLabel}?`)) {
        return;
    }

    try {
        const response = await fetch(`${REQUESTS_URL}/${id}/${action}`, {
            method: 'POST',
            headers: { Accept: 'application/json' }
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(
                errorText || `De aanmelding kon niet worden ${actionLabel}.`
            );
        }

        await loadRequests();
    } catch (error) {
        elements.requestMessage.textContent = error.message;
    }
}

async function loadInvoices() {
    const list = document.querySelector('#open-invoices');

    try {
        const { invoices } = await leesVoorbeeldgegevens('financien.json');
        const open = invoices.filter(invoice => invoice.status === 'Openstaand');

        document.querySelector('#open-total').textContent = money(
            open.reduce((sum, invoice) => sum + invoice.cents, 0)
        );

        list.replaceChildren();

        for (const invoice of open) {
            const link = document.createElement('a');
            link.href =
                'Financieel Dashboard/financieelDashboardFacturen.html?invoice=' +
                encodeURIComponent(invoice.id);
            link.textContent =
                `Factuur ${invoice.number} · ${money(invoice.cents)}`;
            list.append(link, document.createElement('br'));
        }

        if (open.length === 0) {
            list.textContent = 'Geen openstaande facturen.';
        }
    } catch (error) {
        list.textContent = error.message;
    }
}

elements.refreshButton.addEventListener('click', loadRequests);
loadRequests();
loadInvoices();