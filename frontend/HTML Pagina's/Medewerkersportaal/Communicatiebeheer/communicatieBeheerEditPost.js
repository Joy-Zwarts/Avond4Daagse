const POSTS_KEY = "avond4daagse-communicatieberichten";
const JSON_URL = "./communicatieberichten.json";
const postId = new URLSearchParams(window.location.search).get("artikel");

const $ = selector => document.querySelector(selector);

const imageFileInput = document.querySelector("#edit-image-file");
const imageUpload = document.querySelector("#edit-upload");
const imagePreview = document.querySelector("#edit-image-preview");
const imageName = document.querySelector("#edit-image-name");

function handleImageFile(file) {
    if (!file) return;

    if (!file.type.match(/^image\/(png|jpeg)$/)) {
        $("#save-message").textContent = "Gebruik een JPG- of PNG-bestand.";
        $("#save-message").className = "message error";
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        $("#save-message").textContent = "De afbeelding mag maximaal 10 MB groot zijn.";
        $("#save-message").className = "message error";
        return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", () => {
        selectedImage = reader.result;
        imagePreview.src = reader.result;
        imagePreview.hidden = false;
        imageUpload.classList.add("has-image");
        imageName.textContent = file.name;
        $("#save-message").textContent = "Nieuwe coverfoto geselecteerd.";
        $("#save-message").className = "message success";
    });
    reader.readAsDataURL(file);
}

imageFileInput?.addEventListener("change", () => {
    handleImageFile(imageFileInput.files[0]);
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
    handleImageFile(event.dataTransfer.files[0]);
});
let post = null;
let selectedImage = "";

function getSavedPosts() {
    try {
        const posts = JSON.parse(localStorage.getItem(POSTS_KEY) || "[]");
        return Array.isArray(posts) ? posts : [];
    } catch {
        return [];
    }
}

function savePosts(posts) {
    localStorage.setItem(POSTS_KEY, JSON.stringify(posts));
}

function escapeHtml(value = "") {
    return String(value).replace(/[&<>'"]/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "'": "&#39;",
        '"': "&quot;"
    }[character]));
}

function renderMarkdown(markdown = "") {
    const lines = escapeHtml(markdown).replace(/\r\n?/g, "\n").split("\n");
    const output = [];
    let inList = false;
    let inCode = false;
    let codeLines = [];
    let paragraph = [];

    const inline = value => value
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/__([^_]+)__/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>")
        .replace(/_([^_]+)_/g, "<em>$1</em>");

    const closeList = () => {
        if (inList) {
            output.push("</ul>");
            inList = false;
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
        const unorderedItem = line.match(/^\s*[-*]\s+(.+)$/);
        const orderedItem = line.match(/^\s*\d+\.\s+(.+)$/);

        if (heading) {
            closeParagraph();
            closeList();
            const level = heading[1].length;
            output.push(`<h${level + 2}>${inline(heading[2])}</h${level + 2}>`);
        } else if (unorderedItem || orderedItem) {
            closeParagraph();
            const listTag = orderedItem ? "ol" : "ul";
            if (!inList) {
                output.push(`<${listTag}>`);
                inList = true;
            }
            output.push(`<li>${inline((unorderedItem || orderedItem)[1])}</li>`);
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

function updateMarkdownPreview() {
    const preview = $("#edit-markdown-preview");
    const content = $("#edit-content")?.value || "";

    if (!preview) return;

    preview.innerHTML = content.trim()
        ? renderMarkdown(content)
        : '<p class="preview-empty">Je voorbeeld verschijnt hier.</p>';
}

function render() {
    if (!post) {
        $("#load-message").textContent = "Dit nieuwsbericht bestaat niet of is verwijderd.";
        $("#edit-button").hidden = true;
        $("#edit-form").hidden = true;
        return;
    }

    document.title = `${post.titel || "Nieuwsbericht"} | Communicatiebeheer`;
    $("#load-message").textContent = "";
    $("#news-date").textContent = post.datum || post.date || "";
    $("#news-title").textContent = post.titel || "Zonder titel";
    $("#news-description").textContent = post.beschrijving || "";
    $("#news-image").src = post.afbeelding || "../../Images/schoolkids.png";
    $("#news-image").alt = post.alt || post.titel || "Nieuwsbericht";

    const content = post.inhoud || post.beschrijving || "";
    $("#news-content").innerHTML = renderMarkdown(content);
}

function openEdit() {
    if (!post) return;

    $("#edit-title").value = post.titel || "";
    $("#edit-description").value = post.beschrijving || "";
    $("#edit-content").value = post.inhoud || post.beschrijving || "";
    selectedImage = post.afbeelding || "../../Images/schoolkids.png";

    if (post.afbeelding) {
        imagePreview.src = post.afbeelding;
        imagePreview.hidden = false;
        imageUpload.classList.add("has-image");
        imageName.textContent = "Huidige coverfoto — kies een nieuw bestand om te vervangen";
    } else {
        imagePreview.hidden = true;
        imageUpload.classList.remove("has-image");
        imageName.textContent = "JPG of PNG tot 10 MB";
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

$("#edit-content")?.addEventListener("input", updateMarkdownPreview);

$("#edit-button").addEventListener("click", openEdit);
$("#cancel-edit").addEventListener("click", closeEdit);

$("#edit-form").addEventListener("submit", event => {
    event.preventDefault();

    const updated = {
        ...post,
        titel: $("#edit-title").value.trim(),
        beschrijving: $("#edit-description").value.trim(),
        inhoud: $("#edit-content").value.trim(),
        afbeelding: selectedImage || post.afbeelding || "../../Images/schoolkids.png"
    };

    if (!updated.titel || !updated.beschrijving || !updated.inhoud) {
        $("#save-message").textContent = "Vul titel, beschrijving en inhoud in.";
        $("#save-message").className = "message error";
        return;
    }

    const posts = getSavedPosts().filter(item => String(item.id) !== String(updated.id));
    posts.push(updated);
    savePosts(posts);
    post = updated;
    render();
    closeEdit();
    $("#save-message").textContent = "Wijzigingen opgeslagen.";
    $("#save-message").className = "message success";
});

async function loadPost() {
    post = getSavedPosts().find(item => String(item.id) === String(postId));

    if (!post) {
        try {
            const response = await fetch(JSON_URL, { cache: "no-store" });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const posts = await response.json();
            post = Array.isArray(posts)
                ? posts.find(item => String(item.id) === String(postId))
                : null;
        } catch (error) {
            console.error("Nieuwsbericht kon niet worden geladen:", error);
        }
    }

    render();
}

loadPost();