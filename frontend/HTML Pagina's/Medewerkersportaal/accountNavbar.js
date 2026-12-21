const API_BASE_URL = "http://localhost:8080";

const accountLink = document.querySelector(".account");
const accountButton = accountLink?.querySelector(".accountButton");
const accountName = accountLink?.querySelector("strong");

function getAccessToken() {
    return localStorage.getItem("accessToken")
        ?? sessionStorage.getItem("accessToken");
}

function clearAuthentication() {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("refreshToken");
}

function redirectToLogin() {
    clearAuthentication();
    window.location.href = "inlogpaginaMedewerkers.html";
}

function getProfilePhotoUrl(photoPath) {
    if (!photoPath) {
        return null;
    }

    const url = photoPath.startsWith("http")
        ? photoPath
        : `${API_BASE_URL}${photoPath}`;

    return `${url}${url.includes("?") ? "&" : "?"}v=${Date.now()}`;
}

function setDefaultIcon() {
    if (!accountButton) {
        return;
    }

    accountButton.replaceChildren();

    const icon = document.createElement("i");
    icon.className = "fa-regular fa-user";
    icon.setAttribute("aria-hidden", "true");

    accountButton.append(icon);
}

function setProfilePhoto(photoPath, name) {
    if (!accountButton) {
        return;
    }

    const photoUrl = getProfilePhotoUrl(photoPath);

    if (!photoUrl) {
        setDefaultIcon();
        return;
    }

    const image = document.createElement("img");
    image.src = photoUrl;
    image.alt = `Profielfoto van ${name}`;
    image.className = "navbar-profile-photo";

    image.addEventListener("error", () => {
        setDefaultIcon();
    });

    accountButton.replaceChildren(image);
}

function setRoleLabel(roles) {
    if (!accountLink) {
        return;
    }

    const oldLabel = accountLink.querySelector(".account-role");
    oldLabel?.remove();

    const role = Array.isArray(roles) && roles.length > 0
        ? roles[0]
        : "Geen rol";

    const roleLabel = document.createElement("span");
    roleLabel.className = "account-role";
    roleLabel.textContent = role;

    accountLink.append(roleLabel);
}

async function loadNavbarAccount() {
    const token = getAccessToken();

    if (!token || !accountLink) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/me`, {
            headers: {
                Accept: "application/json",
                Authorization: `Bearer ${token}`
            }
        });

        if (response.status === 401) {
            redirectToLogin();
            return;
        }

        if (!response.ok) {
            throw new Error(`API-fout (${response.status}).`);
        }

        const profile = await response.json();
        const name = `${profile.voornaam ?? ""} ${profile.achternaam ?? ""}`.trim()
            || profile.email
            || "Account";

        if (accountName) {
            accountName.textContent = name;
        }

        const photoPath =
            profile.account?.medewerkersaccount?.profielfoto
            ?? profile.account?.schoolaccount?.profielfoto;

        setProfilePhoto(photoPath, name);
        setRoleLabel(profile.rollen);
    } catch (error) {
        console.error("Accountgegevens voor navigatie konden niet worden geladen:", error);
    }
}

loadNavbarAccount();
