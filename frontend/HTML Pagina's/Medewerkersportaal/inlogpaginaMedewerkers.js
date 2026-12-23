    const API_BASE_URL = "http://localhost:8080";
    const DASHBOARD_URL = "bestuurdersdashboard.html";

    const loginForm = document.getElementById("loginForm");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("wachtwoord");
    const rememberMeInput = document.getElementById("onthoudMij");
    const loginButton = document.getElementById("loginButton");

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

    loginForm.addEventListener("submit", async event => {
        event.preventDefault();

        const email = emailInput.value.trim();
        const password = passwordInput.value;
        const rememberMe = rememberMeInput.checked;

        if (!email || !password) {
            showMessage("Vul je e-mailadres en wachtwoord in.");
            return;
        }

        loginButton.disabled = true;
        loginButton.textContent = "Bezig met inloggen...";

        try {
            const loginResponse = await fetch(
                `${API_BASE_URL}/auth/login?useCookies=false&useSessionCookies=false`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },
                    body: JSON.stringify({
                        email,
                        password
                    })
                }
            );

            if (!loginResponse.ok) {
                if (loginResponse.status === 401) {
                    throw new Error("Het e-mailadres of wachtwoord is onjuist.");
                }

                throw new Error("Inloggen is mislukt. Probeer het opnieuw.");
            }

            const loginResult = await loginResponse.json();
            saveTokens(loginResult, rememberMe);

            const storage = rememberMe ? localStorage : sessionStorage;
            const profileResponse = await fetch(`${API_BASE_URL}/api/me`, {
                headers: {
                    "Authorization": `Bearer ${loginResult.accessToken}`,
                    "Accept": "application/json"
                }
            });

            if (!profileResponse.ok) {
                localStorage.removeItem("accessToken");
                localStorage.removeItem("refreshToken");
                sessionStorage.removeItem("accessToken");
                sessionStorage.removeItem("refreshToken");
                throw new Error("Je profiel kon niet worden geladen.");
            }

            const profile = await profileResponse.json();

            if (profile.actief === false) {
                storage.removeItem("accessToken");
                storage.removeItem("refreshToken");
                throw new Error("Je account is momenteel niet actief.");
            }

            if (!profile.account || !profile.account.medewerkersaccount) {
                storage.removeItem("accessToken");
                storage.removeItem("refreshToken");
                throw new Error("Dit account is geen medewerkersaccount.");
            }

            window.location.href = DASHBOARD_URL;
        } catch (error) {
            showMessage(error instanceof Error
                ? error.message
                : "Er is een onbekende fout opgetreden.");

            loginButton.disabled = false;
            loginButton.textContent = "Log in";
        }
    });
