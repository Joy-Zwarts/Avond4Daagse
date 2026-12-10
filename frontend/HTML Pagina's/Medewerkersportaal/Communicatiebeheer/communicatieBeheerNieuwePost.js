const API_BASE_URL = "http://localhost:8080/api";
const NIEUWSBERICHTEN_URL = `${API_BASE_URL}/Nieuwsberichten`;

// Pas dit aan naar het ID van het ingelogde medewerkersaccount.
const MEDEWERKERSACCOUNT_ID = 1;

function escapeHtml(value = "") {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function inlineMarkdown(value) {
    return escapeHtml(value)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
            '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/__([^_]+)__/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>")
        .replace(/_([^_]+)_/g, "<em>$1</em>");
}

function renderMarkdown(markdown = "") {
    const lines = String(markdown).replace(/\r/g, "").split("\n");
    const output = [];
    let paragraph = [];
    let listType = null;

    const closeParagraph = () => {
        if (!paragraph.length) return;
        output.push(`<p>${paragraph.map(inlineMarkdown).join("<br>")}</p>`);
        paragraph = [];
    };

    const closeList = () => {
        if (!listType) return;
        output.push(`</${listType}>`);
        listType = null;
    };

    lines.forEach(line => {
        const trimmed = line.trim();
        const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
        const unordered = trimmed.match(/^[-*]\s+(.+)$/);
        const ordered = trimmed.match(/^\d+\.\s+(.+)$/);

        if (!trimmed) {
            closeParagraph();
            closeList();
        } else if (heading) {
            closeParagraph();
            closeList();
            const level = heading[1].length;
            output.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
        } else if (unordered || ordered) {
            closeParagraph();
            const nextType = unordered ? "ul" : "ol";
            if (listType !== nextType) {
                closeList();
                listType = nextType;
                output.push(`<${listType}>`);
            }
            output.push(`<li>${inlineMarkdown((unordered || ordered)[1])}</li>`);
        } else {
            closeList();
            paragraph.push(trimmed);
        }
    });

    closeParagraph();
    closeList();
    return output.join("");
}

function addMarkdownPreview(contentInput) {
    const help = document.createElement("small");
    help.className = "markdown-help";
    help.innerHTML =
        "Markdown: <code>**vet**</code>, <code>*cursief*</code>, " +
        "<code># kop</code>, <code>- lijst</code> en " +
        "<code>[link](https://voorbeeld.nl)</code>.";

    const preview = document.createElement("section");
    preview.className = "markdown-preview";
    preview.innerHTML = `
        <h3>Voorbeeld</h3>
        <div class="markdown-preview-content"></div>
    `;

    contentInput.insertAdjacentElement("afterend", help);
    help.insertAdjacentElement("afterend", preview);

    const previewContent = preview.querySelector(".markdown-preview-content");

    const updatePreview = () => {
        const value = contentInput.value.trim();
        previewContent.innerHTML = value
            ? renderMarkdown(value)
            : '<p class="preview-empty">Je Markdown-opmaak verschijnt hier.</p>';
    };

    contentInput.addEventListener("input", updatePreview);
    updatePreview();
}

function leesBestandAlsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });
}

async function publiceerNieuwsbericht(payload) {
    const response = await fetch(NIEUWSBERICHTEN_URL, {
        method: "POST",
        headers: {
            Accept: "application/json",
            "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const message = await response.text();
        throw new Error(message || `Nieuwsbericht kon niet worden gepubliceerd (${response.status}).`);
    }

    return response.status === 204 ? null : response.json();
}

document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("#new-post-form");
    const imageInput = document.querySelector("#post-image");
    const imageName = document.querySelector("#image-name");
    const contentInput = document.querySelector("#post-content");
    const titleInput = document.querySelector("#post-title");
    const descriptionInput = document.querySelector("#post-description");
    const newsletterInput = document.querySelector("#newsletter");

    if (!form || !contentInput) return;

    addMarkdownPreview(contentInput);

    imageInput?.addEventListener("change", () => {
        imageName.textContent = imageInput.files?.[0]?.name || "JPG of PNG tot 10 MB";
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (!form.reportValidity()) return;

        const title = titleInput.value.trim();
        const description = descriptionInput.value.trim();
        const content = contentInput.value.trim();
        const selectedImage = imageInput?.files?.[0];
        const submitButton = form.querySelector('[type="submit"]');

        if (!title || !description || !content) {
            form.reportValidity();
            return;
        }

        if (selectedImage) {
            if (!["image/png", "image/jpeg"].includes(selectedImage.type)) {
                alert("Gebruik een JPG- of PNG-bestand.");
                return;
            }

            if (selectedImage.size > 10 * 1024 * 1024) {
                alert("De afbeelding mag maximaal 10 MB groot zijn.");
                return;
            }
        }

        submitButton.disabled = true;
        submitButton.textContent = "Publiceren...";

        try {
            const thumbnailImage = selectedImage
                ? await leesBestandAlsDataUrl(selectedImage)
                : "../../Images/schoolkids.png";

            const payload = {
                medewerkersaccountId: MEDEWERKERSACCOUNT_ID,
                nieuwsTitel: title,
                beschrijving: description,
                thumbnailImage,
                inhoud: content,
                nieuwsbriefUpdate: Boolean(newsletterInput?.checked)
            };

            const created = await publiceerNieuwsbericht(payload);
            const nieuwsberichtId = created?.nieuwsberichtId ?? created?.id;

            window.location.href = nieuwsberichtId
                ? `communicatieBeheerEditPost.html?artikel=${encodeURIComponent(nieuwsberichtId)}`
                : "communicatiebeheerMedewerkers.html";
        } catch (error) {
            console.error("Nieuwsbericht publiceren mislukt:", error);
            alert(`Nieuwsbericht publiceren mislukt: ${error.message}`);
            submitButton.disabled = false;
            submitButton.textContent = "➤ Publiceer post";
        }
    });
});
