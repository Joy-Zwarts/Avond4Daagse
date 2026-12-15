const API_BASE_URL = "http://localhost:8080/api";
const GROUPS_URL = `${API_BASE_URL}/Groepen`;
const CLASSES_URL = `${API_BASE_URL}/Klassen`;
const CHILDREN_URL = `${API_BASE_URL}/Kinderen`;
const REGISTRATIONS_URL = `${API_BASE_URL}/Inschrijvingen`;
const STAMP_REQUESTS_URL = `${API_BASE_URL}/StempelkaartAanvragen`;

const totalEnrolledElement = document.querySelector("#total-enrolled");
const totalClassesElement = document.querySelector("#total-classes");
const breakdownElement = document.querySelector("#class-breakdown");
const stampCountInput = document.querySelector("#stamp-count");
const termsInput = document.querySelector("#terms");
const submitButton = document.querySelector("#submit-request");
const formMessage = document.querySelector("#form-message");

const schoolId = Number(sessionStorage.getItem("schoolId"));
const schoolaccountId = Number(sessionStorage.getItem("schoolaccountId"));

let schoolGroups = [];
let schoolClasses = [];
let schoolChildren = [];
let schoolRegistrations = [];

async function getJson(url) {
    const response = await fetch(url, {
        headers: {
            Accept: "application/json"
        },
        cache: "no-store"
    });

    if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `Ophalen mislukt (${response.status}).`);
    }

    if (response.status === 204) {
        return [];
    }

    return response.json();
}

async function postJson(url, body) {
    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
        },
        body: JSON.stringify(body)
    });

    const text = await response.text();

    if (!response.ok) {
        throw new Error(text || `Opslaan mislukt (${response.status}).`);
    }

    return text ? JSON.parse(text) : null;
}

function showMessage(message, isError = false) {
    formMessage.textContent = message;
    formMessage.style.color = isError ? "#a53e3e" : "";
}

function getSchoolRegistrations(registrations) {
    return registrations.filter(registration =>
        Number(registration.schoolaccountId) === schoolaccountId
    );
}

function getRegisteredChildren() {
    const registeredKindIds = new Set(
        schoolRegistrations.flatMap(registration =>
            (registration.kinderen || []).map(child => Number(child.kindId))
        )
    );

    return schoolChildren.filter(child =>
        registeredKindIds.has(Number(child.kindId))
    );
}

function getRegistrationData(kindId) {
    for (const registration of schoolRegistrations) {
        const registrationChild = (registration.kinderen || []).find(
            child => Number(child.kindId) === Number(kindId)
        );

        if (registrationChild) {
            return registrationChild;
        }
    }

    return null;
}

function getGroupForChild(child) {
    const childClass = schoolClasses.find(
        schoolClass => Number(schoolClass.klasId) === Number(child.klasId)
    );

    return schoolGroups.find(
        group => Number(group.groepId) === Number(childClass?.groepId)
    );
}

function getClassForChild(child) {
    return schoolClasses.find(
        schoolClass => Number(schoolClass.klasId) === Number(child.klasId)
    );
}

function renderOverview() {
    const enrolledChildren = getRegisteredChildren();

    totalEnrolledElement.textContent = `${enrolledChildren.length} leerlingen`;
    totalClassesElement.textContent = schoolClasses.length;
    stampCountInput.value = enrolledChildren.length;

    const countsPerClass = new Map();

    enrolledChildren.forEach(child => {
        const schoolClass = getClassForChild(child);
        const classId = schoolClass?.klasId;

        if (!classId) {
            return;
        }

        countsPerClass.set(
            classId,
            (countsPerClass.get(classId) || 0) + 1
        );
    });

    breakdownElement.innerHTML = schoolClasses.length
        ? schoolClasses.map(schoolClass => `
            <div class="class-row">
                <span>${escapeHtml(schoolClass.klasNaam)}</span>
                <strong>${countsPerClass.get(schoolClass.klasId) || 0}</strong>
            </div>
        `).join("")
        : "<p>Er zijn geen klassen gevonden.</p>";
}

function escapeHtml(value = "") {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

async function loadStampCardOverview() {
    if (!schoolId || !schoolaccountId) {
        showMessage(
            "De school of het schoolaccount ontbreekt. Log opnieuw in.",
            true
        );
        return;
    }

    try {
        const [groups, classes, children, registrations] = await Promise.all([
            getJson(GROUPS_URL),
            getJson(CLASSES_URL),
            getJson(CHILDREN_URL),
            getJson(REGISTRATIONS_URL)
        ]);

        schoolGroups = groups.filter(group =>
            Number(group.schoolId) === schoolId
        );

        const groupIds = new Set(
            schoolGroups.map(group => Number(group.groepId))
        );

        schoolClasses = classes.filter(schoolClass =>
            groupIds.has(Number(schoolClass.groepId))
        );

        const classIds = new Set(
            schoolClasses.map(schoolClass => Number(schoolClass.klasId))
        );

        schoolChildren = children.filter(child =>
            child.klasId !== null &&
            classIds.has(Number(child.klasId))
        );

        schoolRegistrations = getSchoolRegistrations(registrations);

        renderOverview();
    } catch (error) {
        console.error(error);
        breakdownElement.innerHTML =
            "<p>De klassen en aangemelde leerlingen konden niet worden geladen.</p>";
        showMessage(error.message, true);
    }
}

async function submitStampCardRequest() {
    const amount = Number(stampCountInput.value);

    if (!termsInput.checked) {
        showMessage(
            "Ga akkoord met de voorwaarden om verder te gaan.",
            true
        );
        return;
    }

    if (!Number.isInteger(amount) || amount <= 0) {
        showMessage(
            "Het aantal stempelkaarten moet groter zijn dan 0.",
            true
        );
        return;
    }

    if (!schoolaccountId) {
        showMessage(
            "Het schoolaccount ontbreekt. Log opnieuw in.",
            true
        );
        return;
    }

    submitButton.disabled = true;
    showMessage("De stempelkaartaanvraag wordt verzonden...");

    try {
        await postJson(STAMP_REQUESTS_URL, {
            schoolaccountId,
            aantalKaarten: amount
        });

        showMessage(
            `${amount} stempelkaarten zijn aangevraagd.`
        );
    } catch (error) {
        console.error(error);
        showMessage(
            `De stempelkaartaanvraag kon niet worden opgeslagen: ${error.message}`,
            true
        );
    } finally {
        submitButton.disabled = false;
    }
}

submitButton.addEventListener("click", submitStampCardRequest);
loadStampCardOverview();
