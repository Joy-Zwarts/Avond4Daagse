const API_ROOT = String(
    window.AVOND4DAAGSE_API_BASE_URL || "http://localhost:8080"
).replace(/\/$/, "");

const aanvragenRoute = "/api/Contactaanvragen";
const reactiesRoute = "/api/Contactreacties";
const medewerkersaccountsRoute = "/api/Medewerkersaccounts";
const accountsRoute = "/api/Accounts";

const EMAILJS_SERVICE_ID = "service_oplvml4";
const EMAILJS_TEMPLATE_ID = "template_h4hmqv9";
const MEDEWERKERSACCOUNT_ID = 1;

const list = document.querySelector("#conversationList");
const chat = document.querySelector("#conversationChatbox");

let aanvragen = [];
let selectedId = null;
let reacties = [];
let reactiesGeladen = false;
let reactieFout = "";

let canChangeRequestStatus = false;
let canEditReplies = false;

const verzendenBezig = new Set();
const verzondenChats = new Set();

function escapeHtml(value = "") {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function getAuthentication() {
    const localAccessToken =
        localStorage.getItem("accessToken");

    if (localAccessToken) {
        return {
            accessToken: localAccessToken,
            refreshToken: localStorage.getItem("refreshToken"),
            storage: localStorage
        };
    }

    const sessionAccessToken =
        sessionStorage.getItem("accessToken");

    if (sessionAccessToken) {
        return {
            accessToken: sessionAccessToken,
            refreshToken: sessionStorage.getItem("refreshToken"),
            storage: sessionStorage
        };
    }

    return null;
}

function clearAuthentication() {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("refreshToken");
}

function redirectToLogin() {
    clearAuthentication();
    window.location.href =
        "inlogpaginaMedewerkers.html";
}

async function refreshAccessToken() {
    const authentication =
        getAuthentication();

    if (!authentication?.refreshToken) {
        return false;
    }

    try {
        const response = await fetch(
            `${API_ROOT}/auth/refresh`,
            {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    refreshToken:
                        authentication.refreshToken
                })
            }
        );

        if (!response.ok) {
            return false;
        }

        const result =
            await response.json();

        if (!result.accessToken) {
            return false;
        }

        authentication.storage.setItem(
            "accessToken",
            result.accessToken
        );

        if (result.refreshToken) {
            authentication.storage.setItem(
                "refreshToken",
                result.refreshToken
            );
        }

        return true;
    } catch {
        return false;
    }
}

async function request(
    path,
    options = {},
    retry = true
) {
    const authentication =
        getAuthentication();

    if (!authentication?.accessToken) {
        redirectToLogin();
        throw new Error(
            "Je bent niet ingelogd."
        );
    }

    const isFormData =
        options.body instanceof FormData;

    const response = await fetch(
        `${API_ROOT}${path}`,
        {
            ...options,
            headers: {
                Accept: "application/json",
                Authorization:
                    `Bearer ${authentication.accessToken}`,

                ...(options.body && !isFormData
                    ? {
                        "Content-Type":
                            "application/json"
                    }
                    : {}),

                ...(options.headers ?? {})
            }
        }
    );

    if (response.status === 401 && retry) {
        if (await refreshAccessToken()) {
            return request(
                path,
                options,
                false
            );
        }

        redirectToLogin();
        throw new Error(
            "Je sessie is verlopen."
        );
    }

    if (response.status === 401) {
        redirectToLogin();
        throw new Error(
            "Je sessie is verlopen."
        );
    }

    if (response.status === 204) {
        return null;
    }

    const contentType =
        response.headers.get("content-type") || "";

    const text =
        await response.text();

    let result = text;

    if (
        contentType.includes("json") &&
        text
    ) {
        try {
            result = JSON.parse(text);
        } catch {
            result = text;
        }
    }

    if (response.status === 403) {
        throw new Error(
            "Je hebt geen toestemming om deze actie uit te voeren."
        );
    }

    if (!response.ok) {
        const message =
            typeof result === "string"
                ? result
                : result?.detail ||
                  result?.title ||
                  result?.message ||
                  (
                      result?.errors
                          ? Object.values(result.errors)
                              .flat()
                              .join(" ")
                          : ""
                  ) ||
                  `HTTP ${response.status}`;

        throw new Error(message);
    }

    return result;
}

function permissionValue(permission) {
    if (typeof permission === "string") {
        return permission;
    }

    return (
        permission?.permissionCode ??
        permission?.PermissionCode ??
        permission?.permissionNaam ??
        permission?.PermissionNaam ??
        permission?.naam ??
        permission?.Naam ??
        permission?.name ??
        permission?.Name ??
        permission?.code ??
        permission?.Code ??
        ""
    );
}

async function loadPermissions() {
    const profile =
        await request("/api/me");

    const permissions =
        profile?.permissions ??
        profile?.Permissions ??
        profile?.permissionCodes ??
        profile?.PermissionCodes ??
        [];

    const permissionSet =
        new Set(
            Array.isArray(permissions)
                ? permissions
                    .map(permissionValue)
                    .filter(Boolean)
                    .map(permission =>
                        String(permission)
                            .trim()
                            .toUpperCase()
                    )
                : []
        );

    canChangeRequestStatus =
        permissionSet.has(
            "CONTACTAANVRAGEN_STATUS_AANPASSEN"
        );

    canEditReplies =
        permissionSet.has(
            "CONTACTREACTIES_AANPASSEN"
        );

    console.log(
        "Ingelogde permissions:",
        [...permissionSet]
    );

    console.log(
        "Status aanpassen:",
        canChangeRequestStatus
    );

    console.log(
        "Contactreacties aanpassen:",
        canEditReplies
    );
}

function hideElement(element, shouldHide) {
    if (!element) {
        return;
    }

    element.hidden = shouldHide;
    element.disabled = shouldHide;
    element.style.display =
        shouldHide ? "none" : "";
}

const aanvragenApi = {
    lijst: () =>
        request(aanvragenRoute),

    ophalen: id =>
        request(`${aanvragenRoute}/${id}`),

    statusWijzigen: (id, status) =>
        request(
            `${aanvragenRoute}/${id}/status?status=${
                encodeURIComponent(status)
            }`,
            {
                method: "PATCH"
            }
        ),

    verwijderen: id =>
        request(
            `${aanvragenRoute}/${id}`,
            {
                method: "DELETE"
            }
        )
};

const reactiesApi = {
    lijst: () =>
        request(reactiesRoute),

    ophalen: id =>
        request(`${reactiesRoute}/${id}`),

    aanmaken: reactie =>
        request(
            reactiesRoute,
            {
                method: "POST",
                body: JSON.stringify(reactie)
            }
        ),

    verwijderen: id =>
        request(
            `${reactiesRoute}/${id}`,
            {
                method: "DELETE"
            }
        )
};

const medewerkersaccountsApi = {
    ophalen: id =>
        request(
            `${medewerkersaccountsRoute}/${id}`
        )
};

const accountsApi = {
    ophalen: id =>
        request(
            `${accountsRoute}/${id}`
        )
};

function property(object, key) {
    if (!object) {
        return undefined;
    }

    return object[key] ??
        object[
            key[0].toUpperCase() +
            key.slice(1)
        ];
}

function firstValue(object, ...keys) {
    for (const key of keys) {
        const value =
            property(object, key);

        if (
            value !== undefined &&
            value !== null &&
            String(value).trim() !== ""
        ) {
            return value;
        }
    }

    return "";
}

function idOfAanvraag(item) {
    return Number(
        firstValue(
            item,
            "contactaanvraagId"
        )
    );
}

function idOfReactie(item) {
    return Number(
        firstValue(
            item,
            "contactreactieId"
        )
    );
}

function formatDate(value) {
    if (!value) {
        return new Date().toLocaleString(
            "nl-NL"
        );
    }

    const date =
        new Date(value);

    return Number.isNaN(date.getTime())
        ? String(value)
        : date.toLocaleString("nl-NL");
}

function getLatestReaction(
    reactions,
    contactaanvraagId,
    medewerkersaccountId
) {
    return reactions
        .filter(reaction =>
            Number(
                firstValue(
                    reaction,
                    "contactaanvraagId"
                )
            ) === Number(contactaanvraagId) &&
            Number(
                firstValue(
                    reaction,
                    "medewerkersaccountId"
                )
            ) === Number(medewerkersaccountId)
        )
        .sort((a, b) =>
            new Date(
                firstValue(b, "datum") || 0
            ) -
            new Date(
                firstValue(a, "datum") || 0
            )
        )[0] || null;
}

async function haalOpgeslagenReactieOp(
    createdReaction,
    contactaanvraagId
) {
    const createdId =
        idOfReactie(createdReaction);

    if (createdId) {
        return reactiesApi.ophalen(
            createdId
        );
    }

    const allReactions =
        await reactiesApi.lijst();

    if (!Array.isArray(allReactions)) {
        throw new Error(
            "De API retourneert geen lijst met contactreacties."
        );
    }

    const latest =
        getLatestReaction(
            allReactions,
            contactaanvraagId,
            MEDEWERKERSACCOUNT_ID
        );

    if (!latest) {
        throw new Error(
            "De opgeslagen contactreactie kon niet worden teruggevonden."
        );
    }

    const latestId =
        idOfReactie(latest);

    return latestId
        ? reactiesApi.ophalen(latestId)
        : latest;
}

async function verstuurContactreactieEmail(
    contactreactie,
    contactaanvraag
) {
    if (!window.emailjs) {
        throw new Error(
            "EmailJS is niet geladen."
        );
    }

    const medewerkersaccountId =
        Number(
            firstValue(
                contactreactie,
                "medewerkersaccountId"
            )
        );

    if (!medewerkersaccountId) {
        throw new Error(
            "Het medewerkersaccount-ID ontbreekt bij de reactie."
        );
    }

    const medewerkersaccount =
        await medewerkersaccountsApi.ophalen(
            medewerkersaccountId
        );

    const accountId =
        Number(
            firstValue(
                medewerkersaccount,
                "accountId"
            )
        );

    if (!accountId) {
        throw new Error(
            "Het account-ID van de medewerker ontbreekt."
        );
    }

    const account =
        await accountsApi.ophalen(
            accountId
        );

    const emailadres =
        String(
            firstValue(
                contactaanvraag,
                "emailadres",
                "Emailadres",
                "email",
                "Email"
            )
        ).trim();

    if (
        !emailadres ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/
            .test(emailadres)
    ) {
        throw new Error(
            `Ongeldig e-mailadres: ${
                emailadres || "(leeg)"
            }`
        );
    }

    const naam =
        String(
            firstValue(
                contactaanvraag,
                "naamPersoon",
                "NaamPersoon",
                "naam",
                "Naam"
            ) || "daar"
        ).trim();

    const vraag =
        String(
            firstValue(
                contactaanvraag,
                "bericht",
                "Bericht",
                "vraag",
                "Vraag"
            )
        ).trim();

    const reactie =
        String(
            firstValue(
                contactreactie,
                "inhoud",
                "Inhoud",
                "bericht",
                "Bericht"
            )
        ).trim();

    const medewerkerNaam = [
        firstValue(
            account,
            "voornaam",
            "Voornaam"
        ),

        firstValue(
            account,
            "achternaam",
            "Achternaam"
        )
    ]
        .filter(Boolean)
        .join(" ") ||
        "de communicatiebeheerder";

    return window.emailjs.send(
        EMAILJS_SERVICE_ID,
        EMAILJS_TEMPLATE_ID,
        {
            naam,
            vraag,
            medewerker_naam: medewerkerNaam,
            reactie,
            datum: formatDate(
                firstValue(
                    contactreactie,
                    "datum",
                    "Datum"
                )
            ),
            emailadres,
            to_email: emailadres
        }
    );
}

async function slaReactieOpEnVerstuurEmail(
    contactaanvraagId,
    inhoud
) {
    if (!canEditReplies) {
        throw new Error(
            "Je hebt geen toestemming om contactreacties aan te passen."
        );
    }

    const createdReaction =
        await reactiesApi.aanmaken({
            contactaanvraagId,
            medewerkersaccountId:
                MEDEWERKERSACCOUNT_ID,
            inhoud
        });

    const contactreactie =
        await haalOpgeslagenReactieOp(
            createdReaction,
            contactaanvraagId
        );

    const contactaanvraag =
        await aanvragenApi.ophalen(
            contactaanvraagId
        );

    await verstuurContactreactieEmail(
        contactreactie,
        contactaanvraag
    );

    return contactreactie;
}

function render() {
    if (!list) {
        return;
    }

    if (!aanvragen.length) {
        list.innerHTML =
            '<p class="threads">Geen contactaanvragen gevonden.</p>';

        renderChat();
        return;
    }

    list.innerHTML =
        aanvragen.map(aanvraag => {
            const id =
                idOfAanvraag(aanvraag);

            return `
                <button
                    type="button"
                    class="thread${
                        id === selectedId
                            ? " selected"
                            : ""
                    }"
                    data-id="${id}">

                    <b>
                        ${escapeHtml(
                            firstValue(
                                aanvraag,
                                "onderwerp"
                            ) ||
                            "Contactaanvraag"
                        )}
                    </b>
                    <br>

                    ${escapeHtml(
                        firstValue(
                            aanvraag,
                            "naamPersoon",
                            "emailadres"
                        ) ||
                        `Aanvraag ${id}`
                    )}

                    ·

                    ${escapeHtml(
                        firstValue(
                            aanvraag,
                            "status"
                        ) ||
                        "Nieuw"
                    )}
                </button>
            `;
        })
        .join("");

    renderChat();
}

function renderReactions() {
    return reacties.map(reaction => {
        const reactionId =
            idOfReactie(reaction);

        return `
            <div class="chat-message outgoing-message">
                <p>
                    ${escapeHtml(
                        firstValue(
                            reaction,
                            "inhoud",
                            "bericht"
                        ) || ""
                    )}
                </p>

                <div class="chat-message-meta">
                    <small>
                        ${escapeHtml(
                            formatDate(
                                firstValue(
                                    reaction,
                                    "datum"
                                )
                            )
                        )}
                    </small>

                    ${
                        canEditReplies
                            ? `
                                <button
                                    type="button"
                                    data-remove-reply="${reactionId}">
                                    Verwijderen
                                </button>
                            `
                            : ""
                    }
                </div>
            </div>
        `;
    }).join("");
}

function renderReplyForm() {
    if (!reactiesGeladen) {
        return "";
    }

    const hasReaction =
        reacties.length > 0 ||
        verzondenChats.has(selectedId);

    if (hasReaction) {
        return `
            <p class="reply">
                Er is al een bericht verstuurd in deze chat.
            </p>
        `;
    }

    if (!canEditReplies) {
        return `
            <p class="reply">
                Je hebt geen toestemming om te reageren.
            </p>
        `;
    }

    return `
        <form id="reply-form" class="reply">
            <input
                id="reply-text"
                class="input"
                aria-label="Reactie"
                required
                placeholder="Typ een reactie...">

            <button
                type="submit"
                class="reply-button"
                aria-label="Reactie verzenden"
                ${
                    verzendenBezig.has(selectedId)
                        ? "disabled"
                        : ""
                }>
                ➤
            </button>
        </form>
    `;
}

function renderChat() {
    if (!chat) {
        return;
    }

    const aanvraag =
        aanvragen.find(
            item =>
                idOfAanvraag(item) ===
                selectedId
        );

    if (!aanvraag) {
        chat.textContent =
            "Selecteer een contactaanvraag.";

        return;
    }

    const statusOpties = [
        "Nieuw",
        "In behandeling",
        "Beantwoord",
        "Gesloten"
    ];

    const huidigeStatus =
        firstValue(
            aanvraag,
            "status"
        ) || "Nieuw";

    chat.innerHTML = `
        <div class="chat">
            <div class="chat-header">
                <div class="chat-details">
                    <h2>
                        ${escapeHtml(
                            firstValue(
                                aanvraag,
                                "onderwerp"
                            ) ||
                            "Contactaanvraag"
                        )}
                    </h2>

                    <p>
                        <b>
                            ${escapeHtml(
                                firstValue(
                                    aanvraag,
                                    "naamPersoon"
                                ) ||
                                "Afzender onbekend"
                            )}
                        </b>

                        ·

                        ${escapeHtml(
                            firstValue(
                                aanvraag,
                                "emailadres"
                            ) ||
                            "Geen e-mailadres"
                        )}
                    </p>
                </div>

                <div class="chat-actions">
                    ${
                        canChangeRequestStatus
                            ? `
                                <label for="request-status">
                                    Status
                                </label>

                                <select
                                    id="request-status"
                                    class="input">

                                    ${statusOpties
                                        .map(status => `
                                            <option
                                                value="${escapeHtml(
                                                    status
                                                )}"
                                                ${
                                                    huidigeStatus ===
                                                    status
                                                        ? "selected"
                                                        : ""
                                                }>
                                                ${escapeHtml(
                                                    status
                                                )}
                                            </option>
                                        `)
                                        .join("")}
                                </select>

                                <button
                                    type="button"
                                    id="delete-request">
                                    Aanvraag verwijderen
                                </button>
                            `
                            : ""
                    }
                </div>
            </div>

            <div class="chat-messages">
                <div class="chat-message incoming-message">
                    ${escapeHtml(
                        firstValue(
                            aanvraag,
                            "bericht"
                        ) || ""
                    )}
                </div>

                <div id="replyHistory">
                    ${renderReactions()}
                </div>

                ${
                    reactieFout
                        ? `
                            <p role="alert">
                                ${escapeHtml(
                                    reactieFout
                                )}
                            </p>
                        `
                        : ""
                }
            </div>

            ${renderReplyForm()}
        </div>
    `;

    const messages =
        chat.querySelector(
            ".chat-messages"
        );

    if (messages) {
        messages.scrollTop =
            messages.scrollHeight;
    }
}

async function loadReacties() {
    reacties = [];
    reactiesGeladen = false;
    reactieFout = "";

    if (selectedId === null) {
        return;
    }

    const id =
        selectedId;

    renderChat();

    try {
        const data =
            await reactiesApi.lijst();

        if (!Array.isArray(data)) {
            throw new Error(
                "De API retourneert geen lijst met contactreacties."
            );
        }

        if (id !== selectedId) {
            return;
        }

        reacties =
            data.filter(
                reaction =>
                    Number(
                        firstValue(
                            reaction,
                            "contactaanvraagId"
                        )
                    ) === id
            );

        reactiesGeladen = true;
    } catch (error) {
        if (id !== selectedId) {
            return;
        }

        reactieFout =
            `Reacties laden mislukt: ${error.message}`;
    }

    renderChat();
}

async function reload() {
    const data =
        await aanvragenApi.lijst();

    if (!Array.isArray(data)) {
        throw new Error(
            "De API retourneert geen lijst met contactaanvragen."
        );
    }

    aanvragen =
        data;

    if (
        !aanvragen.some(
            item =>
                idOfAanvraag(item) ===
                selectedId
        )
    ) {
        selectedId =
            aanvragen.length
                ? idOfAanvraag(
                    aanvragen[0]
                )
                : null;
    }

    reacties = [];
    reactiesGeladen = false;

    render();
    await loadReacties();
}

list?.addEventListener(
    "click",
    event => {
        const button =
            event.target.closest(
                "[data-id]"
            );

        if (!button) {
            return;
        }

        selectedId =
            Number(button.dataset.id);

        reacties = [];
        reactiesGeladen = false;
        reactieFout = "";

        render();
        loadReacties();
    }
);

chat?.addEventListener(
    "change",
    async event => {
        if (
            event.target.id !==
            "request-status"
        ) {
            return;
        }

        if (!canChangeRequestStatus) {
            return;
        }

        try {
            await aanvragenApi.statusWijzigen(
                selectedId,
                event.target.value
            );

            await reload();
        } catch (error) {
            alert(error.message);
            await reload();
        }
    }
);

chat?.addEventListener(
    "click",
    async event => {
        try {
            if (
                event.target.id ===
                "delete-request"
            ) {
                if (!canChangeRequestStatus) {
                    return;
                }

                if (!confirm(
                    "Deze aanvraag verwijderen? Dit kan alleen als er geen reacties zijn."
                )) {
                    return;
                }

                await aanvragenApi.verwijderen(
                    selectedId
                );

                verzondenChats.delete(
                    selectedId
                );

                await reload();
                return;
            }

            const removeButton =
                event.target.closest(
                    "[data-remove-reply]"
                );

            if (
                removeButton &&
                canEditReplies &&
                confirm(
                    "Deze reactie verwijderen?"
                )
            ) {
                const id =
                    selectedId;

                await reactiesApi.verwijderen(
                    Number(
                        removeButton.dataset
                            .removeReply
                    )
                );

                verzondenChats.delete(id);
                await reload();
            }
        } catch (error) {
            alert(error.message);
        }
    }
);

chat?.addEventListener(
    "submit",
    async event => {
        if (
            event.target.id !==
            "reply-form"
        ) {
            return;
        }

        event.preventDefault();

        if (!canEditReplies) {
            return;
        }

        const id =
            selectedId;

        if (
            id === null ||
            !reactiesGeladen ||
            reacties.length > 0 ||
            verzondenChats.has(id) ||
            verzendenBezig.has(id)
        ) {
            return;
        }

        const input =
            event.target.querySelector(
                "#reply-text"
            );

        const submit =
            event.target.querySelector(
                "button[type=submit]"
            );

        const inhoud =
            input?.value.trim();

        if (!inhoud) {
            return;
        }

        verzendenBezig.add(id);

        if (submit) {
            submit.disabled = true;
        }

        try {
            await slaReactieOpEnVerstuurEmail(
                id,
                inhoud
            );

            verzondenChats.add(id);
            await reload();
        } catch (error) {
            console.error(
                "Contactreactie verwerken mislukt:",
                error
            );

            alert(
                `De reactie is niet verwerkt: ${
                    error.message
                }`
            );

            if (selectedId === id) {
                const currentSubmit =
                    chat.querySelector(
                        "#reply-form button[type=submit]"
                    );

                if (currentSubmit) {
                    currentSubmit.disabled =
                        false;
                }
            }
        } finally {
            verzendenBezig.delete(id);
        }
    }
);

async function initialisePage() {
    try {
        await loadPermissions();
        await reload();
    } catch (error) {
        if (list) {
            list.innerHTML = `
                <p
                    class="threads"
                    role="alert">

                    Contactaanvragen laden mislukt:
                    ${escapeHtml(error.message)}
                </p>
            `;
        }

        if (chat) {
            chat.textContent =
                "Controleer de API-URL en de browserconsole.";
        }
    }
}

document.addEventListener(
    "DOMContentLoaded",
    initialisePage
);