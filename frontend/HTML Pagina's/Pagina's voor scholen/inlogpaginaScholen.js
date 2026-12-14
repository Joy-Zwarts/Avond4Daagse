const API_BASE_URL = "http://localhost:8080/api";

const loginForm = document.querySelector("#loginForm");
const loginButton = document.querySelector("#loginButton");

loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    const email = document.querySelector("#email").value.trim().toLowerCase();
    const wachtwoord = document.querySelector("#wachtwoord").value;

    if (!email || !wachtwoord) {
        return;
    }

    loginButton.disabled = true;

    try {
        const [accountsResponse, schoolaccountsResponse] = await Promise.all([
            fetch(`${API_BASE_URL}/Accounts`),
            fetch(`${API_BASE_URL}/Schoolaccounts`)
        ]);

        if (!accountsResponse.ok || !schoolaccountsResponse.ok) {
            throw new Error("De accounts konden niet worden geladen.");
        }

        const accounts = await accountsResponse.json();
        const schoolaccounts = await schoolaccountsResponse.json();

        const account = accounts.find(item =>
            item.emailadres?.toLowerCase() === email && item.actief === true
        );

        if (!account) {
            throw new Error("Ongeldig e-mailadres of wachtwoord.");
        }

        // De huidige backend heeft nog geen login-endpoint en controleert
        // het wachtwoord daarom nog niet. Zie de notitie hieronder.
        const schoolaccount = schoolaccounts.find(item =>
            item.accountId === account.accountId
        );

        if (!schoolaccount) {
            throw new Error("Dit account is niet gekoppeld aan een school.");
        }

        sessionStorage.setItem("accountId", String(account.accountId));
        sessionStorage.setItem("schoolId", String(schoolaccount.schoolId));
        sessionStorage.setItem("schoolaccountId", String(schoolaccount.accountId));

        window.location.href = "homepaginaScholen.html";
    } catch (error) {
        alert(error.message);
    } finally {
        loginButton.disabled = false;
    }
});