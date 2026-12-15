const apiBase = window.AVOND4DAAGSE_API_BASE_URL?.replace(/\/$/, "");
if (!apiBase) throw new Error("Stel AVOND4DAAGSE_API_BASE_URL in op de URL van de Avond4Daagse API.");
async function request(path, options = {}) {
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
const aanvragenRoute = "/api/Contactaanvragen";
const reactiesRoute = "/api/Contactreacties";
const contactaanvragenApi = {
    lijst: () => request(aanvragenRoute),
    detail: (id) => request(`${aanvragenRoute}/${id}`),
    aanmaken: (aanvraag) => request(aanvragenRoute, { method: "POST", body: JSON.stringify(aanvraag) }),
    statusWijzigen: (id, status) => request(`${aanvragenRoute}/${id}/status?status=${encodeURIComponent(status)}`, { method: "PATCH" }),
    verwijderen: (id) => request(`${aanvragenRoute}/${id}`, { method: "DELETE" })
};
const contactreactiesApi = {
    lijst: () => request(reactiesRoute),
    detail: (id) => request(`${reactiesRoute}/${id}`),
    aanmaken: (reactie) => request(reactiesRoute, { method: "POST", body: JSON.stringify(reactie) }),
    verwijderen: (id) => request(`${reactiesRoute}/${id}`, { method: "DELETE" })
};

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const property = (object, key) => object?.[key] ?? object?.[key[0].toUpperCase() + key.slice(1)];
const idOf = (item) => property(item, "contactaanvraagId");

const oldList = document.querySelector("#conversationList");
const oldChat = document.querySelector("#conversationChatbox");
const list = document.createElement("div");
const chat = document.createElement("div");
list.id = "conversationList";
chat.id = "conversationChatbox";
oldList.replaceWith(list);
oldChat.replaceWith(chat);
let aanvragen = [];
let selectedId = null;

async function reload() {
    aanvragen = await contactaanvragenApi.lijst();
    if (!aanvragen.some((a) => idOf(a) === selectedId)) selectedId = aanvragen.length ? idOf(aanvragen[0]) : null;
    render();
}

function render() {
    list.innerHTML = aanvragen.length ? aanvragen.map((a) => `
        <button type="button" class="thread" data-id="${idOf(a)}" style="display:block;width:100%;text-align:left;cursor:pointer;background:${idOf(a) === selectedId ? "#dce2bd" : "#fbfcfd"}">
            <b>${escapeHtml(property(a, "onderwerp") ?? "Contactaanvraag")}</b><br>
            ${escapeHtml(property(a, "naam") ?? property(a, "email") ?? `Aanvraag ${idOf(a)}`)} · ${escapeHtml(property(a, "status") ?? "Nieuw")}
        </button>`).join("") : '<p class="threads">Geen contactaanvragen gevonden.</p>';
    const aanvraag = aanvragen.find((a) => idOf(a) === selectedId);
    if (!aanvraag) { chat.innerHTML = '<div class="chat">Selecteer een contactaanvraag.</div>'; return; }
    const reacties = property(aanvraag, "reacties") ?? [];
    chat.innerHTML = `<div class="chat" style="overflow-y:auto">
        <h2>${escapeHtml(property(aanvraag, "onderwerp") ?? "Contactaanvraag")}</h2>
        <p><b>${escapeHtml(property(aanvraag, "naam") ?? "Afzender")}</b> · ${escapeHtml(property(aanvraag, "email"))}</p>
        <div class="message"><p>${escapeHtml(property(aanvraag, "bericht"))}</p></div>
        <div id="replyHistory">${reacties.map((r) => `<div class="message" style="margin:12px 0 0 auto"><p>${escapeHtml(property(r, "bericht"))}</p><small>${escapeHtml(property(r, "datum") ?? "")}</small><button type="button" data-remove-reply="${property(r, "contactreactieId")}">Verwijderen</button></div>`).join("")}</div>
        <label for="request-status">Status</label>
        <select id="request-status" class="input" style="width:auto">${["Nieuw", "In behandeling", "Beantwoord", "Gesloten"].map((s) => `<option ${property(aanvraag, "status") === s ? "selected" : ""}>${s}</option>`).join("")}</select>
        <button type="button" id="delete-request">Aanvraag verwijderen</button>
        <form id="reply-form" class="reply" style="position:static;margin-top:24px">
            <input id="reply-text" class="input" aria-label="Reactie" required placeholder="Typ een reactie...">
            <button type="submit" class="reply-button" aria-label="Reactie verzenden">➤</button>
        </form>
    </div>`;
}

list.addEventListener("click", (event) => {
    const button = event.target.closest("[data-id]");
    if (!button) return;
    selectedId = Number(button.dataset.id);
    render();
});

chat.addEventListener("change", async (event) => {
    if (event.target.id !== "request-status") return;
    try { await contactaanvragenApi.statusWijzigen(selectedId, event.target.value); await reload(); }
    catch (error) { alert(error.message); await reload(); }
});

chat.addEventListener("click", async (event) => {
    try {
        if (event.target.id === "delete-request") {
            if (!confirm("Deze aanvraag verwijderen? Dit kan alleen als er geen reacties zijn.")) return;
            await contactaanvragenApi.verwijderen(selectedId);
            await reload();
        }
        const button = event.target.closest("[data-remove-reply]");
        if (button && confirm("Deze reactie verwijderen?")) {
            await contactreactiesApi.verwijderen(Number(button.dataset.removeReply));
            await reload();
        }
    } catch (error) { alert(error.message); }
});

chat.addEventListener("submit", async (event) => {
    if (event.target.id !== "reply-form") return;
    event.preventDefault();
    const medewerkersaccountId = Number(window.MEDEWERKERSACCOUNT_ID);
    if (!Number.isInteger(medewerkersaccountId) || medewerkersaccountId <= 0) {
        alert("Geen medewerkersaccount-ID beschikbaar. Koppel window.MEDEWERKERSACCOUNT_ID aan de ingelogde gebruiker.");
        return;
    }
    const bericht = document.querySelector("#reply-text").value.trim();
    if (!bericht) return;
    try {
        await contactreactiesApi.aanmaken({ contactaanvraagId: selectedId, medewerkersaccountId, bericht });
        await reload();
    } catch (error) { alert(error.message); }
});

reload().catch((error) => { chat.textContent = `Contactaanvragen laden mislukt: ${error.message}`; });