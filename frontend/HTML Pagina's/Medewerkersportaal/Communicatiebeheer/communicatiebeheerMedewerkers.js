const POSTS_KEY = "avond4daagse-communicatieberichten";
const POSTS_JSON_URL = "./communicatieberichten.json";

const escapeHtml = (value = "") => String(value).replace(/[&<>'"]/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;"
}[character]));

function getSavedPosts() {
    try {
        const saved = JSON.parse(localStorage.getItem(POSTS_KEY) || "[]");
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

function mergePosts(jsonPosts) {
    const savedPosts = getSavedPosts();
    const savedById = new Map(savedPosts.map(post => [String(post.id), post]));

    return jsonPosts.map(post => savedById.get(String(post.id)) || post)
        .concat(savedPosts.filter(saved => !jsonPosts.some(post => String(post.id) === String(saved.id))));
}

function postTemplate(post) {
    const id = encodeURIComponent(post.id || crypto.randomUUID());
    const image = escapeHtml(post.afbeelding || "../../Images/schoolkids.png");
    const alt = escapeHtml(post.alt || post.titel || "Nieuwsbericht");

    return `
        <article class="card post">
            <div class="post-image">
                <img class="newsCover" src="${image}" alt="${alt}">
            </div>
            <h2>${escapeHtml(post.titel || "Zonder titel")}</h2>
            <p>${escapeHtml(post.beschrijving || "")}</p>
            <a class="read-more" href="communicatieBeheerEditPost.html?artikel=${id}">
                Lees meer <span aria-hidden="true">→</span>
            </a>
        </article>`;
}

async function loadPosts() {
    const list = document.querySelector(".post-list");
    if (!list) return;

    try {
        const response = await fetch(POSTS_JSON_URL, { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const jsonPosts = await response.json();
        const posts = mergePosts(Array.isArray(jsonPosts) ? jsonPosts : []);
        list.innerHTML = posts.length
            ? posts.map(postTemplate).join("")
            : "<p>Er zijn nog geen nieuwsberichten.</p>";
    } catch (error) {
        const posts = getSavedPosts();
        list.innerHTML = posts.length
            ? posts.map(postTemplate).join("")
            : `<p class="load-error">De nieuwsberichten konden niet worden geladen. Open deze pagina via een lokale webserver.</p>`;
        console.error("Fout bij laden van communicatieberichten.json:", error);
    }
}

document.addEventListener("DOMContentLoaded", loadPosts);