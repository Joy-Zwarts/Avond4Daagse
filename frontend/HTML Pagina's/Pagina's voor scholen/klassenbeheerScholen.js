const classesElement = document.querySelector('#classes');
const enrollmentStorageKey = 'avond4daagse-aangemelde-leerlingen';
let classes = [];

const schoolId = Number(
    sessionStorage.getItem("schoolId")
);

function createId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHtml(value = '') {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function prepareClasses() {
    classes.forEach((group) => {
        group.leerlingen = Array.isArray(group.leerlingen) ? group.leerlingen : [];
        group.leerlingen.forEach((student) => {
            student.id ??= createId('student');
            student.aangemeld = Boolean(student.aangemeld);
            student.afstand ??= 'n.v.t.';
            student.eerdereDeelname ??= 'n.v.t.';
            student.opmerkingen ??= 'n.v.t.';
        });
    });
}

function saveEnrollmentState() {
    const state = {};
    classes.forEach((group) => group.leerlingen.forEach((student) => {
        state[student.id] = {
            aangemeld: Boolean(student.aangemeld),
            afstand: student.afstand || 'n.v.t.',
            eerdereDeelname: student.eerdereDeelname || 'n.v.t.',
            opmerkingen: student.opmerkingen || 'n.v.t.'
        };
    }));
    localStorage.setItem(enrollmentStorageKey, JSON.stringify(state));
}

function restoreEnrollmentState() {
    try {
        const state = JSON.parse(localStorage.getItem(enrollmentStorageKey) || '{}');
        classes.forEach((group) => group.leerlingen.forEach((student) => {
            const saved = state[student.id];
            if (!saved) return;
            if (typeof saved === 'boolean') {
                student.aangemeld = saved;
                return;
            }
            student.aangemeld = Boolean(saved.aangemeld);
            student.afstand = saved.afstand || 'n.v.t.';
            student.eerdereDeelname = saved.eerdereDeelname || 'n.v.t.';
            student.opmerkingen = saved.opmerkingen || 'n.v.t.';
        }));
    } catch (error) {
        console.warn('De opgeslagen aanmeldgegevens konden niet worden geladen.', error);
    }
}

function findGroup(card) {
    return classes.find(
        group => String(group.groepId) === String(card.dataset.class)
    );
}

function findStudent(card, studentCard) {
    const group = findGroup(card);

    const student = group?.leerlingen.find(
        child => String(child.kindId) === String(studentCard?.dataset.studentId)
    );

    return { group, student };
}

function renderClasses() {
    classesElement.innerHTML = classes.map(renderGroup).join('') + renderGroupManagement();
    bindEvents();
}

function renderGroup(group) {
    return `
        <article class="class-card" data-class="${escapeHtml(group.groepId)}">
            <div class="class-header" role="button" tabindex="0" aria-expanded="true">
                <div class="class-title">
                    <span class="class-icon"><i class="fa-solid fa-school"></i></span>
                    <span>Groep ${escapeHtml(group.groepNaam)}</span>
                </div>
                <div class="class-header-actions">
                    <div class="class-actions">
    <button
        class="edit-class-button"
        type="button"
        data-action="edit-class"
        aria-label="Groep bewerken"
    >
        <i class="fa-solid fa-pen"></i>
    </button>

    <button
        class="delete-class-button"
        type="button"
        data-action="delete-class"
        aria-label="Groep verwijderen"
    >
        <i class="fa-solid fa-trash"></i>
    </button>
</div>
                    <span class="chevron">⌄</span>
                </div>
            </div>
            <div class="class-body">
                ${group.leerlingen.length ? `<div class="student-grid">${group.leerlingen.map(renderStudent).join('')}</div>` : '<p class="empty-class">Nog geen leerlingen toegevoegd.</p>'}
                <div class="add-form-container"></div>
                <button class="add-student" type="button"><i class="fa-solid fa-plus"></i> Leerling toevoegen</button>
            </div>
        </article>
    `;
}

function renderStudent(student) {
    return `
        <article class="student-card" data-student-id="${escapeHtml(student.kindId)}">
            <div class="student-card-heading">
                <div class="student-identity">
                    <span class="student-avatar"><i class="fa-solid fa-child"></i></span>
                    <div>
                        <h3>${escapeHtml(`${student.voornaam} ${student.achternaam}`)}</h3>
                        <p>Leerling uit klas ${escapeHtml(student.klasNaam || "Onbekend")}</p>
                    </div>
                </div>
                <div class="student-card-status-actions">
                    <span class="enrollment-status ${student.aangemeld ? 'is-enrolled' : ''}">
                        <i class="fa-solid ${student.aangemeld ? 'fa-check' : 'fa-clock'}"></i>
                        ${student.aangemeld ? 'Aangemeld' : 'Nog niet aangemeld'}
                    </span>
                    <button class="action-button ${student.aangemeld ? 'enrolled' : ''}" type="button" data-action="enroll">
                        <i class="fa-solid ${student.aangemeld ? 'fa-user-minus' : 'fa-user-plus'}"></i>
                        ${student.aangemeld ? 'Uitschrijven' : 'Aanmelden'}
                    </button>
                </div>
            </div>
            <div class="student-details">
                <div class="student-detail"><span>Contactpersoon</span><strong>Contactpersoon-ID: ${escapeHtml(student.contactpersoonId)}</strong></div>
                <div class="student-detail"><span>Afstand</span><strong>${student.afstand === 'n.v.t.' ? 'n.v.t.' : `<span class="distance">${escapeHtml(student.afstand)}</span>`}</strong></div>
                <div class="student-detail"><span>Eerdere deelname</span><strong>${escapeHtml(student.eerdereDeelname)}</strong></div>
                <div class="student-detail student-detail-wide"><span>Opmerkingen</span><strong>${escapeHtml(student.opmerkingen)}</strong></div>
            </div>
            <div class="row-actions">
                <button class="edit-button" type="button" data-action="edit"><i class="fa-solid fa-pen"></i> Bewerken</button>
                <button class="delete-button" type="button" data-action="delete"><i class="fa-solid fa-trash"></i> Verwijderen</button>
            </div>
        </article>
    `;
}

function renderEnrollmentForm() {
    const distances = ['2,5km', '5km'].map((value) => `<option value="${value}">${value}</option>`).join('');
    const participations = Array.from({ length: 10 }, (_, index) => {
        const value = `${index + 1}e keer`;
        return `<option value="${value}">${value}</option>`;
    }).join('');

    return `
        <div class="enrollment-panel">
            <div class="enrollment-form">
                <label>Gekozen afstand<select name="enrollment-distance" required><option value="">Kies afstand</option>${distances}</select></label>
                <label>Eerdere deelname<select name="enrollment-participation" required><option value="">Kies deelname</option>${participations}</select></label>
                <label class="enrollment-comments">Opmerkingen<input name="enrollment-comments" type="text" placeholder="Optionele opmerking"></label>
                <div class="enrollment-actions"><button class="save-button" type="button" data-action="save-enrollment">Opslaan</button><button class="cancel-button" type="button" data-action="cancel-enrollment">Annuleren</button></div>
            </div>
        </div>
    `;
}

function renderEditForm(student) {
    return `
        <div class="edit-card-form">
            <div class="edit-card-grid">
                <label>
                    Voornaam
                    <input name="edit-voornaam" value="${escapeHtml(student.voornaam)}" required>
                </label>

                <label>
                    Achternaam
                    <input name="edit-achternaam" value="${escapeHtml(student.achternaam)}" required>
                </label>

                <label>
                    Contactpersoon-ID
                    <input name="edit-contactpersoon-id" type="number" value="${escapeHtml(student.contactpersoonId)}" required>
                </label>
            </div>

            <div class="row-actions">
                <button class="save-button" type="button" data-action="save-edit">Opslaan</button>
                <button class="cancel-button" type="button" data-action="cancel-edit">Annuleren</button>
            </div>
        </div>
    `;
}

function renderAddStudentForm() {
    return `
        <div class="add-student-form">
            <label>
                Voornaam kind
                <input name="new-voornaam" placeholder="Bijv. Tess" required>
            </label>

            <label>
                Achternaam kind
                <input name="new-achternaam" placeholder="Bijv. Jansen" required>
            </label>

            <label>
                Contactpersoon-ID
                <input name="new-contactpersoon-id" type="number" required>
            </label>

            <label>
                Klas
                <input name="new-klas" placeholder="Bijv. 1a" required>
            </label>

            <div class="row-actions">
                <button class="save-button" type="button" data-action="save-student">Opslaan</button>
                <button class="cancel-button" type="button" data-action="cancel-student">Annuleren</button>
            </div>
        </div>
    `;
}

function renderGroupManagement() {
    return `<section class="group-management"><button class="add-class-button" type="button" data-action="show-add-class"><i class="fa-solid fa-plus"></i> Groep toevoegen</button><div class="add-class-container"></div></section>`;
}

function renderAddClassForm() {
    return `<form class="add-class-form"><label>Naam van de groep<input name="class-number" placeholder="Bijv. 2a" required></label><button class="save-button" type="submit">Opslaan</button><button class="cancel-button" type="button" data-action="cancel-class">Annuleren</button></form>`;
}

function renderEditClassForm(group) {
    return `
        <form class="edit-class-form">
            <label>
                Naam van de groep
                <input
                    name="class-number"
                    value="${escapeHtml(group.groepNaam)}"
                    required
                >
            </label>

            <button class="save-button" type="submit">
                Opslaan
            </button>

            <button
                class="cancel-button"
                type="button"
                data-action="cancel-class-edit"
            >
                Annuleren
            </button>
        </form>
    `;
}

function uniqueGroupName(name, currentGroup = null) {
    return name && !classes.some(
        group =>
            group !== currentGroup &&
            String(group.groepNaam).toLowerCase() === name.toLowerCase()
    );
}

function bindEvents() {
    document.querySelectorAll('.class-header').forEach((header) => {
        header.addEventListener('click', () => {
            const card = header.closest('.class-card');
            const collapsed = card.classList.toggle('collapsed');
            header.setAttribute('aria-expanded', String(!collapsed));
        });
        header.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                header.click();
            }
        });
    });

    document.querySelectorAll('.class-header button').forEach((button) => button.addEventListener('click', (event) => event.stopPropagation()));

    document.querySelectorAll('[data-action="enroll"]').forEach((button) => button.addEventListener('click', () => {
        const card = button.closest('.class-card');
        const studentCard = button.closest('.student-card');
        const { student } = findStudent(card, studentCard);
        if (!student) return;

        if (student.aangemeld) {
            student.aangemeld = false;
            student.afstand = 'n.v.t.';
            student.eerdereDeelname = 'n.v.t.';
            student.opmerkingen = 'n.v.t.';
            saveEnrollmentState();
            renderClasses();
            return;
        }

        if (!studentCard.querySelector('.enrollment-panel')) {
            studentCard.insertAdjacentHTML('beforeend', renderEnrollmentForm());
            bindEnrollment(studentCard.querySelector('.enrollment-panel'));
        }
    }));

    document.querySelectorAll('[data-action="edit"]').forEach((button) => button.addEventListener('click', () => {
        const card = button.closest('.class-card');
        const studentCard = button.closest('.student-card');
        const { student } = findStudent(card, studentCard);
        if (!student) return;
        studentCard.innerHTML = renderEditForm(student);
        bindEdit(studentCard);
        studentCard.querySelector('input').focus();
    }));

document
    .querySelectorAll('[data-action="delete-class"]')
    .forEach(button => {
        button.addEventListener("click", async () => {
            const card = button.closest(".class-card");
            const group = findGroup(card);

            if (!group) {
                return;
            }

            if (
                !confirm(
                    `Weet je zeker dat je groep ${group.groepNaam} wilt verwijderen?`
                )
            ) {
                return;
            }

            try {
                await apiClient.delete(`/Groepen/${group.groepId}`);

                classes = classes.filter(
                    item => item.groepId !== group.groepId
                );

                saveEnrollmentState();
                renderClasses();
            } catch (error) {
                console.error(error);

                alert(
                    `De groep kon niet worden verwijderd. Controleer of de groep nog klassen of kinderen bevat.\n\n${error.message}`
                );
            }
        });
    });

    document.querySelectorAll('.add-student').forEach((button) => button.addEventListener('click', () => {
        const card = button.closest('.class-card');
        const container = card.querySelector('.add-form-container');
        if (container.innerHTML) {
            container.innerHTML = '';
            return;
        }
        container.innerHTML = renderAddStudentForm();
        bindAddStudent(container, findGroup(card));
        container.querySelector('input').focus();
    }));

    document.querySelectorAll('[data-action="show-add-class"]').forEach((button) => button.addEventListener('click', () => {
        const container = document.querySelector('.add-class-container');
        if (container.innerHTML) {
            container.innerHTML = '';
            return;
        }
        container.innerHTML = renderAddClassForm();
        bindAddClass(container);
        container.querySelector('input').focus();
    }));

document
    .querySelectorAll('[data-action="edit-class"]')
    .forEach(button => {
        button.addEventListener("click", () => {
            const card = button.closest(".class-card");
            const group = findGroup(card);

            if (!group) {
                return;
            }

            const actions = card.querySelector(".class-actions");

            actions.innerHTML = renderEditClassForm(group);
            bindEditClass(actions, group);

            actions.querySelector("input").focus();
        });
    });

document
    .querySelectorAll('[data-action="delete-class"]')
    .forEach(button => {
        button.addEventListener("click", async () => {
            const groepId = button.dataset.groepId;

            try {
                await apiClient.delete(`/Groepen/${groepId}`);

                classes = classes.filter(
                    item => item.groepId !== Number(groepId)
                );

                saveEnrollmentState();
                renderClasses();
            } catch (error) {
                alert(
                    `De groep kon niet worden verwijderd: ${error.message}`
                );
            }
        });
    });
}

function bindEnrollment(panel) {
    panel.querySelector('[data-action="save-enrollment"]').addEventListener('click', () => {
        const card = panel.closest('.class-card');
        const studentCard = panel.closest('.student-card');
        const { student } = findStudent(card, studentCard);
        const distance = panel.querySelector('[name="enrollment-distance"]').value;
        const participation = panel.querySelector('[name="enrollment-participation"]').value;
        if (!student || !distance || !participation) return;
        student.aangemeld = true;
        student.afstand = distance;
        student.eerdereDeelname = participation;
        student.opmerkingen = panel.querySelector('[name="enrollment-comments"]').value.trim() || 'n.v.t.';
        saveEnrollmentState();
        renderClasses();
    });
    panel.querySelector('[data-action="cancel-enrollment"]').addEventListener('click', () => panel.remove());
}

async function bindEdit(studentCard) {
    studentCard
        .querySelector('[data-action="save-edit"]')
        .addEventListener("click", async () => {
            const { student } = findStudent(
                studentCard.closest(".class-card"),
                studentCard
            );

            const voornaam = studentCard
                .querySelector('[name="edit-voornaam"]')
                .value
                .trim();

            const achternaam = studentCard
                .querySelector('[name="edit-achternaam"]')
                .value
                .trim();

            const contactpersoonId = Number(
                studentCard
                    .querySelector('[name="edit-contactpersoon-id"]')
                    .value
            );

            if (!student || !voornaam || !achternaam || !contactpersoonId) {
                alert("Vul alle velden in.");
                return;
            }

            try {
                const updatedChild = await apiClient.put(
                    `/Kinderen/${student.kindId}`,
                    {
                        contactpersoonId,
                        klasId: student.klasId,
                        voornaam,
                        achternaam
                    }
                );

                Object.assign(student, updatedChild);
                renderClasses();
            } catch (error) {
                alert(`Het kind kon niet worden aangepast: ${error.message}`);
            }
        });

    studentCard
        .querySelector('[data-action="cancel-edit"]')
        .addEventListener("click", renderClasses);
}

async function bindAddStudent(container, group) {
    container
        .querySelector('[data-action="save-student"]')
        .addEventListener("click", async () => {
            const voornaam = container
                .querySelector('[name="new-voornaam"]')
                .value
                .trim();

            const achternaam = container
                .querySelector('[name="new-achternaam"]')
                .value
                .trim();

            const contactpersoonId = Number(
                container
                    .querySelector('[name="new-contactpersoon-id"]')
                    .value
            );

            const klasNaam = container
                .querySelector('[name="new-klas"]')
                .value
                .trim();

            if (!voornaam || !achternaam || !contactpersoonId || !klasNaam) {
                alert("Vul alle velden in.");
                return;
            }

            try {
                let klas = group.klassen.find(
                    item => item.klasNaam.toLowerCase() === klasNaam.toLowerCase()
                );

                if (!klas) {
                    klas = await apiClient.post("/Klassen", {
                        groepId: group.groepId,
                        klasNaam
                    });

                    group.klassen.push(klas);
                }

                const child = await apiClient.post("/Kinderen", {
                    contactpersoonId,
                    klasId: klas.klasId,
                    voornaam,
                    achternaam
                });

                group.leerlingen.push({
                    ...child,
                    klasNaam: klas.klasNaam,
                    aangemeld: false,
                    afstand: "n.v.t.",
                    eerdereDeelname: "n.v.t.",
                    opmerkingen: "n.v.t."
                });

                renderClasses();
            } catch (error) {
                alert(`Het kind kon niet worden opgeslagen: ${error.message}`);
            }
        });

    container
        .querySelector('[data-action="cancel-student"]')
        .addEventListener("click", () => {
            container.innerHTML = "";
        });
}

function bindAddClass(container) {
    const form = container.querySelector("form");

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const name = form
            .querySelector('[name="class-number"]')
            .value
            .trim();

        if (!name || !schoolId) {
            alert("Vul een groepsnaam in en controleer of een school is geselecteerd.");
            return;
        }

        const groupExists = classes.some(
            group =>
                group.groepNaam.toLowerCase() === name.toLowerCase()
        );

        if (groupExists) {
            alert("Deze groep bestaat al.");
            return;
        }

        try {
            await apiClient.post("/Groepen", {
                schoolId,
                groepNaam: name,
                schooljaar: new Date().getFullYear().toString()
            });

            await loadClasses();
        } catch (error) {
            alert(`De groep kon niet worden opgeslagen: ${error.message}`);
        }
    });

    container
        .querySelector('[data-action="cancel-class"]')
        .addEventListener("click", () => {
            container.innerHTML = "";
        });
}

function bindEditClass(actions, group) {
    const form = actions.querySelector("form");

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const name = form
            .querySelector('[name="class-number"]')
            .value
            .trim();

        if (!name) {
            return;
        }

        try {
            await apiClient.put(`/Groepen/${group.groepId}`, {
                schoolId: group.schoolId,
                groepNaam: name,
                schooljaar: group.schooljaar
            });

            await loadClasses();
        } catch (error) {
            alert(
                `De groep kon niet worden aangepast: ${error.message}`
            );
        }
    });

    actions
        .querySelector('[data-action="cancel-class-edit"]')
        .addEventListener("click", renderClasses);
}

async function loadClasses() {
    try {
        const [groups, apiClasses, children] = await Promise.all([
            apiClient.get("/Groepen"),
            apiClient.get("/Klassen"),
            apiClient.get("/Kinderen")
        ]);

        classes = groups
            .filter(group => {
                return !schoolId || Number(group.schoolId) === schoolId;
            })
            .map(group => {
                const groupClasses = apiClasses.filter(
                    apiClass => apiClass.groepId === group.groepId
                );

                const groupChildren = children.filter(child =>
                    groupClasses.some(
                        apiClass => apiClass.klasId === child.klasId
                    )
                );

                return {
                    groepId: group.groepId,
                    schoolId: group.schoolId,
                    groepNaam: group.groepNaam,
                    schooljaar: group.schooljaar,
                    klassen: groupClasses,
                    leerlingen: groupChildren.map(child => {
                        const childClass = groupClasses.find(
                            apiClass => apiClass.klasId === child.klasId
                        );

                        return {
                            kindId: child.kindId,
                            contactpersoonId: child.contactpersoonId,
                            klasId: child.klasId,
                            klasNaam: childClass?.klasNaam || "Onbekend",
                            voornaam: child.voornaam,
                            achternaam: child.achternaam,
                            aangemeld: false,
                            afstand: "n.v.t.",
                            eerdereDeelname: "n.v.t.",
                            opmerkingen: "n.v.t."
                        };
                    })
                };
            });

        prepareClasses();
        restoreEnrollmentState();
        renderClasses();
    } catch (error) {
        console.error(error);

        classesElement.innerHTML = `
            <p class="status-message">
                De groepen, klassen en kinderen konden niet worden geladen.
            </p>
        `;
    }
}

loadClasses();
