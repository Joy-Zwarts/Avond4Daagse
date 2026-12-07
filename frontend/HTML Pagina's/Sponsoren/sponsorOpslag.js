// De eerste opening neemt de bestaande sponsoren van de homepages over.
const beginSponsoren = [
    { naam: "ASR", beschrijving: "Hoofdsponsor", logo: "asrLogo.png" },
    { naam: "Plus", beschrijving: "Evenementensponsor", logo: "plusLogo.png" },
    { naam: "Jantje Beton", beschrijving: "Evenementensponsor", logo: "jantjeBetonLogo.jpg" }
];

const kanaal = new BroadcastChannel("avond4daagse-sponsoren");
let verbinding;

function openDatabase() {
    if (!verbinding) {
        verbinding = new Promise((resolve, reject) => {
            const aanvraag = indexedDB.open("avond4daagse-sponsoren", 1);
            aanvraag.onupgradeneeded = () => {
                const tabel = aanvraag.result.createObjectStore("sponsoren", {
                    keyPath: "id", autoIncrement: true
                });
                for (const sponsor of beginSponsoren) {
                    tabel.add({ ...sponsor, website: "", versie: 1 });
                }
            };
            aanvraag.onsuccess = () => resolve(aanvraag.result);
            aanvraag.onerror = () => reject(aanvraag.error);
        }).catch(fout => {
            verbinding = null;
            throw fout;
        });
    }
    return verbinding;
}

async function leesSponsoren() {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
        const aanvraag = db.transaction("sponsoren").objectStore("sponsoren").getAll();
        aanvraag.onsuccess = () => resolve(aanvraag.result);
        aanvraag.onerror = () => reject(aanvraag.error);
    });
}

export function volgSponsoren(toon, toonFout) {
    async function ververs() {
        try {
            toon(await leesSponsoren());
        } catch {
            toonFout("Sponsoren laden is mislukt. Controleer of deze site browseropslag mag gebruiken.");
        }
    }
    kanaal.addEventListener("message", ververs);
    window.addEventListener("sponsoren-gewijzigd", ververs);
    window.addEventListener("pageshow", event => {
        if (event.persisted) ververs();
    });
    ververs();
}

// Een wijziging controleert de versie en schrijft in dezelfde transactie.
// Zo overschrijft een open formulier geen nieuwere wijziging uit een ander tabblad.
export async function wijzigSponsor(vorige, nieuweGegevens) {
    const db = await openDatabase();
    await new Promise((resolve, reject) => {
        const transactie = db.transaction("sponsoren", "readwrite");
        const tabel = transactie.objectStore("sponsoren");
        let conflict;
        transactie.oncomplete = resolve;
        transactie.onabort = () => reject(conflict || transactie.error);
        if (!vorige) {
            tabel.add({ ...nieuweGegevens, versie: 1 });
            return;
        }
        const aanvraag = tabel.get(vorige.id);
        aanvraag.onsuccess = () => {
            if (aanvraag.result?.versie !== vorige.versie) {
                conflict = new Error("Deze sponsor is intussen gewijzigd of verwijderd. Open de sponsor opnieuw.");
                transactie.abort();
            } else if (nieuweGegevens === null) {
                tabel.delete(vorige.id);
            } else {
                tabel.put({ ...nieuweGegevens, id: vorige.id, versie: vorige.versie + 1 });
            }
        };
    });
    window.dispatchEvent(new Event("sponsoren-gewijzigd"));
    kanaal.postMessage("gewijzigd");
}
