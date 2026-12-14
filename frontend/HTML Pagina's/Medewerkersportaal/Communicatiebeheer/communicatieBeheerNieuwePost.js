const API_BASE_URL = "http://localhost:8080/api";
const NIEUWSBERICHTEN_URL = `${API_BASE_URL}/Nieuwsberichten`;
const CONTACTPERSONEN_URL = `${API_BASE_URL}/Contactpersonen`;

const MEDEWERKERSACCOUNT_ID = 1;
const EMAILJS_SERVICE_ID = "service_qbo75gi";
const EMAILJS_TEMPLATE_ID = "template_5ov1xyk";
const NIEUWSBERICHT_URL_BASE =
    "http://127.0.0.1:5500/frontend/HTML%20Pagina's/Deelnemers%20pagina's/Nieuws&Updates/updateLezenDeelnemers.html?artikel=";

const EMAIL_THUMBNAIL_URL =
    "https://cdn.pixabay.com/photo/2023/11/27/01/51/reading-8414509_1280.jpg";

function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });
}

async function readJsonResponse(response) {
    const text = await response.text();
    let data = null;

    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        // Geen JSON-response.
    }

    if (!response.ok) {
        throw new Error(
            data?.detail || data?.title || text ||
            `API-fout (${response.status}).`
        );
    }

    return data;
}

async function publiceerNieuwsbericht(payload) {
    const response = await fetch(NIEUWSBERICHTEN_URL, {
        method: "POST",
        headers: {
            Accept: "application/json",
            "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
    });

    return readJsonResponse(response);
}

async function haalContactpersonenOp() {
    const response = await fetch(CONTACTPERSONEN_URL, {
        headers: { Accept: "application/json" }
    });

    const result = await readJsonResponse(response);
    return Array.isArray(result)
        ? result
        : result?.items || result?.data || result?.value || [];
}

function getField(object, ...names) {
    for (const name of names) {
        if (object?.[name] !== undefined && object?.[name] !== null) {
            return object[name];
        }
    }
    return "";
}

async function verstuurNieuwsbriefUpdate({
    contactpersonen,
    titel,
    beschrijving,
    thumbnailImage,
    nieuwsberichtId
}) {
    const ontvangers = contactpersonen.filter(contactpersoon =>
        Boolean(getField(
            contactpersoon,
            "nieuwsbriefRegistratie",
            "NieuwsbriefRegistratie"
        )) && Boolean(getField(
            contactpersoon,
            "emailadres",
            "Emailadres",
            "email",
            "Email"
        ))
    );

    const link = `${NIEUWSBERICHT_URL_BASE}${encodeURIComponent(nieuwsberichtId)}`;
    const resultaten = [];

    for (const contactpersoon of ontvangers) {
        const emailadres = String(getField(
            contactpersoon,
            "emailadres",
            "Emailadres",
            "email",
            "Email"
        )).trim();

        const voornaam = String(getField(
            contactpersoon,
            "voornaam",
            "Voornaam"
        )).trim() || "daar";

        try {
            const resultaat = await emailjs.send(
                EMAILJS_SERVICE_ID,
                EMAILJS_TEMPLATE_ID,
                {
                    voornaam,
                    titel,
                    beschrijving,
                    thumbnail_image: EMAIL_THUMBNAIL_URL,
                    link,
                    emailadres
                }
            );

            resultaten.push({ emailadres, succesvol: true, resultaat });
        } catch (error) {
            console.error(`Nieuwsbrief verzenden mislukt voor ${emailadres}:`, error);
            resultaten.push({
                emailadres,
                succesvol: false,
                fout: error?.text || error?.message || String(error)
            });
        }
    }

    return resultaten;
}

document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("#new-post-form");
    const imageInput = document.querySelector("#post-image");
    const imageName = document.querySelector("#image-name");
    const titleInput = document.querySelector("#post-title");
    const descriptionInput = document.querySelector("#post-description");
    const contentInput = document.querySelector("#post-content");
    const newsletterInput = document.querySelector("#newsletter");

    if (!form) {
        console.error("Formulier #new-post-form niet gevonden.");
        return;
    }

    imageInput?.addEventListener("change", () => {
        if (imageName) {
            imageName.textContent = imageInput.files?.[0]?.name ||
                "JPG of PNG tot 10 MB";
        }
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (!form.reportValidity()) return;

        const title = titleInput.value.trim();
        const description = descriptionInput.value.trim();
        const content = contentInput.value.trim();
        const selectedImage = imageInput?.files?.[0];
        const sendNewsletter = Boolean(newsletterInput?.checked);
        const submitButton = form.querySelector('[type="submit"]');

        submitButton.disabled = true;
        submitButton.textContent = "Publiceren...";

        try {
            if (selectedImage &&
                !["image/png", "image/jpeg"].includes(selectedImage.type)) {
                throw new Error("Gebruik een JPG- of PNG-bestand.");
            }

            if (selectedImage && selectedImage.size > 10 * 1024 * 1024) {
                throw new Error("De afbeelding mag maximaal 10 MB groot zijn.");
            }

            const thumbnailImage = selectedImage
                ? await readFileAsDataUrl(selectedImage)
                : "../../Images/schoolkids.png";

            const created = await publiceerNieuwsbericht({
                medewerkersaccountId: MEDEWERKERSACCOUNT_ID,
                nieuwsTitel: title,
                beschrijving: description,
                thumbnailImage,
                inhoud: content,
                nieuwsbriefUpdate: sendNewsletter
            });

            const nieuwsberichtId =
                created?.nieuwsberichtId ?? created?.id;

            if (!nieuwsberichtId) {
                throw new Error("Het nieuwsbericht heeft geen ID gekregen.");
            }

            let melding = "Nieuwsbericht gepubliceerd.";

            if (sendNewsletter) {
                const contactpersonen = await haalContactpersonenOp();
                const resultaten = await verstuurNieuwsbriefUpdate({
                    contactpersonen,
                    titel: title,
                    beschrijving: description,
                    thumbnailImage,
                    nieuwsberichtId
                });

                const succesvol = resultaten.filter(
                    resultaat => resultaat.succesvol
                ).length;
                const mislukt = resultaten.length - succesvol;

                melding += ` ${succesvol} nieuwsbriefmail(s) verzonden`;
                if (mislukt > 0) {
                    melding += `, ${mislukt} mislukt`;
                }
            }

            alert(`${melding}.`);

            window.location.href =
                `communicatieBeheerEditPost.html?artikel=${
                    encodeURIComponent(nieuwsberichtId)
                }`;
        } catch (error) {
            console.error("Publiceren mislukt:", error);
            alert(`Publiceren mislukt: ${error.message}`);
            submitButton.disabled = false;
            submitButton.textContent = "➤ Publiceer post";
        }
    });
});