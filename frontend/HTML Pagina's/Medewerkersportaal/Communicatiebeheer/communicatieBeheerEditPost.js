const API_ROOT = String(
    window.AVOND4DAAGSE_API_BASE_URL || "http://localhost:8080"
).replace(/\/$/, "");

const API_URL = `${API_ROOT}/api`;
const NIEUWSBERICHTEN_URL =
    `${API_URL}/Nieuwsberichten`;

const postId =
    new URLSearchParams(window.location.search)
        .get("artikel");

let post = null;
let selectedImage = "";
let canEditNews = false;

const $ = selector =>
    document.querySelector(selector);

function escapeHtml(value = "") {
    return String(value ?? "").replace(
        /[&<>"']/g,
        character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]
    );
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
        "../inlogpaginaMedewerkers.html";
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

async function apiRequest(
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
        `${API_URL}${path}`,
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
            return apiRequest(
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

    const responseText =
        await response.text();

    let result = null;

    try {
        result = responseText
            ? JSON.parse(responseText)
            : null;
    } catch {
        result = responseText;
    }

    if (response.status === 403) {
        throw new Error(
            "Je hebt geen toestemming om dit nieuwsbericht te beheren."
        );
    }

    if (!response.ok) {
        const message =
            typeof result === "string"
                ? result
                : result?.detail ||
                  result?.title ||
                  result?.message ||
                  responseText ||
                  `API-fout (${response.status}).`;

        throw new Error(message);
    }

    return response.status === 204
        ? null
        : result;
}

function getPermissionValue(permission) {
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
        await apiRequest("/me");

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
                    .map(getPermissionValue)
                    .filter(Boolean)
                    .map(permission =>
                        String(permission)
                            .trim()
                            .toUpperCase()
                    )
                : []
        );

    canEditNews =
        permissionSet.has(
            "NIEUWSBERICHTEN_AANPASSEN"
        );

    const editButton =
        $("#edit-button");

    if (editButton) {
        editButton.hidden =
            !canEditNews;

        editButton.disabled =
            !canEditNews;

        editButton.style.display =
            canEditNews ? "" : "none";
    }

    const editForm =
        $("#edit-form");

    if (!canEditNews && editForm) {
        editForm.hidden = true;
    }

    console.log(
        "Nieuwsbericht-permissions:",
        [...permissionSet]
    );

    console.log(
        "Kan nieuwsberichten aanpassen:",
        canEditNews
    );
}

function postIdValue(item) {
    return item?.nieuwsberichtId ??
        item?.id ??
        null;
}

function postTitle(item) {
    return item?.nieuwsTitel ??
        item?.titel ??
        "Zonder titel";
}

function postDescription(item) {
    return item?.beschrijving ??
        item?.Beschrijving ??
        "";
}

function postContent(item) {
    return item?.inhoud ??
        "";
}

function postImage(item) {
    const value =
        item?.thumbnailImage ??
        item?.afbeelding ??
        "";

    if (!value) {
        return "../../Images/schoolkids.png";
    }

    if (
        /^(https?:|data:image\/)/i
            .test(value)
    ) {
        return value;
    }

    const marker = "Images/";
    const markerIndex =
        value.indexOf(marker);

    if (markerIndex >= 0) {
        const file =
            value.slice(
                markerIndex + marker.length
            );

        return `../../Images/${file
            .split("/")
            .map(encodeURIComponent)
            .join("/")}`;
    }

    return value.startsWith("/")
        ? value
        : `../../${value
            .split("/")
            .map(encodeURIComponent)
            .join("/")}`;
}

function formatDate(value) {
    if (!value) {
        return "";
    }

    const date =
        new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toLocaleDateString(
        "nl-NL",
        {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        }
    );
}

function renderMarkdown(markdown = "") {
    const lines =
        escapeHtml(markdown)
            .replace(/\r\n?/g, "\n")
            .split("\n");

    const output = [];
    let listType = null;
    let inCode = false;
    let codeLines = [];
    let paragraph = [];

    function inline(value) {
        return value
            .replace(
                /`([^`]+)`/g,
                "<code>$1</code>"
            )
            .replace(
                /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
                '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
            )
            .replace(
                /\*\*([^*]+)\*\*/g,
                "<strong>$1</strong>"
            )
            .replace(
                /__([^_]+)__/g,
                "<strong>$1</strong>"
            )
            .replace(
                /\*([^*]+)\*/g,
                "<em>$1</em>"
            )
            .replace(
                /_([^_]+)_/g,
                "<em>$1</em>"
            );
    }

    function closeList() {
        if (!listType) {
            return;
        }

        output.push(`</${listType}>`);
        listType = null;
    }

    function closeParagraph() {
        if (!paragraph.length) {
            return;
        }

        output.push(
            `<p>${inline(
                paragraph.join("<br>")
            )}</p>`
        );

        paragraph = [];
    }

    lines.forEach(line => {
        if (line.trim() === "```") {
            closeParagraph();
            closeList();

            if (inCode) {
                output.push(
                    `<pre><code>${escapeHtml(
                        codeLines.join("\n")
                    )}</code></pre>`
                );

                codeLines = [];
            }

            inCode = !inCode;
            return;
        }

        if (inCode) {
            codeLines.push(line);
            return;
        }

        const heading =
            line.match(
                /^(#{1,3})\s+(.+)$/
            );

        const unordered =
            line.match(
                /^\s*[-*]\s+(.+)$/
            );

        const ordered =
            line.match(
                /^\s*\d+\.\s+(.+)$/
            );

        if (heading) {
            closeParagraph();
            closeList();

            const level =
                heading[1].length;

            output.push(
                `<h${level + 2}>${inline(
                    heading[2]
                )}</h${level + 2}>`
            );

            return;
        }

        if (unordered || ordered) {
            closeParagraph();

            const nextType =
                ordered ? "ol" : "ul";

            if (
                listType &&
                listType !== nextType
            ) {
                closeList();
            }

            if (!listType) {
                listType = nextType;
                output.push(
                    `<${listType}>`
                );
            }

            output.push(
                `<li>${inline(
                    (unordered || ordered)[1]
                )}</li>`
            );

            return;
        }

        if (!line.trim()) {
            closeParagraph();
            closeList();
            return;
        }

        paragraph.push(line);
    });

    closeParagraph();
    closeList();

    if (inCode) {
        output.push(
            `<pre><code>${escapeHtml(
                codeLines.join("\n")
            )}</code></pre>`
        );
    }

    return output.join("");
}

function setMessage(
    selector,
    message,
    type = "success"
) {
    const element =
        $(selector);

    if (!element) {
        return;
    }

    element.textContent =
        message;

    element.className =
        `message ${type}`;
}

function render() {
    if (!post) {
        setMessage(
            "#load-message",
            "Dit nieuwsbericht bestaat niet of is verwijderd.",
            "error"
        );

        const editButton =
            $("#edit-button");

        if (editButton) {
            editButton.hidden = true;
        }

        const editForm =
            $("#edit-form");

        if (editForm) {
            editForm.hidden = true;
        }

        return;
    }

    document.title =
        `${postTitle(post)} | Communicatiebeheer`;

    $("#load-message").textContent =
        "";

    $("#news-date").textContent =
        formatDate(
            post.publicatieDatum
        );

    $("#news-title").textContent =
        postTitle(post);

    $("#news-description").textContent =
        postDescription(post);

    $("#news-image").src =
        postImage(post);

    $("#news-image").alt =
        postTitle(post);

    $("#news-content").innerHTML =
        renderMarkdown(
            postContent(post)
        );
}

function openEdit() {
    if (!canEditNews || !post) {
        return;
    }

    $("#edit-title").value =
        postTitle(post);

    $("#edit-description").value =
        postDescription(post);

    $("#edit-content").value =
        postContent(post);

    selectedImage =
        post.thumbnailImage ??
        post.afbeelding ??
        "";

    if (selectedImage) {
        $("#edit-image-preview").src =
            postImage(post);

        $("#edit-image-preview").hidden =
            false;

        $("#edit-upload").classList.add(
            "has-image"
        );

        $("#edit-image-name").textContent =
            "Huidige coverfoto — kies een nieuw bestand om te vervangen";
    } else {
        $("#edit-image-preview").hidden =
            true;

        $("#edit-upload").classList.remove(
            "has-image"
        );

        $("#edit-image-name").textContent =
            "JPG of PNG tot 10 MB";
    }

    updateMarkdownPreview();

    $("#edit-form").hidden =
        false;

    $("#edit-button").hidden =
        true;

    $("#save-message").textContent =
        "";

    $("#edit-form").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

function closeEdit() {
    $("#edit-form").hidden =
        true;

    $("#edit-button").hidden =
        !canEditNews;

    $("#save-message").textContent =
        "";
}

function updateMarkdownPreview() {
    const preview =
        $("#edit-markdown-preview");

    const content =
        $("#edit-content")?.value.trim() ??
        "";

    if (!preview) {
        return;
    }

    preview.innerHTML =
        content
            ? renderMarkdown(content)
            : `
                <p class="preview-empty">
                    Je voorbeeld verschijnt hier.
                </p>
            `;
}

function handleImageFile(file) {
    if (!file) {
        return;
    }

    if (
        !/^image\/(png|jpeg)$/
            .test(file.type)
    ) {
        setMessage(
            "#save-message",
            "Gebruik een JPG- of PNG-bestand.",
            "error"
        );

        return;
    }

    if (
        file.size >
        10 * 1024 * 1024
    ) {
        setMessage(
            "#save-message",
            "De afbeelding mag maximaal 10 MB groot zijn.",
            "error"
        );

        return;
    }

    const reader =
        new FileReader();

    reader.addEventListener(
        "load",
        () => {
            selectedImage =
                reader.result;

            $("#edit-image-preview").src =
                reader.result;

            $("#edit-image-preview").hidden =
                false;

            $("#edit-upload").classList.add(
                "has-image"
            );

            $("#edit-image-name").textContent =
                file.name;

            setMessage(
                "#save-message",
                "Nieuwe coverfoto geselecteerd.",
                "success"
            );
        }
    );

    reader.readAsDataURL(file);
}

async function loadPost() {
    if (!postId) {
        render();
        return;
    }

    try {
        post =
            await apiRequest(
                `/Nieuwsberichten/${encodeURIComponent(
                    postId
                )}`
            );

        render();
    } catch (error) {
        console.error(
            "Nieuwsbericht kon niet worden geladen:",
            error
        );

        setMessage(
            "#load-message",
            error.message,
            "error"
        );
    }
}

async function updatePost(event) {
    event.preventDefault();

    if (!canEditNews || !post) {
        return;
    }

    const title =
        $("#edit-title").value.trim();

    const description =
        $("#edit-description").value.trim();

    const content =
        $("#edit-content").value.trim();

    if (!title || !description || !content) {
        setMessage(
            "#save-message",
            "Vul titel, beschrijving en inhoud in.",
            "error"
        );

        return;
    }

    const id =
        postIdValue(post);

    const payload = {
        nieuwsberichtId: id,

        medewerkersaccountId:
            post.medewerkersaccountId ??
            post.MedewerkersaccountId,

        nieuwsTitel:
            title,

        beschrijving:
            description,

        thumbnailImage:
            selectedImage ||
            post.thumbnailImage ||
            post.afbeelding ||
            "",

        inhoud:
            content,

        nieuwsbriefUpdate:
            post.nieuwsbriefUpdate ??
            post.NieuwsbriefUpdate ??
            false
    };

    if (!payload.medewerkersaccountId) {
        setMessage(
            "#save-message",
            "Het medewerkersaccount ontbreekt.",
            "error"
        );

        return;
    }

    const submit =
        $("#edit-form button[type='submit']");

    submit.disabled =
        true;

    try {
        post =
            await apiRequest(
                `/Nieuwsberichten/${encodeURIComponent(
                    id
                )}`,
                {
                    method: "PUT",
                    body: JSON.stringify(payload)
                }
            );

        render();
        closeEdit();

        setMessage(
            "#save-message",
            "Wijzigingen opgeslagen.",
            "success"
        );
    } catch (error) {
        console.error(
            "Nieuwsbericht opslaan mislukt:",
            error
        );

        setMessage(
            "#save-message",
            error.message,
            "error"
        );
    } finally {
        submit.disabled =
            false;
    }
}

function bindEvents() {
    const imageFileInput =
        $("#edit-image-file");

    const imageUpload =
        $("#edit-upload");

    imageFileInput?.addEventListener(
        "change",
        () => {
            handleImageFile(
                imageFileInput.files?.[0]
            );
        }
    );

    ["dragenter", "dragover"].forEach(
        eventName => {
            imageUpload?.addEventListener(
                eventName,
                event => {
                    event.preventDefault();
                    imageUpload.classList.add(
                        "is-dragging"
                    );
                }
            );
        }
    );

    ["dragleave", "drop"].forEach(
        eventName => {
            imageUpload?.addEventListener(
                eventName,
                event => {
                    event.preventDefault();

                    imageUpload.classList.remove(
                        "is-dragging"
                    );
                }
            );
        }
    );

    imageUpload?.addEventListener(
        "drop",
        event => {
            handleImageFile(
                event.dataTransfer.files?.[0]
            );
        }
    );

    $("#edit-content")?.addEventListener(
        "input",
        updateMarkdownPreview
    );

    $("#edit-button")?.addEventListener(
        "click",
        openEdit
    );

    $("#cancel-edit")?.addEventListener(
        "click",
        closeEdit
    );

    $("#edit-form")?.addEventListener(
        "submit",
        updatePost
    );
}

async function initialisePage() {
    try {
        await loadPermissions();
        bindEvents();
        await loadPost();
    } catch (error) {
        console.error(
            "Nieuwsberichtpagina laden mislukt:",
            error
        );

        setMessage(
            "#load-message",
            error.message,
            "error"
        );
    }
}

document.addEventListener(
    "DOMContentLoaded",
    initialisePage
);