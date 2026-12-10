const API_BASE_URL = "http://localhost:8080/api";
const NIEUWSBERICHTEN_URL = `${API_BASE_URL}/Nieuwsberichten`;
const FALLBACK_IMAGE = "../../Images/schoolkids.png";

const $ = selector => document.querySelector(selector);

function escapeHtml(value = "") {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function getNewsId(item) {
    return item?.nieuwsberichtId ?? item?.id ?? null;
}

function getNewsTitle(item) {
    return item?.nieuwsTitel ?? item?.titel ?? "Zonder titel";
}

function getNewsDescription(item) {
    return item?.beschrijving ?? item?.Beschrijving ?? "";
}

function getNewsContent(item) {
    return item?.inhoud ?? item?.content ?? "";
}

function resolveImage(value) {
    if (!value) return FALLBACK_IMAGE;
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
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function renderMarkdown(markdown = "") {
    const lines = escapeHtml(markdown)
        .replace(/\r\n?/g, "\n")
        .split("\n");

    const output = [];
    let paragraph = [];
    let listType = null;
    let inCode = false;
    let codeLines = [];

    const inlineMarkdown = value => value
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
            '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/__([^_]+)__/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>")
        .replace(/_([^_]+)_/g, "<em>$1</em>");

    const closeParagraph = () => {
        if (!paragraph.length) return;
        output.push(`<p>${inlineMarkdown(paragraph.join("<br>"))}</p>`);
        paragraph = [];
    };

    const closeList = () => {
        if (!listType) return;
        output.push(`</${listType}>`);
        listType = null;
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
            const level = heading[1].length + 2;
            output.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
        } else if (unordered || ordered) {
            closeParagraph();
            const nextListType = ordered ? "ol" : "ul";

            if (listType !== nextListType) {
                closeList();
                listType = nextListType;
                output.push(`<${listType}>`);
            }

            output.push(`<li>${inlineMarkdown((unordered || ordered)[1])}</li>`);
        } else if (!line.trim()) {
            closeParagraph();
            closeList();
        } else {
            paragraph.push(line);
        }
    });

    closeParagraph();
    closeList();

    if (inCode) {
        output.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
    }

    return output.join("");
}

async function loadNewsArticle(id) {
    if (!id) throw new Error("Geen nieuwsbericht geselecteerd.");

    const response = await fetch(
        `${NIEUWSBERICHTEN_URL}/${encodeURIComponent(id)}`,
        {
            headers: { Accept: "application/json" },
            cache: "no-store"
        }
    );

    if (!response.ok) {
        throw new Error(`Nieuwsbericht laden mislukt (${response.status}).`);
    }

    return response.json();
}

function renderArticle(article) {
    const title = getNewsTitle(article);
    const image = $("#newsImage");
    const content = getNewsContent(article);

    document.title = `${title} | Avond4Daagse Den Haag`;
    $("#newsDate").textContent = formatDate(article.publicatieDatum);
    $("#newsTitle").textContent = title;
    $("#newsContent").innerHTML = renderMarkdown(content);

    image.src = resolveImage(article.thumbnailImage ?? article.afbeelding);
    image.alt = title;
}

function renderError(message) {
    $("#newsDate").textContent = "";
    $("#newsTitle").textContent = "Nieuwsbericht niet gevonden";
    $("#newsContent").innerHTML = `<p>${escapeHtml(message)}</p>`;
    $("#newsImage").src = FALLBACK_IMAGE;
    $("#newsImage").alt = "Nieuwsbericht niet beschikbaar";
}

async function initialize() {
    const articleId = new URLSearchParams(window.location.search).get("artikel");

    try {
        const article = await loadNewsArticle(articleId);
        renderArticle(article);
    } catch (error) {
        console.error("Nieuwsbericht kon niet worden geladen:", error);
        renderError("Dit nieuwsbericht bestaat niet of kon niet worden geladen.");
    }
}

document.addEventListener("DOMContentLoaded", initialize);
