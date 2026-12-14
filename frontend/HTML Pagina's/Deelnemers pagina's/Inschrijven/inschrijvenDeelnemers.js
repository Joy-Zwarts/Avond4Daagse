const storageKey = "avond4daagseInschrijving";
const apiBaseUrl = "http://localhost:8080/api";
const editingKey = "avond4daagseInschrijvingBewerken";
const apiUrl = `${apiBaseUrl}/Inschrijvingen`;
const avond4DaagseId = 1; // Gebruik hier het bestaande evenement-ID.

const form = document.querySelector("form");
const participantsContainer = document.getElementById("participantsContainer");
const addParticipantButton = document.getElementById("kindToevoegen");
const removeParticipantButton = document.getElementById("kindVerwijderen");

function updateSchoolSection(participant) {
    const toggle = participant.querySelector(".schooldeelname-toggle");
    const section = participant.querySelector(".schooldeelname");
    if (!toggle || !section) return;

    section.hidden = !toggle.checked;
    section.querySelectorAll("input").forEach((input) => {
        input.disabled = !toggle.checked;
        input.required = toggle.checked;
    });
}

function updateParticipantNumbers() {
    const participants = participantsContainer.querySelectorAll(".participantForm");
    participants.forEach((participant, index) => {
        const number = participant.querySelector(".participantNumber");
        if (number) number.textContent = `Kind ${index + 1}`;
    });
    removeParticipantButton.hidden = participants.length <= 1;
}

function createParticipant(number) {
    const participant = document.createElement("section");
    participant.className = "participantForm";
    participant.innerHTML = `
        <section class="contactCardTop">
            <div><h2>Deelnemer</h2><small class="participantNumber">Kind ${number}</small></div>
        </section>
        <section class="formTop">
            <div>
                <label for="deelnemerNaam${number}">Naam</label>
                <input id="deelnemerNaam${number}" name="deelnemerNaam[]" type="text" required minlength="2" placeholder="Naam deelnemer">
            </div>
            <div>
                <label for="deelnemerAchternaam${number}">Achternaam</label>
                <input id="deelnemerAchternaam${number}" name="deelnemerAchternaam[]" type="text" required minlength="2" placeholder="Achternaam deelnemer">
            </div>
        </section>
        <label for="afstand${number}">Afstand</label>
        <select id="afstand${number}" name="afstand[]"><option value="km2_5">2,5 Kilometer</option><option value="km5">5 Kilometer</option></select>
        <label for="deelname${number}">Eerdere deelname</label>
        <div class="eerdereDeelname"><p>Dit is mijn</p><select id="deelname${number}" name="eerdereDeelname[]">${Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">${i + 1}e</option>`).join("")}</select><p>keer deelnemen</p></div>
        <label for="accessability${number}">Toegankelijkheid/ondersteuning</label>
        <textarea id="accessability${number}" name="accessability[]" class="accessability" placeholder="Optionele ondersteuningseisen"></textarea>
        <label for="schooldeelname${number}">Meedoen via school</label>
        <small>Schuif de slider naar “aan” als uw kind meedoet via school.</small>
        <label class="switch"><input type="checkbox" id="schooldeelname${number}" class="schooldeelname-toggle" name="schooldeelname[]" value="viaschool"><span class="slider round"></span></label>
        <section class="schooldeelname" hidden>
            <label for="school${number}">School</label><input id="school${number}" name="school[]" placeholder="Naam school">
            <label for="klas${number}">Klas</label><input id="klas${number}" name="klas[]" placeholder="Bijv. 1a">
            <label for="leerjaar${number}">Groep</label><input id="leerjaar${number}" name="leerjaar[]" placeholder="Bijv. groep 2">
        </section>`;
    return participant;
}

function getParticipantValues(participant) {
    const viaSchool = participant.querySelector(".schooldeelname-toggle")?.checked || false;
    return {
        kindId: Number(participant.dataset.kindId) || null,
        voornaam: participant.querySelector('[name="deelnemerNaam[]"]').value.trim(),
        achternaam: participant.querySelector('[name="deelnemerAchternaam[]"]').value.trim(),
        gekozenAfstand: participant.querySelector('[name="afstand[]"]').value === "km2_5" ? 2.5 : 5,
        deelnameNummer: Number(participant.querySelector('[name="eerdereDeelname[]"]').value),
        opmerkingen: participant.querySelector('[name="accessability[]"]').value.trim(),
        viaSchool,
        school: viaSchool ? participant.querySelector('[name="school[]"]').value.trim() : "",
        groep: viaSchool ? participant.querySelector('[name="leerjaar[]"]').value.trim() : "",
        klas: viaSchool ? participant.querySelector('[name="klas[]"]').value.trim() : ""
    };
}

function collectRegistrationData() {
    return {
        contactpersoon: {
            voornaam: document.getElementById("contactNaam").value.trim(),
            achternaam: document.getElementById("contactAchternaam").value.trim(),
            emailadres: document.getElementById("email").value.trim(),
            telefoonnummer: document.getElementById("telefoonnummer").value.trim(),
            postcode: document.getElementById("postcode").value.trim(),
            nieuwsbriefRegistratie: document.getElementById("nieuwsbrief").checked
        },
        kinderen: [...participantsContainer.querySelectorAll(".participantForm")].map(getParticipantValues)
    };
}

function normalize(value) {
    return String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function idOf(value, property) {
    const id = value?.[property] ?? value?.[property[0].toUpperCase() + property.slice(1)];
    if (id === undefined || id === null || id === 0) throw new Error(`De API gaf geen geldig ${property} terug.`);
    return id;
}

async function getJson(url) {
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Ophalen mislukt (${response.status}): ${url}`);
    return response.status === 204 ? [] : response.json();
}

async function postJson(url, body) {
    console.log("POST", url, body);

    const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body)
    });

    const responseText = await response.text();

    if (!response.ok) {
        let message = `Opslaan mislukt (${response.status})`;

        try {
            const error = responseText ? JSON.parse(responseText) : null;
            const validationErrors = error?.errors
                ? Object.entries(error.errors)
                    .map(([field, messages]) => `${field}: ${Array.isArray(messages) ? messages.join(", ") : messages}`)
                    .join(" | ")
                : "";

            message = validationErrors || error?.detail || error?.title || error?.message || message;
        } catch {
            if (responseText) message += `: ${responseText}`;
        }

        console.error("API-response", response.status, responseText);
        console.error("Verstuurde body", body);
        throw new Error(message);
    }

    return response.status === 204 || !responseText
        ? {}
        : JSON.parse(responseText);
}

function asArray(result) {
    if (Array.isArray(result)) return result;
    return result?.items || result?.data || result?.value || [];
}

async function findOrCreateContactpersoon(data) {
    const contacts = asArray(await getJson(`${apiBaseUrl}/Contactpersonen`));
    const found = contacts.find((contact) =>
        normalize(contact.voornaam) === normalize(data.voornaam) &&
        normalize(contact.achternaam) === normalize(data.achternaam) &&
        (normalize(contact.emailadres || contact.email) === normalize(data.emailadres) ||
         normalize(contact.telefoonnummer || contact.telefoon) === normalize(data.telefoonnummer))
    );

    if (found) return idOf(found, "contactpersoonId");
    return idOf(await postJson(`${apiBaseUrl}/Contactpersonen`, data), "contactpersoonId");
}

async function findExistingSchool(name) {
    const schools = asArray(await getJson(`${apiBaseUrl}/Scholen`));
    const school = schools.find((item) => normalize(item.naamSchool || item.naam) === normalize(name));
    if (!school) throw new Error(`De school “${name}” staat niet geregistreerd. De inschrijving is afgewezen.`);
    return idOf(school, "schoolId");
}

async function findExistingGroup(schoolId, groupName) {
    const groups = asArray(await getJson(`${apiBaseUrl}/Groepen`));
    const group = groups.find((item) =>
        Number(item.schoolId) === Number(schoolId) &&
        normalize(item.groepNaam || item.naam) === normalize(groupName)
    );
    if (!group) throw new Error(`Groep “${groupName}” is niet geregistreerd bij de gekozen school. De inschrijving is afgewezen.`);
    return idOf(group, "groepId");
}

async function findExistingClass(groupId, className) {
    const classes = asArray(await getJson(`${apiBaseUrl}/Klassen`));
    const schoolClass = classes.find((item) =>
        Number(item.groepId) === Number(groupId) &&
        normalize(item.klasNaam || item.naam) === normalize(className)
    );
    if (!schoolClass) throw new Error(`Klas “${className}” is niet geregistreerd bij de gekozen groep. De inschrijving is afgewezen.`);
    return idOf(schoolClass, "klasId");
}

async function updateKindSchool(kindId, participant, contactpersoonId, klasId) {
    if (!kindId) return;

    const body = {
        kindId: Number(kindId),
        contactpersoonId: Number(contactpersoonId),
        klasId: klasId ? Number(klasId) : null,
        voornaam: participant.voornaam,
        achternaam: participant.achternaam
    };

    // klasId wordt ook null verstuurd wanneer "via school" wordt uitgezet.
    await putJson(`${apiBaseUrl}/Kinderen/${kindId}`, body);
}

async function findOrCreateKind(participant, contactpersoonId, klasId) {
    const children = asArray(await getJson(`${apiBaseUrl}/Kinderen`));
    const found = children.find((child) =>
        Number(child.contactpersoonId) === Number(contactpersoonId) &&
        normalize(child.voornaam) === normalize(participant.voornaam) &&
        normalize(child.achternaam) === normalize(participant.achternaam)
    );

    if (found) {
        const kindId = idOf(found, "kindId");
        const bestaandeKlasId = found.klasId ?? found.KlasId ?? null;

        // Werk de schoolkoppeling altijd bij. Zo wordt klasId ook null
        // wanneer "meedoen via school" wordt uitgezet.
        if (Number(bestaandeKlasId ?? 0) !== Number(klasId ?? 0)) {
            await updateKindSchool(kindId, participant, contactpersoonId, klasId);
        }

        return kindId;
    }

    const body = {
        contactpersoonId,
        voornaam: participant.voornaam,
        achternaam: participant.achternaam
    };

    if (klasId) body.klasId = Number(klasId);

    return idOf(await postJson(`${apiBaseUrl}/Kinderen`, body), "kindId");
}

async function validateAvond4Daagse() {
    const events = asArray(await getJson(`${apiBaseUrl}/Avond4Daagses`));
    const exists = events.some((event) => Number(event.avond4DaagseId ?? event.id) === Number(avond4DaagseId));
    if (!exists) throw new Error(`Avond4Daagse met ID ${avond4DaagseId} bestaat niet.`);
}
function getRegistrationId(value) {
    return value?.inschrijvingId ?? value?.InschrijvingId ?? value?.id ?? null;
}

async function putJson(url, body) {
    const response = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body)
    });

    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* Geen JSON-response. */ }

    if (!response.ok) {
        throw new Error(data?.detail || data?.title || text || `Bijwerken mislukt (${response.status}).`);
    }

    return data;
}

function fillForm(data) {
    const contact = data?.contactpersoon || {};
    document.getElementById("contactNaam").value = contact.voornaam || "";
    document.getElementById("contactAchternaam").value = contact.achternaam || "";
    document.getElementById("email").value = contact.emailadres || "";
    document.getElementById("telefoonnummer").value = contact.telefoonnummer || "";
    document.getElementById("postcode").value = contact.postcode || "";
    document.getElementById("nieuwsbrief").checked = Boolean(contact.nieuwsbriefRegistratie);

    const participants = Array.isArray(data?.kinderen) ? data.kinderen : [];
    const first = participantsContainer.querySelector(".participantForm");
    participantsContainer.innerHTML = "";

    participants.forEach((item, index) => {
        const participant = index === 0 && first ? first : createParticipant(index + 1);
        participant.dataset.kindId = item.kindId ?? item.KindId ?? "";
        participantsContainer.appendChild(participant);

        participant.querySelector('[name="deelnemerNaam[]"]').value = item.voornaam || "";
        participant.querySelector('[name="deelnemerAchternaam[]"]').value = item.achternaam || "";
        participant.querySelector('[name="afstand[]"]').value = Number(item.gekozenAfstand) === 5 ? "km5" : "km2_5";
        participant.querySelector('[name="eerdereDeelname[]"]').value = item.deelnameNummer ?? 1;
        participant.querySelector('[name="accessability[]"]').value = item.opmerkingen || "";
        participant.querySelector(".schooldeelname-toggle").checked = Boolean(item.viaSchool);
        participant.querySelector('[name="school[]"]').value = item.school || "";
        participant.querySelector('[name="leerjaar[]"]').value = item.groep || "";
        participant.querySelector('[name="klas[]"]').value = item.klas || "";
        updateSchoolSection(participant);
    });

    updateParticipantNumbers();
}

async function saveEditedRegistration() {
    const stored = editingRegistration
        || JSON.parse(sessionStorage.getItem(storageKey) || "null");
    const registrationId = getRegistrationId(stored?.savedRegistration);

    if (!registrationId) {
        throw new Error("Geen bestaand inschrijvingsnummer gevonden.");
    }

    const data = collectRegistrationData();
    const oldChildren = stored?.formData?.kinderen || [];
    const savedChildren = stored?.savedRegistration?.kinderen
        ?? stored?.savedRegistration?.Kinderen
        ?? [];

    const contactpersoonId = stored.savedRegistration.contactpersoonId
        ?? stored.savedRegistration.ContactpersoonId;

    if (!contactpersoonId) {
        throw new Error("Geen contactpersoon-ID gevonden voor deze inschrijving.");
    }

    const children = [];

    for (let index = 0; index < data.kinderen.length; index++) {
        const child = data.kinderen[index];
        const oldChild = oldChildren[index] || {};
        const savedChild = savedChildren[index] || {};
        let kindId = Number(
            child.kindId
            || oldChild.kindId
            || oldChild.KindId
            || savedChild.kindId
            || savedChild.KindId
            || 0
        );

        let klasId = null;

        if (child.viaSchool) {
            const schoolId = await findExistingSchool(child.school);
            const groepId = await findExistingGroup(schoolId, child.groep);
            klasId = await findExistingClass(groepId, child.klas);
        }

        if (kindId) {
            // Bestaand kind: werk naam, contactpersoon en schoolkoppeling bij.
            await updateKindSchool(kindId, child, contactpersoonId, klasId);
        } else {
            // Nieuw kind tijdens bewerken: zoek het eerst op en maak het anders aan.
            // findOrCreateKind gebruikt dezelfde naam/contactpersoon-controle als
            // bij een nieuwe inschrijving en koppelt meteen de klas indien nodig.
            kindId = Number(
                await findOrCreateKind(child, contactpersoonId, klasId)
            );
        }

        if (!kindId) {
            throw new Error(
                `Het kind ${child.voornaam} ${child.achternaam} kon niet worden opgeslagen.`
            );
        }

        children.push({
            kindId,
            gekozenAfstand: Number(child.gekozenAfstand),
            deelnameNummer: Number(child.deelnameNummer),
            opmerkingen: child.opmerkingen || null
        });
    }

    const inschrijvingswijze = data.kinderen.some((child) => child.viaSchool)
        ? "Via school"
        : "Individueel";

    const savedRegistration = await putJson(`${apiUrl}/${registrationId}`, {
        avond4DaagseId,
        contactpersoonId,
        schoolaccountId: null,
        inschrijvingswijze,
        kinderen: children
    });

    data.kinderen = data.kinderen.map((child, index) => ({
        ...child,
        kindId: children[index].kindId
    }));

    return { formData: data, savedRegistration };
}

async function saveRegistration() {
    const data = collectRegistrationData();
    await validateAvond4Daagse();
    const contactpersoonId = await findOrCreateContactpersoon(data.contactpersoon);
    const kinderen = [];

    for (const participant of data.kinderen) {
        let klasId = null;
        if (participant.viaSchool) {
            const schoolId = await findExistingSchool(participant.school);
            const groepId = await findExistingGroup(schoolId, participant.groep);
            klasId = await findExistingClass(groepId, participant.klas);
        }

        const kindId = await findOrCreateKind(participant, contactpersoonId, klasId);
        const deelnameNummer = Number(participant.deelnameNummer);

        if (!Number.isInteger(deelnameNummer) || deelnameNummer < 1 || deelnameNummer > 10) {
            throw new Error(
                `Ongeldig deelname nummer voor ${participant.voornaam} ${participant.achternaam}: ${deelnameNummer}`
            );
        }

        kinderen.push({
            kindId: Number(kindId),
            gekozenAfstand: Number(participant.gekozenAfstand),
            deelnameNummer,
            opmerkingen: participant.opmerkingen || null
        });
    }

    const inschrijvingswijze = data.kinderen.some((child) => child.viaSchool)
        ? "Via school"
        : "Individueel";

    return postJson(apiUrl, {
        avond4DaagseId,
        contactpersoonId,
        schoolaccountId: null,
        aanmelddatum: new Date().toISOString(),
        inschrijvingswijze,
        status: "In behandeling",
        kinderen
    });
}

addParticipantButton.addEventListener("click", () => {
    const participant = createParticipant(participantsContainer.querySelectorAll(".participantForm").length + 1);
    participantsContainer.appendChild(participant);
    updateSchoolSection(participant);
    updateParticipantNumbers();
});

removeParticipantButton.addEventListener("click", () => {
    const participants = participantsContainer.querySelectorAll(".participantForm");
    if (participants.length > 1) participants[participants.length - 1].remove();
    updateParticipantNumbers();
});

participantsContainer.addEventListener("change", (event) => {
    if (event.target.classList.contains("schooldeelname-toggle")) updateSchoolSection(event.target.closest(".participantForm"));
});

const editingRegistration = JSON.parse(sessionStorage.getItem(editingKey) || "null");

if (editingRegistration?.formData) {
    fillForm(editingRegistration.formData);
} else {
    participantsContainer.querySelectorAll(".participantForm").forEach(updateSchoolSection);
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.checkValidity()) return form.reportValidity();

    const submitButton = document.getElementById("sumbitbutton");
    submitButton.disabled = true;

    try {
        let record;

        if (editingRegistration?.formData) {
            record = await saveEditedRegistration();
            sessionStorage.removeItem(editingKey);
        } else {
            const formData = collectRegistrationData();
            const savedRegistration = await saveRegistration();
            const savedChildren = savedRegistration?.kinderen
                ?? savedRegistration?.Kinderen
                ?? [];

            formData.kinderen = formData.kinderen.map((child, index) => ({
                ...child,
                kindId: savedChildren[index]?.kindId
                    ?? savedChildren[index]?.KindId
                    ?? null
            }));

            record = { formData, savedRegistration };
        }

        sessionStorage.setItem(storageKey, JSON.stringify(record));
        sessionStorage.removeItem("avond4daagseBetaling");
        window.location.href = "inschrijfOverzichtDeelnemers.html";
    } catch (error) {
        console.error(error);
        alert(`De inschrijving is afgewezen. ${error.message}`);
        submitButton.disabled = false;
    }
});

participantsContainer.querySelectorAll(".participantForm").forEach(updateSchoolSection);
updateParticipantNumbers();

participantsContainer.querySelectorAll(".participantForm").forEach(updateSchoolSection);
updateParticipantNumbers();