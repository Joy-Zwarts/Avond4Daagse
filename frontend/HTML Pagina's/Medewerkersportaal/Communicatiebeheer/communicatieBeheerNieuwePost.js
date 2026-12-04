const POSTS_KEY = "avond4daagse-communicatieberichten";

function getPosts() {
    try {
        const posts = JSON.parse(localStorage.getItem(POSTS_KEY) || "[]");
        return Array.isArray(posts) ? posts : [];
    } catch {
        return [];
    }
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
        if (paragraph.length) {
            output.push(`<p>${paragraph.map(inlineMarkdown).join("<br>")}</p>`);
            paragraph = [];
        }
    };

    const closeList = () => {
        if (listType) {
            output.push(`</${listType}>`);
            listType = null;
        }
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

document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("#new-post-form");
    const imageInput = document.querySelector("#post-image");
    const imageName = document.querySelector("#image-name");
    const contentInput = document.querySelector("#post-content");

    if (!form || !contentInput) return;

    addMarkdownPreview(contentInput);

    imageInput?.addEventListener("change", () => {
        imageName.textContent = imageInput.files[0]?.name || "JPG of PNG tot 10 MB";
    });

    form.addEventListener("submit", event => {
        event.preventDefault();

        const title = document.querySelector("#post-title").value.trim();
        const description = document.querySelector("#post-description").value.trim();
        const content = contentInput.value.trim();

        if (!title || !description || !content) {
            form.reportValidity();
            return;
        }

        const selectedImage = imageInput?.files[0];

        const savePost = afbeelding => {
            const post = {
                id: `post-${Date.now()}`,
                datum: new Intl.DateTimeFormat("nl-NL", { dateStyle: "long" }).format(new Date()),
                titel: title,
                beschrijving: description,
                inhoud: content,
                afbeelding: afbeelding || "../../Images/schoolkids.png",
                alt: title,
                nieuwsbrief: document.querySelector("#newsletter")?.checked || false
            };

            const posts = getPosts();
            posts.unshift(post);
            localStorage.setItem(POSTS_KEY, JSON.stringify(posts));
            window.location.href = `communicatieBeheerEditPost.html?artikel=${encodeURIComponent(post.id)}`;
        };

        if (!selectedImage) {
            savePost("");
            return;
        }

        const reader = new FileReader();
        reader.addEventListener("load", () => savePost(reader.result));
        reader.readAsDataURL(selectedImage);
    });
});