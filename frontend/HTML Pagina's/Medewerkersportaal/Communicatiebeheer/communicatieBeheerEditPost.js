const API_BASE_URL = "http://localhost:8080/api";
const NIEUWSBERICHTEN_URL = `${API_BASE_URL}/Nieuwsberichten`;
const postId = new URLSearchParams(window.location.search).get("artikel");

let post = null;
let selectedImage = "";

const $ = selector => document.querySelector(selector);

function escapeHtml(value = "") {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function postIdValue(item) {
    return item?.nieuwsberichtId ?? item?.id ?? null;
}

function postTitle(item) {
    return item?.nieuwsTitel ?? item?.titel ?? "Zonder titel";
}

function postDescription(item) {
    return item?.beschrijving ?? item?.Beschrijving ?? "";
}

function postContent(item) {
    return item?.inhoud ?? "";
}

function postImage(item) {
    const value = item?.thumbnailImage ?? item?.afbeelding ?? "";
    if (!value) return "../../Images/schoolkids.png";
    if (/^(https?:|data:image\/)/i.test(value)) return value;

    const marker = "Images/";
    const markerIndex = value.indexOf(marker);
    if (markerIndex >= 0) {
        const file = value.slice(markerIndex + marker.length);
        return `../../Images/${file.split("/").map(encodeURIComponent).join("/")}`;
    }

    return value.startsWith("/")
        ? value
        : `../../${value.split("/").map(encodeURIComponent).join("/")}`;
}

function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("nl-NL", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
}

function renderMarkdown(markdown = "") {
    const lines = escapeHtml(markdown).replace(/\r\n?/g, "\n").split("\n");
    const output = [];
    let listType = null;
    let inCode = false;
    let codeLines = [];
    let paragraph = [];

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

    lines.forEach(line => {
        if (line.trim() === "```") {
            closeParagraph();
            closeList();
            if (inCode) {
                output.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
                codeLines = [];
            }
            inCode = !inCode;
            return;
        }

        if (inCode) {
            codeLines.push(line);
            return;
        }

        const heading = line.match(/^(#{1,3})\s+(.+)$/);
        const unordered = line.match(/^\s*[-*]\s+(.+)$/);
        const ordered = line.match(/^\s*\d+\.\s+(.+)$/);

        if (heading) {
            closeParagraph();
            closeList();
            const level = heading[1].length;
            output.push(`<h${level + 2}>${inline(heading[2])}</h${level + 2}>`);
        } else if (unordered || ordered) {
            closeParagraph();
            const nextType = ordered ? "ol" : "ul";
            if (listType && listType !== nextType) closeList();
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
    });

    closeParagraph();
    closeList();
    if (inCode) output.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
    return output.join("");
}

function setMessage(selector, message, type = "success") {
    const element = $(selector);
    if (!element) return;
    element.textContent = message;
    element.className = `message ${type}`;
}

function render() {
    if (!post) {
        setMessage("#load-message", "Dit nieuwsbericht bestaat niet of is verwijderd.", "error");
        $("#edit-button").hidden = true;
        $("#edit-form").hidden = true;
        return;
    }

    document.title = `${postTitle(post)} | Communicatiebeheer`;
    $("#load-message").textContent = "";
    $("#news-date").textContent = formatDate(post.publicatieDatum);
    $("#news-title").textContent = postTitle(post);
    $("#news-description").textContent = postDescription(post);
    $("#news-image").src = postImage(post);
    $("#news-image").alt = postTitle(post);
    $("#news-content").innerHTML = renderMarkdown(postContent(post));
}

function openEdit() {
    if (!post) return;

    $("#edit-title").value = postTitle(post);
    $("#edit-description").value = postDescription(post);
    $("#edit-content").value = postContent(post);
    selectedImage = post.thumbnailImage ?? post.afbeelding ?? "";

    if (selectedImage) {
        $("#edit-image-preview").src = postImage(post);
        $("#edit-image-preview").hidden = false;
        $("#edit-upload").classList.add("has-image");
        $("#edit-image-name").textContent = "Huidige coverfoto — kies een nieuw bestand om te vervangen";
    } else {
        $("#edit-image-preview").hidden = true;
        $("#edit-upload").classList.remove("has-image");
        $("#edit-image-name").textContent = "JPG of PNG tot 10 MB";
    }

    updateMarkdownPreview();
    $("#edit-form").hidden = false;
    $("#edit-button").hidden = true;
    $("#save-message").textContent = "";
    $("#edit-form").scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeEdit() {
    $("#edit-form").hidden = true;
    $("#edit-button").hidden = false;
    $("#save-message").textContent = "";
}

function updateMarkdownPreview() {
    const preview = $("#edit-markdown-preview");
    const content = $("#edit-content")?.value.trim() ?? "";
    if (!preview) return;
    preview.innerHTML = content
        ? renderMarkdown(content)
        : '<p class="preview-empty">Je voorbeeld verschijnt hier.</p>';
}

function handleImageFile(file) {
    if (!file) return;

    if (!/^image\/(png|jpeg)$/.test(file.type)) {
        setMessage("#save-message", "Gebruik een JPG- of PNG-bestand.", "error");
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        setMessage("#save-message", "De afbeelding mag maximaal 10 MB groot zijn.", "error");
        return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", () => {
        selectedImage = reader.result;
        $("#edit-image-preview").src = reader.result;
        $("#edit-image-preview").hidden = false;
        $("#edit-upload").classList.add("has-image");
        $("#edit-image-name").textContent = file.name;
        setMessage("#save-message", "Nieuwe coverfoto geselecteerd.", "success");
    });
    reader.readAsDataURL(file);
}

async function loadPost() {
    if (!postId) {
        render();
        return;
    }

    try {
        const response = await fetch(`${NIEUWSBERICHTEN_URL}/${encodeURIComponent(postId)}`, {
            headers: { Accept: "application/json" },
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error(`Nieuwsbericht kon niet worden geladen (${response.status}).`);
        }

        post = await response.json();
        render();
    } catch (error) {
        console.error("Nieuwsbericht kon niet worden geladen:", error);
        setMessage("#load-message", error.message, "error");
    }
}

async function updatePost(event) {
    event.preventDefault();
    if (!post) return;

    const title = $("#edit-title").value.trim();
    const description = $("#edit-description").value.trim();
    const content = $("#edit-content").value.trim();

    if (!title || !description || !content) {
        setMessage("#save-message", "Vul titel, beschrijving en inhoud in.", "error");
        return;
    }

    const id = postIdValue(post);
    const payload = {
        nieuwsberichtId: id,
        medewerkersaccountId: post.medewerkersaccountId ?? post.MedewerkersaccountId,
        nieuwsTitel: title,
        beschrijving: description,
        thumbnailImage: selectedImage || post.thumbnailImage || post.afbeelding || "",
        inhoud: content,
        nieuwsbriefUpdate: post.nieuwsbriefUpdate ?? post.NieuwsbriefUpdate ?? false
    };

    if (!payload.medewerkersaccountId) {
        setMessage("#save-message", "Het medewerkersaccount ontbreekt.", "error");
        return;
    }

    const submit = $("#edit-form button[type='submit']");
    submit.disabled = true;

    try {
        const response = await fetch(`${NIEUWSBERICHTEN_URL}/${encodeURIComponent(id)}`, {
            method: "PUT",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const message = await response.text();
            throw new Error(message || `Opslaan mislukt (${response.status}).`);
        }

        post = await response.json();
        render();
        closeEdit();
        setMessage("#save-message", "Wijzigingen opgeslagen.", "success");
    } catch (error) {
        console.error("Nieuwsbericht opslaan mislukt:", error);
        setMessage("#save-message", error.message, "error");
    } finally {
        submit.disabled = false;
    }
}

const imageFileInput = $("#edit-image-file");
const imageUpload = $("#edit-upload");

imageFileInput?.addEventListener("change", () => {
    handleImageFile(imageFileInput.files?.[0]);
});

["dragenter", "dragover"].forEach(eventName => {
    imageUpload?.addEventListener(eventName, event => {
        event.preventDefault();
        imageUpload.classList.add("is-dragging");
    });
});

["dragleave", "drop"].forEach(eventName => {
    imageUpload?.addEventListener(eventName, event => {
        event.preventDefault();
        imageUpload.classList.remove("is-dragging");
    });
});

imageUpload?.addEventListener("drop", event => {
    handleImageFile(event.dataTransfer.files?.[0]);
});

$("#edit-content")?.addEventListener("input", updateMarkdownPreview);
$("#edit-button")?.addEventListener("click", openEdit);
$("#cancel-edit")?.addEventListener("click", closeEdit);
$("#edit-form")?.addEventListener("submit", updatePost);

document.addEventListener("DOMContentLoaded", loadPost);
