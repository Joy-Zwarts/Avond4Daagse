document.addEventListener('DOMContentLoaded', () => {
  const apiRoot = String(
    window.AVOND4DAAGSE_API_BASE_URL || 'http://localhost:8080'
  ).replace(/\/$/, '');

  const apiBase = `${apiRoot}/api`;
  const agenda = document.querySelector('.agenda');
  const todo = document.querySelector('.todo');
  const openList = document.querySelector('#open-shifts');
  const shiftsSection = document.querySelector('.shifts-section');

  if (!agenda || !todo || !openList) return;

  const names = [
    'Maandag', 'Dinsdag', 'Woensdag', 'Donderdag',
    'Vrijdag', 'Zaterdag', 'Zondag'
  ];

  let accountId = null;
  let hasAccount = false;
  let canViewShifts = false;
  let canRegisterShifts = false;
  let permissions = new Set();
  let shifts = [];
  let taken = [];
  let activiteiten = [];
  let activiteitenFout = '';
  let weekStart = monday(new Date());

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);

  const localDate = date =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  const labelDate = date => new Intl.DateTimeFormat('nl-NL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date(`${date}T12:00:00`));

  const time = value => String(value ?? '').slice(0, 5);

  function monday(date) {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);
    result.setDate(result.getDate() - (result.getDay() || 7) + 1);
    return result;
  }

  function getAuthentication() {
    const localAccessToken = localStorage.getItem('accessToken');
    if (localAccessToken) {
      return {
        accessToken: localAccessToken,
        refreshToken: localStorage.getItem('refreshToken'),
        storage: localStorage
      };
    }

    const sessionAccessToken = sessionStorage.getItem('accessToken');
    if (sessionAccessToken) {
      return {
        accessToken: sessionAccessToken,
        refreshToken: sessionStorage.getItem('refreshToken'),
        storage: sessionStorage
      };
    }

    return null;
  }

  function clearAuthentication() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    sessionStorage.removeItem('accessToken');
    sessionStorage.removeItem('refreshToken');
  }

  function redirectToLogin() {
    clearAuthentication();
    window.location.href = 'inlogpaginaMedewerkers.html';
  }

  async function refreshAccessToken() {
    const authentication = getAuthentication();
    if (!authentication?.refreshToken) return false;

    try {
      const response = await fetch(`${apiRoot}/auth/refresh`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ refreshToken: authentication.refreshToken })
      });

      if (!response.ok) return false;

      const result = await response.json();
      if (!result.accessToken) return false;

      authentication.storage.setItem('accessToken', result.accessToken);
      if (result.refreshToken) {
        authentication.storage.setItem('refreshToken', result.refreshToken);
      }

      return true;
    } catch {
      return false;
    }
  }

  async function request(path, options = {}, retry = true) {
    const authentication = getAuthentication();

    if (!authentication?.accessToken) {
      redirectToLogin();
      throw new Error('Je bent niet ingelogd.');
    }

    const response = await fetch(`${apiBase}${path}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${authentication.accessToken}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers ?? {})
      }
    });

    if (response.status === 401 && retry) {
      if (await refreshAccessToken()) {
        return request(path, options, false);
      }

      redirectToLogin();
      throw new Error('Je sessie is verlopen.');
    }

    if (response.status === 401) {
      redirectToLogin();
      throw new Error('Je sessie is verlopen.');
    }

    const body = await response.text();
    let result = null;

    try {
      result = body ? JSON.parse(body) : null;
    } catch {
      result = body;
    }

    if (response.status === 403) {
      throw new Error('Je hebt geen toestemming om deze actie uit te voeren.');
    }

    if (!response.ok) {
      const reason = typeof result === 'string'
        ? result
        : result?.detail || result?.title || result?.message || body;

      throw new Error(reason || `Verzoek mislukt (${response.status}).`);
    }

    return response.status === 204 ? null : result;
  }

  function hasPermission(permission) {
    return permissions.has(String(permission).toUpperCase());
  }

  async function loadCurrentUser() {
    const user = await request('/me');
    const rawPermissions = user?.permissions ?? user?.Permissions ?? [];

    permissions = new Set(
      rawPermissions.map(permission => String(permission).toUpperCase())
    );

    const account = user?.account ?? user?.Account ?? {};
    const medewerkersaccount =
      account?.medewerkersaccount ?? account?.Medewerkersaccount ?? {};

    accountId = Number(
      medewerkersaccount?.accountId ??
      medewerkersaccount?.AccountId ??
      account?.accountId ??
      account?.AccountId
    );

    hasAccount = Number.isInteger(accountId) && accountId > 0;
    canViewShifts = hasPermission('SHIFTS_BEKIJKEN');
    canRegisterShifts = hasPermission('SHIFTS_INSCHRIJVEN');

    if (!hasAccount) {
      throw new Error(
        'Er is geen medewerkersaccount aan dit account gekoppeld.'
      );
    }

    if (shiftsSection) {
      shiftsSection.hidden = !canRegisterShifts;
    }
  }

  function isMine(shift) {
    return hasAccount && Array.isArray(shift.aanmeldingen) &&
      shift.aanmeldingen.some(signup =>
        Number(signup.medewerkersaccountId ?? signup.MedewerkersaccountId) === accountId
      );
  }

  function renderAgenda() {
    const end = new Date(weekStart);
    end.setDate(end.getDate() + 6);
    const formatter = new Intl.DateTimeFormat('nl-NL', {
      day: 'numeric',
      month: 'long'
    });

    agenda.innerHTML = `<div class="schedule-navigation">
      <button class="week-button" type="button" data-week="-1">
        <span aria-hidden="true">‹</span> Vorige week
      </button>
      <h2 id="agenda-title">
        Agenda ${formatter.format(weekStart)} - ${formatter.format(end)} ${end.getFullYear()}
      </h2>
      <button class="week-button" type="button" data-week="1">
        Volgende week <span aria-hidden="true">›</span>
      </button>
    </div>`;

    if (activiteitenFout) {
      const error = document.createElement('p');
      error.setAttribute('role', 'alert');
      error.textContent = `Activiteiten konden niet worden geladen: ${activiteitenFout}`;
      agenda.append(error);
    }

    names.forEach((name, index) => {
      const date = new Date(weekStart);
      date.setDate(date.getDate() + index);

      const events = shifts.filter(shift =>
        shift.datum === localDate(date) && isMine(shift)
      );

      const dayActivities = activiteiten.filter(activity =>
        activity.datum === localDate(date)
      );

      const day = document.createElement('div');
      day.innerHTML = `<div class="daybar">${name}</div>
        <div class="agenda-day">
          <b>${date.getDate()}</b>
          ${events.map(shift => `
            <span>Shift: ${escapeHtml(shift.typeShift)}</span>
            <span class="muted">
              ${escapeHtml(time(shift.begintijd))} - ${escapeHtml(time(shift.eindtijd))}
            </span>
            <button class="agenda-unregister" type="button"
                    data-unregister="${shift.shiftId}">
              Uitschrijven
            </button>
          `).join('')}
          ${dayActivities.map(activity => `
            <span>Activiteit: ${escapeHtml(activity.activiteitTitel)}</span>
            <span class="muted">
              ${escapeHtml(time(activity.tijd))}
              ${activity.adres ? ` · ${escapeHtml(activity.adres)}` : ''}
            </span>
            ${activity.notitie
              ? `<span class="muted">${escapeHtml(activity.notitie)}</span>`
              : ''}
          `).join('')}
          ${!events.length && !dayActivities.length
            ? '<span class="muted">Geen shifts of activiteiten</span>'
            : ''}
        </div>`;

      agenda.append(day);
    });
  }

  function renderShifts() {
    if (shiftsSection) {
      shiftsSection.hidden = !canRegisterShifts;
    }

    if (!canRegisterShifts) return;

    const open = shifts.filter(shift =>
      !isMine(shift) &&
      Array.isArray(shift.aanmeldingen) &&
      shift.aanmeldingen.length < Number(shift.benodigdeMedewerkers)
    );

    openList.innerHTML = open.length
      ? open.map(shift => `<article class="shift-card">
          <div class="shift-type">${escapeHtml(shift.typeShift)}</div>
          <div class="shift-meta">
            <strong>${labelDate(shift.datum)}</strong><br>
            ${escapeHtml(time(shift.begintijd))} –
            ${escapeHtml(time(shift.eindtijd))}<br>
            <span class="capacity">
              ${shift.aanmeldingen.length} van ${shift.benodigdeMedewerkers}
              medewerkers ingeschreven
            </span>
          </div>
          <button class="primary" data-register="${shift.shiftId}" type="button">
            Inschrijven
          </button>
        </article>`).join('')
      : '<p class="empty">Er zijn momenteel geen open shifts.</p>';
  }

  async function loadShifts() {
    if (!canViewShifts) {
      shifts = [];
      renderAgenda();
      renderShifts();
      return;
    }

    try {
      const result = await request('/shifts');
      if (!Array.isArray(result)) {
        throw new Error('De API gaf geen lijst met shifts terug.');
      }

      shifts = await Promise.all(result.map(async shift => ({
        ...shift,
        aanmeldingen: await request(
          `/shifts/${shift.shiftId}/aanmeldingen`
        )
      })));

      shifts.sort((a, b) =>
        `${a.datum}${a.begintijd}`.localeCompare(`${b.datum}${b.begintijd}`)
      );

      renderShifts();
      renderAgenda();
    } catch (error) {
      openList.innerHTML =
        `<p class="empty">Shifts konden niet worden geladen: ${escapeHtml(error.message)}</p>`;
      agenda.innerHTML = '<h2 id="agenda-title">Agenda niet beschikbaar</h2>';
    }
  }

  async function loadActiviteiten() {
    try {
      const result = await request(`/Activiteiten/medewerker/${accountId}`);
      if (!Array.isArray(result)) {
        throw new Error('De API gaf geen lijst met activiteiten terug.');
      }

      activiteiten = result.sort((a, b) =>
        `${a.datum}${a.tijd}`.localeCompare(`${b.datum}${b.tijd}`)
      );
      activiteitenFout = '';
    } catch (error) {
      activiteiten = [];
      activiteitenFout = error.message;
    }

    renderAgenda();
  }

  function renderTaken(errorMessage = '') {
    const ordered = [...taken].sort((a, b) =>
      Number(a.afgevinkt) - Number(b.afgevinkt) ||
      (a.datumDeadline || '9999').localeCompare(b.datumDeadline || '9999')
    );

    todo.innerHTML = `<h2 id="todo-title">To-do list</h2>
      ${errorMessage ? `<p role="alert">${escapeHtml(errorMessage)}</p>` : ''}
      ${ordered.length
        ? `<ul class="todo-list">${ordered.map(taak => `<li class="todo-item">
            <label>
              <input type="checkbox" data-taak-id="${taak.taakId}"
                     ${taak.afgevinkt ? 'checked' : ''}>
              <span>${escapeHtml(taak.taakTitel)}</span>
            </label>
            ${taak.beschrijving
              ? `<p class="muted">${escapeHtml(taak.beschrijving)}</p>`
              : ''}
            ${taak.datumDeadline
              ? `<small class="muted">Deadline: ${labelDate(taak.datumDeadline.slice(0, 10))}</small>`
              : ''}
          </li>`).join('')}</ul>`
        : '<p class="muted">Er zijn geen taken beschikbaar.</p>'}`;
  }

  async function loadTaken() {
    todo.innerHTML =
      '<h2 id="todo-title">To-do list</h2><p class="muted">Taken laden…</p>';

    try {
      const result = await request(`/Taken/medewerker/${accountId}`);
      if (!Array.isArray(result)) {
        throw new Error('De API gaf geen lijst met taken terug.');
      }

      taken = result;
      renderTaken();
    } catch (error) {
      todo.innerHTML =
        `<h2 id="todo-title">To-do list</h2>
         <p role="alert">Taken konden niet worden geladen: ${escapeHtml(error.message)}</p>`;
    }
  }

  todo.addEventListener('change', async event => {
    const checkbox = event.target.closest('input[data-taak-id]');
    if (!checkbox) return;

    const id = Number(checkbox.dataset.taakId);
    checkbox.disabled = true;

    try {
      const updated = await request(`/Taken/${id}/afvinken`, {
        method: 'PATCH'
      });
      taken = taken.map(taak => taak.taakId === id ? updated : taak);
      renderTaken();
    } catch (error) {
      renderTaken(`Afvinken mislukt: ${error.message}`);
    }
  });

  agenda.addEventListener('click', event => {
    const button = event.target.closest('[data-week]');
    if (!button) return;

    weekStart.setDate(
      weekStart.getDate() + Number(button.dataset.week) * 7
    );
    renderAgenda();
  });

  document.querySelector('main').addEventListener('click', async event => {
    const button = event.target.closest('[data-register], [data-unregister]');

    if (!button || !hasAccount || !canRegisterShifts) return;

    const shiftId = button.dataset.register || button.dataset.unregister;
    const isRegister = button.hasAttribute('data-register');

    button.disabled = true;

    try {
      await request(`/shifts/${shiftId}/aanmelden`, {
        method: isRegister ? 'POST' : 'DELETE'
      });

      await loadShifts();
    } catch (error) {
      console.error(
        `${isRegister ? 'Inschrijven' : 'Uitschrijven'} mislukt:`,
        error
      );

      button.disabled = false;
      button.textContent = isRegister
        ? 'Inschrijven mislukt'
        : 'Uitschrijven mislukt';

      setTimeout(() => {
        button.textContent = isRegister
          ? 'Inschrijven'
          : 'Uitschrijven';
      }, 2500);
    }
  });

  window.addEventListener('focus', () => {
    loadShifts();
    loadTaken();
    loadActiviteiten();
  });

  async function initializePage() {
    todo.innerHTML =
      '<h2 id="todo-title">To-do list</h2><p class="muted">Accountgegevens laden…</p>';

    try {
      await loadCurrentUser();
      await Promise.all([
        loadShifts(),
        loadTaken(),
        loadActiviteiten()
      ]);
    } catch (error) {
      console.error('Mijn schema initialiseren mislukt:', error);

      todo.innerHTML =
        `<h2 id="todo-title">To-do list</h2>
         <p role="alert">${escapeHtml(error.message)}</p>`;
      openList.innerHTML =
        `<p class="empty">${escapeHtml(error.message)}</p>`;
      agenda.innerHTML =
        '<h2 id="agenda-title">Agenda niet beschikbaar</h2>';
    }
  }

  initializePage();
});