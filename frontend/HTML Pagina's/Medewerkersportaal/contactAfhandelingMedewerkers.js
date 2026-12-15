const apiBase = window.AVOND4DAAGSE_API_BASE_URL?.replace(/\/$/, "");
const list = document.querySelector("#conversationList");
const chat = document.querySelector("#conversationChatbox");
const aanvragenRoute = "/api/Contactaanvragen";
const reactiesRoute = "/api/Contactreacties";

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const property = (object, key) => object?.[key] ?? object?.[key[0].toUpperCase() + key.slice(1)];
const idOf = (item) => Number(property(item, "contactaanvraagId"));

async function request(path, options = {}) {
    if (!apiBase) throw new Error("Stel AVOND4DAAGSE_API_BASE_URL in op de URL van de API.");
    const response = await fetch(`${apiBase}${path}`, {
        ...options,
        headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers }
    });
    if (response.status === 204) return null;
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

const aanvragenApi = {
    lijst: () => request(aanvragenRoute),
    statusWijzigen: (id, status) => request(`${aanvragenRoute}/${id}/status?status=${encodeURIComponent(status)}`, { method: "PATCH" }),
    verwijderen: (id) => request(`${aanvragenRoute}/${id}`, { method: "DELETE" })
};
const reactiesApi = {
    lijst: () => request(reactiesRoute),
    aanmaken: (reactie) => request(reactiesRoute, { method: "POST", body: JSON.stringify(reactie) }),
    verwijderen: (id) => request(`${reactiesRoute}/${id}`, { method: "DELETE" })
};

let aanvragen = [];
let selectedId = null;
let reacties = [];
let reactieFout = "";

async function reload() {
    const data = await aanvragenApi.lijst();
    if (!Array.isArray(data)) throw new Error("De API retourneert geen lijst met contactaanvragen.");
    aanvragen = data;
    if (!aanvragen.some((a) => idOf(a) === selectedId)) selectedId = aanvragen.length ? idOf(aanvragen[0]) : null;
    render();
    await loadReacties();
}

async function loadReacties() {
    reacties = [];
    reactieFout = "";
    if (selectedId === null) return;
    const id = selectedId;
    try {
        const data = await reactiesApi.lijst();
        if (!Array.isArray(data)) throw new Error("De API retourneert geen lijst met reacties.");
        if (id !== selectedId) return;
        reacties = data.filter((r) => Number(property(r, "contactaanvraagId")) === id);
    } catch (error) {
        if (id !== selectedId) return;
        reactieFout = `Reacties laden mislukt: ${error.message}`;
    }
    renderChat();
}

function render() {
    list.innerHTML = aanvragen.length ? aanvragen.map((a) => `
        <button type="button" class="thread${idOf(a) === selectedId ? " selected" : ""}" data-id="${idOf(a)}">
            <b>${escapeHtml(property(a, "onderwerp") || "Contactaanvraag")}</b><br>
            ${escapeHtml(property(a, "naamPersoon") || property(a, "emailadres") || `Aanvraag ${idOf(a)}`)}
            · ${escapeHtml(property(a, "status") || "Nieuw")}
        </button>`).join("") : '<p class="threads">Geen contactaanvragen gevonden.</p>';
    renderChat();
}

function renderChat() {
    const aanvraag = aanvragen.find((a) => idOf(a) === selectedId);
    if (!aanvraag) { chat.textContent = "Selecteer een contactaanvraag."; return; }
    chat.innerHTML = `<div class="chat">
        <div class="chat-header">
            <div class="chat-details">
                <h2>${escapeHtml(property(aanvraag, "onderwerp") || "Contactaanvraag")}</h2>
                <p><b>${escapeHtml(property(aanvraag, "naamPersoon") || "Afzender onbekend")}</b>
                    · ${escapeHtml(property(aanvraag, "emailadres") || "Geen e-mailadres")}</p>
            </div>
            <div class="chat-actions">
                <label for="request-status">Status</label>
                <select id="request-status" class="input">${["Nieuw", "In behandeling", "Beantwoord", "Gesloten"].map((s) =>
                    `<option ${property(aanvraag, "status") === s ? "selected" : ""}>${s}</option>`).join("")}</select>
                <button type="button" id="delete-request">Aanvraag verwijderen</button>
            </div>
        </div>
        <div class="chat-messages">
            <div class="message incoming">${escapeHtml(property(aanvraag, "bericht"))}</div>
            <div id="replyHistory">${reacties.map((r) => `<div class="message outgoing">
                <p>${escapeHtml(property(r, "bericht") ?? property(r, "inhoud"))}</p>
                <div class="message-meta">
                    <small>${escapeHtml(property(r, "datum") || "")}</small>
                    <button type="button" data-remove-reply="${Number(property(r, "contactreactieId"))}">Verwijderen</button>
                </div>
            </div>`).join("")}</div>
            ${reactieFout ? `<p role="alert">${escapeHtml(reactieFout)}</p>` : ""}
        </div>
        <form id="reply-form" class="reply">
            <input id="reply-text" class="input" aria-label="Reactie" required placeholder="Typ een reactie...">
            <button type="submit" class="reply-button" aria-label="Reactie verzenden">➤</button>
        </form>
    </div>`;
    const messages = chat.querySelector(".chat-messages");
    messages.scrollTop = messages.scrollHeight;
}

list.addEventListener("click", (event) => {
    const button = event.target.closest("[data-id]");
    if (!button) return;
    selectedId = Number(button.dataset.id);
    reacties = [];
    reactieFout = "";
    render();
    loadReacties();
});

chat.addEventListener("change", async (event) => {
    if (event.target.id !== "request-status") return;
    try { await aanvragenApi.statusWijzigen(selectedId, event.target.value); await reload(); }
    catch (error) { alert(error.message); await reload(); }
});

chat.addEventListener("click", async (event) => {
    try {
        if (event.target.id === "delete-request") {
            if (!confirm("Deze aanvraag verwijderen? Dit kan alleen als er geen reacties zijn.")) return;
            await aanvragenApi.verwijderen(selectedId);
            await reload();
        }
        const button = event.target.closest("[data-remove-reply]");
        if (button && confirm("Deze reactie verwijderen?")) {
            await reactiesApi.verwijderen(Number(button.dataset.removeReply));
            await reload();
        }
    } catch (error) { alert(error.message); }
});

chat.addEventListener("submit", async (event) => {
    if (event.target.id !== "reply-form") return;
    event.preventDefault();
    const medewerkersaccountId = 3; // Tijdelijk hardcoded; later weer uit de sessie ophalen.
    const inhoud = document.querySelector("#reply-text").value.trim();
    if (!inhoud) return;
    try {
        await reactiesApi.aanmaken({ contactaanvraagId: selectedId, medewerkersaccountId, inhoud });
        await reload();
    } catch (error) { alert(error.message); }
});

reload().catch((error) => {
    list.innerHTML = `<p class="threads" role="alert">Contactaanvragen laden mislukt: ${escapeHtml(error.message)}</p>`;
    chat.textContent = "Controleer de API-URL en de browserconsole.";
});