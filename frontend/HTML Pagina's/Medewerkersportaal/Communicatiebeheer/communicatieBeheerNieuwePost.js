const NEWS_API_ROOT = String(
    window.AVOND4DAAGSE_API_BASE_URL || "http://localhost:8080"
).replace(/\/$/, "");

const NEWS_API_BASE_URL = `${NEWS_API_ROOT}/api`;
const NIEUWSBERICHTEN_URL = `${NEWS_API_BASE_URL}/Nieuwsberichten`;
const CONTACTPERSONEN_URL = `${NEWS_API_BASE_URL}/Contactpersonen`;
const MEDEWERKERSACCOUNT_ID = 1;
const EMAILJS_SERVICE_ID = "service_qbo75gi";
const EMAILJS_TEMPLATE_ID = "template_5ov1xyk";
const NIEUWSBERICHT_URL_BASE =
    "http://127.0.0.1:5500/frontend/HTML%20Pagina's/Deelnemers%20pagina's/Nieuws&Updates/updateLezenDeelnemers.html?artikel=";
const EMAIL_THUMBNAIL_URL =
    "https://cdn.pixabay.com/photo/2023/11/27/01/51/reading-8414509_1280.jpg";

function escapeHtml(value = "") {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function getAuthentication() {
    const localAccessToken = localStorage.getItem("accessToken");

    if (localAccessToken) {
        return {
            accessToken: localAccessToken,
            refreshToken: localStorage.getItem("refreshToken"),
            storage: localStorage
        };
    }

    const sessionAccessToken = sessionStorage.getItem("accessToken");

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
    window.location.href = "../inlogpaginaMedewerkers.html";
}

async function refreshAccessToken() {
    const authentication = getAuthentication();

    if (!authentication?.refreshToken) {
        return false;
    }

    try {
        const response = await fetch(`${NEWS_API_ROOT}/auth/refresh`, {
            method: "POST",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                refreshToken: authentication.refreshToken
            })
        });

        if (!response.ok) {
            return false;
        }

        const result = await response.json();

        if (!result.accessToken) {
            return false;
        }

        authentication.storage.setItem("accessToken", result.accessToken);

        if (result.refreshToken) {
            authentication.storage.setItem("refreshToken", result.refreshToken);
        }

        return true;
    } catch {
        return false;
    }
}

async function apiRequest(path, options = {}, retry = true) {
    const authentication = getAuthentication();

    if (!authentication?.accessToken) {
        redirectToLogin();
        throw new Error("Je bent niet ingelogd.");
    }

    const requestOptions = { ...options };
    const isFormData = requestOptions.body instanceof FormData;

    requestOptions.headers = {
        Accept: "application/json",
        Authorization: `Bearer ${authentication.accessToken}`,
        ...(isFormData || !requestOptions.body
            ? {}
            : { "Content-Type": "application/json" }),
        ...(options.headers ?? {})
    };

    const response = await fetch(`${NEWS_API_BASE_URL}${path}`, requestOptions);

    if (response.status === 401 && retry) {
        if (await refreshAccessToken()) {
            return apiRequest(path, options, false);
        }

        redirectToLogin();
        throw new Error("Je sessie is verlopen.");
    }

    if (response.status === 401) {
        redirectToLogin();
        throw new Error("Je sessie is verlopen.");
    }

    if (response.status === 403) {
        throw new Error("Je hebt geen toestemming om deze actie uit te voeren.");
    }

    const text = await response.text();
    let data = null;

    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        // De API gaf gewone tekst terug.
    }

    if (!response.ok) {
        throw new Error(
            data?.detail ||
            data?.title ||
            data?.message ||
            text ||
            `API-fout (${response.status}).`
        );
    }

    return data;
}

function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });
}

function renderMarkdown(markdown = "") {
    const lines = escapeHtml(markdown)
        .replace(/\r\n?/g, "\n")
        .split("\n");
    const output = [];
    let listType = null;
    let paragraph = [];
    let inCode = false;
    let codeLines = [];

    const inline = value => value
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
            '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/__([^_]+)__/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>")
        .replace(/_([^_]+)_/g, "<em>$1</em>");

    const closeList = () => {
        if (listType) {
            output.push(`</${listType}>`);
            listType = null;
        }
    };

    const closeParagraph = () => {
        if (paragraph.length) {
            output.push(`<p>${inline(paragraph.join("<br>"))}</p>`);
            paragraph = [];
        }
    };

    for (const line of lines) {
        if (line.trim() === "```") {
            closeParagraph();
            closeList();

            if (inCode) {
                output.push(`<pre><code>${codeLines.join("\n")}</code></pre>`);
                codeLines = [];
            }

            inCode = !inCode;
            continue;
        }

        if (inCode) {
            codeLines.push(line);
            continue;
        }

        const heading = line.match(/^(#{1,3})\s+(.+)$/);
        const unordered = line.match(/^\s*[-*]\s+(.+)$/);
        const ordered = line.match(/^\s*\d+\.\s+(.+)$/);

        if (heading) {
            closeParagraph();
            closeList();
            const level = heading[1].length + 2;
            output.push(`<h${level}>${inline(heading[2])}</h${level}>`);
        } else if (unordered || ordered) {
            closeParagraph();
            const nextType = ordered ? "ol" : "ul";

            if (listType && listType !== nextType) {
                closeList();
            }

            if (!listType) {
                listType = nextType;
                output.push(`<${listType}>`);
            }

            output.push(`<li>${inline((unordered || ordered)[1])}</li>`);
        } else if (!line.trim()) {
            closeParagraph();
            closeList();
        } else {
            paragraph.push(line);
        }
    }

    closeParagraph();
    closeList();

    if (inCode) {
        output.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
    }

    return output.join("");
}

function getField(object, ...names) {
    for (const name of names) {
        if (object?.[name] !== undefined && object?.[name] !== null) {
            return object[name];
        }
    }

    return "";
}

async function publiceerNieuwsbericht(payload) {
    return apiRequest("/Nieuwsberichten", {
        method: "POST",
        body: JSON.stringify(payload)
    });
}

async function haalContactpersonenOp() {
    const result = await apiRequest("/Contactpersonen");

    return Array.isArray(result)
        ? result
        : result?.items || result?.data || result?.value || [];
}

async function verstuurNieuwsbriefUpdate({
    contactpersonen,
    titel,
    beschrijving,
    nieuwsberichtId
}) {
    const ontvangers = contactpersonen.filter(contactpersoon =>
        Boolean(getField(
            contactpersoon,
            "nieuwsbriefRegistratie",
            "NieuwsbriefRegistratie"
        )) && Boolean(getField(
            contactpersoon,
            "emailadres",
            "Emailadres",
            "email",
            "Email"
        ))
    );

    const link = `${NIEUWSBERICHT_URL_BASE}${encodeURIComponent(nieuwsberichtId)}`;
    const resultaten = [];

    for (const contactpersoon of ontvangers) {
        const emailadres = String(getField(
            contactpersoon,
            "emailadres",
            "Emailadres",
            "email",
            "Email"
        )).trim();
        const voornaam = String(getField(
            contactpersoon,
            "voornaam",
            "Voornaam"
        )).trim() || "daar";

        try {
            const resultaat = await emailjs.send(
                EMAILJS_SERVICE_ID,
                EMAILJS_TEMPLATE_ID,
                {
                    voornaam,
                    titel,
                    beschrijving,
                    thumbnail_image: EMAIL_THUMBNAIL_URL,
                    link,
                    emailadres
                }
            );

            resultaten.push({ emailadres, succesvol: true, resultaat });
        } catch (error) {
            console.error(
                `Nieuwsbrief verzenden mislukt voor ${emailadres}:`,
                error
            );
            resultaten.push({
                emailadres,
                succesvol: false,
                fout: error?.text || error?.message || String(error)
            });
        }
    }

    return resultaten;
}

document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("#new-post-form");
    const imageInput = document.querySelector("#post-image");
    const imageName = document.querySelector("#image-name");
    const titleInput = document.querySelector("#post-title");
    const descriptionInput = document.querySelector("#post-description");
    const contentInput = document.querySelector("#post-content");
    const preview = document.querySelector("#markdown-preview-content");
    const newsletterInput = document.querySelector("#newsletter");

    if (!form) {
        console.error("Formulier #new-post-form niet gevonden.");
        return;
    }

    const updatePreview = () => {
        const content = contentInput.value.trim();

        preview.innerHTML = content
            ? renderMarkdown(content)
            : '<p class="preview-empty">Je Markdown-opmaak verschijnt hier.</p>';
    };

    contentInput.addEventListener("input", updatePreview);
    updatePreview();

    imageInput?.addEventListener("change", () => {
        if (imageName) {
            imageName.textContent = imageInput.files?.[0]?.name ||
                "JPG of PNG tot 10 MB";
        }
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (!form.reportValidity()) return;

        const title = titleInput.value.trim();
        const description = descriptionInput.value.trim();
        const content = contentInput.value.trim();
        const selectedImage = imageInput?.files?.[0];
        const sendNewsletter = Boolean(newsletterInput?.checked);
        const submitButton = form.querySelector('[type="submit"]');

        submitButton.disabled = true;
        submitButton.textContent = "Publiceren...";

        try {
            if (selectedImage &&
                !["image/png", "image/jpeg"].includes(selectedImage.type)) {
                throw new Error("Gebruik een JPG- of PNG-bestand.");
            }

            if (selectedImage && selectedImage.size > 10 * 1024 * 1024) {
                throw new Error("De afbeelding mag maximaal 10 MB groot zijn.");
            }

            const thumbnailImage = selectedImage
                ? await readFileAsDataUrl(selectedImage)
                : "../../Images/schoolkids.png";

            const created = await publiceerNieuwsbericht({
                medewerkersaccountId: MEDEWERKERSACCOUNT_ID,
                nieuwsTitel: title,
                beschrijving: description,
                thumbnailImage,
                inhoud: content,
                nieuwsbriefUpdate: sendNewsletter
            });

            const nieuwsberichtId =
                created?.nieuwsberichtId ?? created?.id;

            if (!nieuwsberichtId) {
                throw new Error("Het nieuwsbericht heeft geen ID gekregen.");
            }

            let melding = "Nieuwsbericht gepubliceerd.";

            if (sendNewsletter) {
                const contactpersonen = await haalContactpersonenOp();
                const resultaten = await verstuurNieuwsbriefUpdate({
                    contactpersonen,
                    titel: title,
                    beschrijving: description,
                    nieuwsberichtId
                });

                const succesvol = resultaten.filter(
                    resultaat => resultaat.succesvol
                ).length;
                const mislukt = resultaten.length - succesvol;

                melding += ` ${succesvol} nieuwsbriefmail(s) verzonden`;

                if (mislukt > 0) {
                    melding += `, ${mislukt} mislukt`;
                }
            }

            alert(`${melding}.`);
            window.location.href =
                `communicatieBeheerEditPost.html?artikel=${encodeURIComponent(nieuwsberichtId)}`;
        } catch (error) {
            console.error("Publiceren mislukt:", error);
            alert(`Publiceren mislukt: ${error.message}`);
            submitButton.disabled = false;
            submitButton.textContent = "➤ Publiceer post";
        }
    });
});
