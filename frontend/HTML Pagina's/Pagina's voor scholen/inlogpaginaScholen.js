const API_BASE_URL = "http://localhost:8080";
const SCHOOL_HOME_URL = "homepaginaScholen.html";

const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("wachtwoord");
const rememberMeInput = document.getElementById("onthoudMij");
const loginButton = document.getElementById("loginButton");

if (!loginForm || !emailInput || !passwordInput || !loginButton) {
    throw new Error("De loginvelden konden niet worden gevonden.");
}

function showMessage(message, type = "error") {
    let messageElement = document.getElementById("loginMessage");

    if (!messageElement) {
        messageElement = document.createElement("p");
        messageElement.id = "loginMessage";
        messageElement.setAttribute("role", "alert");
        loginForm.prepend(messageElement);
    }

    messageElement.textContent = message;
    messageElement.dataset.type = type;
}

function clearAuthentication() {
    for (const storage of [localStorage, sessionStorage]) {
        storage.removeItem("accessToken");
        storage.removeItem("refreshToken");
        storage.removeItem("accountId");
        storage.removeItem("schoolId");
        storage.removeItem("schoolaccountId");
    }
}

function saveTokens(result, rememberMe) {
    const storage = rememberMe ? localStorage : sessionStorage;
    const otherStorage = rememberMe ? sessionStorage : localStorage;

    otherStorage.removeItem("accessToken");
    otherStorage.removeItem("refreshToken");

    storage.setItem("accessToken", result.accessToken);

    if (result.refreshToken) {
        storage.setItem("refreshToken", result.refreshToken);
    }
}

function getValue(object, ...names) {
    for (const name of names) {
        if (object?.[name] !== undefined && object?.[name] !== null) {
            return object[name];
        }
    }

    return null;
}

async function readResponseBody(response) {
    const contentType = response.headers.get("content-type") ?? "";

    if (contentType.includes("application/json")) {
        return await response.json();
    }

    return await response.text();
}

function responseMessage(status, body, fallback) {
    if (Array.isArray(body)) {
        return body.join(" ");
    }

    if (typeof body === "string" && body.trim()) {
        return body;
    }

    if (body?.errors) {
        return Object.values(body.errors).flat().join(" ");
    }

    if (status === 401) {
        return "Het e-mailadres of wachtwoord is onjuist, of het account is nog niet goedgekeurd.";
    }

    return fallback;
}

function getSchoolData(profile) {
    const account = getValue(profile, "account", "Account");
    const schoolaccount = getValue(
        account,
        "schoolaccount",
        "Schoolaccount"
    );

    const accountId = getValue(account, "accountId", "AccountId");
    const schoolaccountId = getValue(
        schoolaccount,
        "accountId",
        "AccountId",
        "schoolaccountId",
        "SchoolaccountId"
    );
    const schoolId = getValue(schoolaccount, "schoolId", "SchoolId");

    if (!account || !schoolaccount || !accountId || !schoolaccountId || !schoolId) {
        throw new Error("De schoolgegevens konden niet worden geladen.");
    }

    return {
        account,
        schoolaccount,
        accountId,
        schoolaccountId,
        schoolId
    };
}

function saveSchoolSession(schoolData) {
    const values = {
        accountId: schoolData.accountId,
        schoolId: schoolData.schoolId,
        schoolaccountId: schoolData.schoolaccountId
    };

    for (const [key, value] of Object.entries(values)) {
        sessionStorage.setItem(key, String(value));
    }
}

loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    const rememberMe = rememberMeInput?.checked === true;

    if (!email || !password) {
        showMessage("Vul je e-mailadres en wachtwoord in.");
        return;
    }

    clearAuthentication();
    loginButton.disabled = true;
    loginButton.textContent = "Bezig met inloggen...";

    try {
        const loginResponse = await fetch(
            `${API_BASE_URL}/auth/login?useCookies=false&useSessionCookies=false`,
            {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email,
                    password
                })
            }
        );

        const loginBody = await readResponseBody(loginResponse);

        if (!loginResponse.ok) {
            throw new Error(
                responseMessage(
                    loginResponse.status,
                    loginBody,
                    "Inloggen is mislukt. Probeer het opnieuw."
                )
            );
        }

        if (!loginBody?.accessToken) {
            throw new Error("De API gaf geen toegangstoken terug.");
        }

        saveTokens(loginBody, rememberMe);

        const profileResponse = await fetch(
            `${API_BASE_URL}/api/me`,
            {
                method: "GET",
                headers: {
                    Accept: "application/json",
                    Authorization: `Bearer ${loginBody.accessToken}`
                },
                cache: "no-store"
            }
        );

        const profileBody = await readResponseBody(profileResponse);

        if (!profileResponse.ok) {
            clearAuthentication();
            throw new Error(
                responseMessage(
                    profileResponse.status,
                    profileBody,
                    "Je profiel kon niet worden geladen."
                )
            );
        }

        const profile = profileBody;
        const account = getValue(profile, "account", "Account");
        const userActive = getValue(profile, "actief", "Actief");
        const accountActive = getValue(account, "actief", "Actief");

        if (userActive === false || accountActive === false) {
            clearAuthentication();
            throw new Error(
                "Je schoolaccount is nog niet goedgekeurd of is gedeactiveerd."
            );
        }

        const schoolData = getSchoolData(profile);
        saveSchoolSession(schoolData);

        window.location.href = SCHOOL_HOME_URL;
    } catch (error) {
        showMessage(
            error instanceof Error
                ? error.message
                : "Er is een onbekende fout opgetreden."
        );
    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "Log in";
    }
});
