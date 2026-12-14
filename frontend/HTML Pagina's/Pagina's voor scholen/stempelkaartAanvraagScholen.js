const totalEnrolledElement = document.querySelector('#total-enrolled');
const totalClassesElement = document.querySelector('#total-classes');
const breakdownElement = document.querySelector('#class-breakdown');
const stampCountInput = document.querySelector('#stamp-count');
const termsInput = document.querySelector('#terms');
const submitButton = document.querySelector('#submit-request');
const formMessage = document.querySelector('#form-message');

const schoolaccountId = Number(
    sessionStorage.getItem("schoolaccountId")
);

function getStoredEnrollmentState() {
    try {
        return JSON.parse(
            localStorage.getItem('avond4daagse-aangemelde-leerlingen') || '{}'
        );
    } catch {
        return {};
    }
}

function applyStoredEnrollmentState(groups) {
    const storedState = getStoredEnrollmentState();

    groups.forEach(group => {
        group.leerlingen.forEach(student => {
            const saved = storedState[student.kindId];

            if (saved) {
                student.aangemeld = Boolean(saved.aangemeld);
            }
        });
    });
}

function getEnrolledStudents(group) {
    return group.leerlingen.filter(student => student.aangemeld);
}

function renderOverview(groups) {
    const totalEnrolled = groups.reduce(
        (total, group) => total + getEnrolledStudents(group).length,
        0
    );

    totalEnrolledElement.textContent = `${totalEnrolled} leerlingen`;
    totalClassesElement.textContent = groups.reduce(
        (total, group) => total + group.klassen.length,
        0
    );
    stampCountInput.value = totalEnrolled;

    breakdownElement.innerHTML = groups.map(group => `
        <div class="class-row">
            <span>Groep ${group.groepNaam}</span>
            <strong>${getEnrolledStudents(group).length}</strong>
        </div>
    `).join('');
}

function showMessage(message, isError = false) {
    formMessage.textContent = message;
    formMessage.style.color = isError ? '#a53e3e' : '';
}

async function loadStampCardOverview() {
    try {
        const [groups, classes, children] = await Promise.all([
            apiClient.get('/Groepen'),
            apiClient.get('/Klassen'),
            apiClient.get('/Kinderen')
        ]);

        const currentSchoolId = Number(
            sessionStorage.getItem("schoolId")
        );

        const schoolGroups = groups
            .filter(group => group.schoolId === currentSchoolId)
            .map(group => {
                const groupClasses = classes.filter(
                    klas => klas.groepId === group.groepId
                );

                return {
                    ...group,
                    klassen: groupClasses,
                    leerlingen: children.filter(child =>
                        groupClasses.some(
                            klas => klas.klasId === child.klasId
                        )
                    )
                };
            });

        applyStoredEnrollmentState(schoolGroups);
        renderOverview(schoolGroups);
    } catch (error) {
        breakdownElement.innerHTML =
            '<p>De groepen konden niet worden geladen.</p>';
        showMessage(error.message, true);
        console.error(error);
    }
}

submitButton.addEventListener('click', async () => {
    const amount = Number(stampCountInput.value);

    if (!termsInput.checked) {
        showMessage(
            'Ga akkoord met de voorwaarden om verder te gaan.',
            true
        );
        return;
    }

    if (!Number.isInteger(amount) || amount <= 0) {
        showMessage(
            'Vul een geldig aantal stempelkaarten in.',
            true
        );
        return;
    }

    if (!schoolaccountId) {
        showMessage(
            'Geen schoolaccountId gevonden in sessionStorage.',
            true
        );
        return;
    }

    try {
        await apiClient.post('/StempelkaartAanvragen', {
            schoolaccountId,
            aantalKaarten: amount
        });

        showMessage(
            `${amount} stempelkaarten zijn aangevraagd.`
        );
    } catch (error) {
        showMessage(
            `De aanvraag kon niet worden opgeslagen: ${error.message}`,
            true
        );
    }
});

loadStampCardOverview();