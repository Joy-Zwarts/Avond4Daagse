document.addEventListener('DOMContentLoaded', () => {
  const apiRoot = String(
    window.AVOND4DAAGSE_API_BASE_URL || 'http://localhost:8080'
  ).replace(/\/$/, '');

  const apiBase = `${apiRoot}/api`;
  const activiteitenPath = '/Activiteiten';
  const medewerkersPath = '/Medewerkersaccounts';
  const takenPath = '/Taken';

  const grid = document.querySelector('#calendar-grid');
  const periodName = document.querySelector('#period-name');
  const calendarTitle = document.querySelector('#calendar-title');
  const calendarEvents = document.querySelector('#calendar-events');
  const selectedDateTitle = document.querySelector('#selected-date-title');
  const dayActivities = document.querySelector('#day-activities');
  const monthButton = document.querySelector('#month-view-button');
  const weekButton = document.querySelector('#week-view-button');
  const form = document.querySelector('.form-card form');
  const saveButton = form?.querySelector('button');
  const picker = form?.querySelector('.people-picker');
  const title = document.querySelector('#activity-title');
  const time = document.querySelector('#activity-time');
  const location = document.querySelector('#activity-location');
  const note = document.querySelector('#activity-note');

  const taskForm = document.querySelector('#task-form');
  const taskTitle = document.querySelector('#task-title');
  const taskDescription = document.querySelector('#task-description');
  const taskDeadline = document.querySelector('#task-deadline');
  const taskPerson = document.querySelector('#task-person');
  const taskMessage = document.querySelector('#task-message');
  const taskSubmit = document.querySelector('#task-submit');
  const activityCard = document.querySelector('.form-card');
  const taskCard = document.querySelector('.task-card');
  const addActivityButton = document.querySelector('.draaiboek-toolbar button');

  let currentPermissions = new Set();

  if (
    !grid || !periodName || !calendarTitle || !calendarEvents ||
    !selectedDateTitle || !dayActivities || !monthButton || !weekButton ||
    !form || !saveButton || !picker || !title || !time || !location || !note
  ) {
    return;
  }

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);

  const dateKey = date =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  const dateFromKey = value => new Date(`${value}T12:00:00`);

  const longDate = date => new Intl.DateTimeFormat('nl-NL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(date);

  const monthLabel = date => new Intl.DateTimeFormat('nl-NL', {
    month: 'long',
    year: 'numeric'
  }).format(date);

  const monday = date => {
    const result = new Date(date);
    result.setDate(result.getDate() - (result.getDay() || 7) + 1);
    return result;
  };

  let activities = [];
  let employees = [];
  let employeesForTasks = [];
  let accounts = [];
  const employeeDetails = new Map();
  let displayedDate = new Date();
  let selectedDate = new Date();
  let dateWasChosen = false;
  let view = 'month';
  let editingId = null;
  let assignedIds = [];

  const message = document.createElement('p');
  message.setAttribute('role', 'status');
  form.append(message);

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

    if (!authentication?.refreshToken) {
      return false;
    }

    try {
      const response = await fetch(`${apiRoot}/auth/refresh`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          refreshToken: authentication.refreshToken
        })
      });

      if (!response.ok) {
        return false;
      }

      const result = await response.json();

      if (!result.accessToken) {
        return false;
      }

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

    const responseText = await response.text();
    let result = responseText;

    try {
      result = responseText ? JSON.parse(responseText) : null;
    } catch {
      // De API gaf gewone tekst terug.
    }

    if (response.status === 403) {
      throw new Error('Je hebt geen toestemming voor deze actie.');
    }

    if (!response.ok) {
      const reason = typeof result === 'string'
        ? result
        : result?.detail ||
          result?.title ||
          result?.message ||
          (Array.isArray(result) ? result.join(' ') : responseText);

      throw new Error(reason || `Verzoek mislukt (${response.status}).`);
    }

    return response.status === 204 ? null : result;
  }

  const jsonOptions = (method, body) => ({
    method,
    body: JSON.stringify(body)
  });

  const ordered = items => [...items].sort((a, b) =>
    `${a.datum}${a.tijd}`.localeCompare(`${b.datum}${b.tijd}`));

  const itemsOn = date => ordered(
    activities.filter(item => item.datum === dateKey(date))
  );

  function setMessage(text, isError = false) {
    message.textContent = text;
    message.style.color = isError ? '#962e2e' : '';
  }


  function hasPermission(permission) {
    return currentPermissions.has(
      String(permission).toUpperCase()
    );
  }

  async function loadPermissions() {
    const profile = await request('/me');
    const permissions =
      profile?.permissions ??
      profile?.Permissions ??
      [];

    currentPermissions = new Set(
      permissions.map(permission =>
        String(permission).trim().toUpperCase()
      )
    );

    applyPermissionVisibility();
  }

  function applyPermissionVisibility() {
    const canEditActivities = hasPermission('DRAAIBOEK_AANPASSEN');
    const canEditTasks = hasPermission('TAKEN_AANPASSEN');

    activityCard?.toggleAttribute('hidden', !canEditActivities);
    taskCard?.toggleAttribute('hidden', !canEditTasks);
    addActivityButton?.toggleAttribute('hidden', !canEditActivities);

    if (!canEditActivities) {
      editingId = null;
      assignedIds = [];
    }

    // De dagdetails opnieuw renderen nadat de permissions geladen zijn.
    renderDayDetails();
  }
  function setTaskMessage(text, isError = false) {
    if (!taskMessage) return;
    taskMessage.textContent = text;
    taskMessage.style.color = isError ? '#962e2e' : '';
  }

  function renderDayDetails() {
    selectedDateTitle.textContent = longDate(selectedDate);
    const items = itemsOn(selectedDate);

    dayActivities.innerHTML = items.length
      ? items.map(item => `<article class="activity">
          <div class="activity-time">
            <span>● &nbsp;${escapeHtml(String(item.tijd).slice(0, 5))}</span>
            <span class="badge">◉ Actief</span>
          </div>
          <b>${escapeHtml(item.activiteitTitel)}</b>
          ${item.adres ? `<p>⌖ ${escapeHtml(item.adres)}</p>` : ''}
          ${item.notitie ? `<p>${escapeHtml(item.notitie)}</p>` : ''}
          ${hasPermission('DRAAIBOEK_AANPASSEN')
            ? `<div>
                <button type="button" data-edit="${item.activiteitId}">Bewerken</button>
                <button type="button" data-delete="${item.activiteitId}">Verwijderen</button>
              </div>`
            : ''}
        </article>`).join('')
      : '<p>Er zijn geen activiteiten gepland voor deze dag.</p>';
  }

  function renderSummary(days) {
    const visible = days.flatMap(date =>
      itemsOn(date).map(item => ({ date, item }))
    );

    calendarEvents.innerHTML = visible.length
      ? visible.map(({ date, item }) => `<div class="upcoming-event">
          <span class="event-date">${date.getDate()}</span>
          <div>
            <b>${longDate(date)}</b>
            <small>${escapeHtml(item.activiteitTitel)}</small>
          </div>
        </div>`).join('')
      : '<p>Geen activiteiten in deze periode.</p>';
  }

  function dayButton(date, muted = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `calendar-day${muted ? ' muted-day' : ''}${itemsOn(date).length ? ' has-event' : ''}${dateKey(date) === dateKey(selectedDate) ? ' selected-day' : ''}`;
    button.textContent = date.getDate();
    button.setAttribute('aria-label', longDate(date));
    button.setAttribute('aria-pressed', String(dateKey(date) === dateKey(selectedDate)));

    button.addEventListener('click', () => {
      selectedDate = new Date(date);
      dateWasChosen = true;

      if (muted) {
        displayedDate = new Date(date);
      }

      resetForm();
      render();
    });

    return button;
  }

  function render() {
    monthButton.classList.toggle('active', view === 'month');
    weekButton.classList.toggle('active', view === 'week');
    monthButton.setAttribute('aria-pressed', String(view === 'month'));
    weekButton.setAttribute('aria-pressed', String(view === 'week'));
    grid.replaceChildren();

    if (view === 'month') {
      const first = new Date(
        displayedDate.getFullYear(),
        displayedDate.getMonth(),
        1
      );

      const start = monday(first);
      const days = Array.from({ length: 42 }, (_, index) => {
        const date = new Date(start);
        date.setDate(date.getDate() + index);
        return date;
      });

      days.forEach(date => grid.append(
        dayButton(date, date.getMonth() !== displayedDate.getMonth())
      ));

      periodName.textContent = monthLabel(displayedDate);
      calendarTitle.textContent = `Agenda ${new Intl.DateTimeFormat('nl-NL', {
        month: 'long'
      }).format(displayedDate)}`;

      renderSummary(
        days.filter(date => date.getMonth() === displayedDate.getMonth())
      );
    } else {
      const start = monday(displayedDate);
      const days = Array.from({ length: 7 }, (_, index) => {
        const date = new Date(start);
        date.setDate(date.getDate() + index);
        return date;
      });

      days.forEach(date => grid.append(dayButton(date)));
      periodName.textContent = `${longDate(days[0])} – ${longDate(days[6])}`;
      calendarTitle.textContent = 'Agenda week';
      renderSummary(days);
    }

    renderDayDetails();
  }

  function profilePhotoUrl(photoPath) {
    if (!photoPath) return '';

    const url = /^https?:\/\//i.test(photoPath)
      ? photoPath
      : `${apiRoot}${photoPath.startsWith('/') ? photoPath : `/${photoPath}`}`;

    return `${url}${url.includes('?') ? '&' : '?'}v=${Date.now()}`;
  }

  function normalizeRoles(value) {
    if (Array.isArray(value)) {
      return value
        .map(role => typeof role === 'string'
          ? role
          : role?.rolTitel ??
            role?.RolTitel ??
            role?.name ??
            role?.Name ??
            '')
        .filter(Boolean);
    }

    if (Array.isArray(value?.rollen)) {
      return normalizeRoles(value.rollen);
    }

    if (Array.isArray(value?.identityRollen)) {
      return normalizeRoles(value.identityRollen);
    }

    return [];
  }

  function renderEmployees(selected = []) {
    picker.innerHTML = `<div class="people-picker-header">
        <span>Medewerkers toewijzen</span>
      </div>
      ${employees.length
        ? employees.map(employee => {
            const accountId = Number(employee.accountId);
            const details = employeeDetails.get(accountId) ?? {};
            const account = details.account ?? {};
            const name = [account.voornaam, account.achternaam]
              .filter(Boolean)
              .join(' ') || `Medewerker ${accountId}`;
            const roles = details.rollen?.length
              ? details.rollen.join(', ')
              : 'Geen rol';
            const photo = details.profielfoto || '';
            const avatar = photo
              ? `<img class="employee-photo"
                      src="${escapeHtml(profilePhotoUrl(photo))}"
                      alt="Profielfoto van ${escapeHtml(name)}">`
              : `<span class="employee-default-icon" aria-hidden="true">
                    <i class="fa-regular fa-user"></i>
                 </span>`;

            return `<label class="person">
              <input type="checkbox"
                     data-account-id="${accountId}"
                     ${selected.includes(accountId) ? 'checked' : ''}>
              <span class="employee-avatar">${avatar}</span>
              <span class="employee-info">
                <strong>${escapeHtml(name)}</strong>
                <span class="employee-role">${escapeHtml(roles)}</span>
              </span>
            </label>`;
          }).join('')
        : '<p>Geen medewerkers beschikbaar.</p>'}`;
  }

  function renderTaskEmployees() {
    if (!taskPerson) return;

    taskPerson.replaceChildren();

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = employeesForTasks.length
      ? 'Kies een medewerker'
      : 'Geen medewerkers beschikbaar';
    taskPerson.append(placeholder);

    for (const employee of employeesForTasks) {
      const account = employee.account ?? employee.Account ?? {};
      const name = [
        account.voornaam ?? account.Voornaam ?? '',
        account.achternaam ?? account.Achternaam ?? ''
      ].filter(Boolean).join(' ') || `Medewerker ${employee.accountId}`;

      const option = document.createElement('option');
      option.value = String(employee.accountId);
      option.textContent = name;
      taskPerson.append(option);
    }

    taskPerson.disabled = employeesForTasks.length === 0;
  }

  function resetForm() {
    editingId = null;
    assignedIds = [];
    form.reset();
    renderEmployees();
    form.closest('.form-card').querySelector('h2').textContent = 'Activiteit toevoegen';
    saveButton.textContent = '▣  Activiteit opslaan';
    setMessage('');
  }

  async function loadActivities() {
    const result = await request(activiteitenPath);

    if (!Array.isArray(result)) {
      throw new Error('De API gaf geen lijst met activiteiten terug.');
    }

    activities = result;

    if (!dateWasChosen && !itemsOn(selectedDate).length && activities.length) {
      const upcoming = ordered(activities).find(item =>
        item.datum >= dateKey(new Date())
      ) || ordered(activities).at(-1);

      selectedDate = dateFromKey(upcoming.datum);
      displayedDate = new Date(selectedDate);
      dateWasChosen = true;
    }

    render();
  }

  async function loadEmployees() {
    const result = await request(medewerkersPath);

    if (!Array.isArray(result)) {
      throw new Error('De API gaf geen lijst met medewerkers terug.');
    }

    employees = result.filter(employee =>
      Number.isInteger(Number(employee.accountId)) &&
      Number(employee.accountId) > 0
    );

    employeesForTasks = employees;
    accounts = employees
      .map(employee => employee.account ?? employee.Account)
      .filter(Boolean);

    employeeDetails.clear();

    for (const employee of employees) {
      const accountId = Number(employee.accountId);

      employeeDetails.set(accountId, {
        account: employee.account ?? employee.Account ?? {},
        rollen: normalizeRoles(employee.rollen ?? employee.Rollen),
        profielfoto: employee.profielfoto ?? employee.Profielfoto ?? ''
      });
    }

    await Promise.all(
      employees.map(async employee => {
        const accountId = Number(employee.accountId);

        try {
          const rolesResult = await request(
            `${medewerkersPath}/${accountId}/rollen`
          );
          const rollen = normalizeRoles(rolesResult);

          if (rollen.length > 0) {
            const details = employeeDetails.get(accountId);
            employeeDetails.set(accountId, {
              ...details,
              rollen
            });
          }
        } catch (error) {
          console.warn(
            `Rollen voor medewerker ${accountId} konden niet apart worden geladen.`,
            error
          );
        }
      })
    );

    renderEmployees();
    renderTaskEmployees();
  }

  async function saveTask(event) {
    event.preventDefault();

    if (!hasPermission('TAKEN_AANPASSEN')) {
      setTaskMessage('Je hebt geen toestemming om taken aan te passen.', true);
      return;
    }

    if (!taskForm || !taskPerson || !taskTitle || !taskDeadline) {
      return;
    }

    const taakTitel = taskTitle.value.trim();
    const beschrijving = taskDescription?.value.trim() ?? '';
    const datumDeadline = taskDeadline.value;
    const medewerkersaccountId = Number(taskPerson.value);

    if (
      !taakTitel ||
      !datumDeadline ||
      !Number.isInteger(medewerkersaccountId) ||
      medewerkersaccountId <= 0
    ) {
      setTaskMessage('Vul titel, medewerker en deadline in.', true);
      return;
    }

    if (taskSubmit) taskSubmit.disabled = true;
    setTaskMessage('Taak opslaan.');

    try {
      await request(takenPath, {
        method: 'POST',
        body: JSON.stringify({
          taakTitel,
          beschrijving,
          datumDeadline,
          medewerkersaccountId,
          afgevinkt: false
        })
      });

      taskForm.reset();
      setTaskMessage('Taak is toegewezen.');
    } catch (error) {
      setTaskMessage(`Taak opslaan mislukt: ${error.message}`, true);
    } finally {
      if (taskSubmit) taskSubmit.disabled = false;
    }
  }

  document.querySelector('#previous-period').addEventListener('click', () => {
    if (view === 'month') {
      displayedDate = new Date(
        displayedDate.getFullYear(),
        displayedDate.getMonth() - 1,
        1
      );
    } else {
      displayedDate.setDate(displayedDate.getDate() - 7);
    }

    render();
  });

  document.querySelector('#next-period').addEventListener('click', () => {
    if (view === 'month') {
      displayedDate = new Date(
        displayedDate.getFullYear(),
        displayedDate.getMonth() + 1,
        1
      );
    } else {
      displayedDate.setDate(displayedDate.getDate() + 7);
    }

    render();
  });

  monthButton.addEventListener('click', () => {
    view = 'month';
    render();
  });

  weekButton.addEventListener('click', () => {
    view = 'week';
    render();
  });

  addActivityButton?.addEventListener('click', () => {
    if (!hasPermission('DRAAIBOEK_AANPASSEN')) {
      return;
    }

    resetForm();
    form.closest('.form-card').scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
    title.focus({ preventScroll: true });
  });

  dayActivities.addEventListener('click', async event => {
    const edit = event.target.closest('[data-edit]');
    const remove = event.target.closest('[data-delete]');

    if ((edit || remove) && !hasPermission('DRAAIBOEK_AANPASSEN')) {
      return;
    }

    if (edit) {
      const item = activities.find(activity =>
        activity.activiteitId === Number(edit.dataset.edit)
      );

      if (!item) return;

      edit.disabled = true;
      setMessage('Toewijzingen laden…');

      try {
        const matches = await Promise.all(
          employees.map(async employee => {
            const assigned = await request(
              `${activiteitenPath}/medewerker/${employee.accountId}`
            );

            return assigned.some(activity =>
              activity.activiteitId === item.activiteitId
            ) ? Number(employee.accountId) : null;
          })
        );

        assignedIds = matches.filter(id => id !== null);
        editingId = item.activiteitId;
        selectedDate = dateFromKey(item.datum);
        displayedDate = new Date(selectedDate);
        title.value = item.activiteitTitel;
        time.value = String(item.tijd).slice(0, 5);
        location.value = item.adres || '';
        note.value = item.notitie || '';
        renderEmployees(assignedIds);
        form.closest('.form-card').querySelector('h2').textContent = 'Activiteit bewerken';
        saveButton.textContent = '▣  Wijzigingen opslaan';
        setMessage('');
        render();
        form.closest('.form-card').scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      } catch (error) {
        setMessage(
          `Toewijzingen konden niet worden geladen: ${error.message}`,
          true
        );
      } finally {
        edit.disabled = false;
      }
    }

    if (remove && window.confirm('Deze activiteit verwijderen?')) {
      remove.disabled = true;

      try {
        await request(
          `${activiteitenPath}/${remove.dataset.delete}`,
          { method: 'DELETE' }
        );

        if (editingId === Number(remove.dataset.delete)) {
          resetForm();
        }

        await loadActivities();
      } catch (error) {
        setMessage(`Verwijderen mislukt: ${error.message}`, true);
        remove.disabled = false;
      }
    }
  });

  saveButton.type = 'submit';

  form.addEventListener('submit', async event => {
    event.preventDefault();

    const activiteitTitel = title.value.trim();
    const tijdValue = time.value.trim().replace(/^◷\s*/, '');

    if (!activiteitTitel || !/^([01]\d|2[0-3]):[0-5]\d$/.test(tijdValue)) {
      setMessage('Vul een titel en een geldige tijd (uu:mm) in.', true);
      return;
    }

    const payload = {
      activiteitTitel,
      datum: dateKey(selectedDate),
      tijd: `${tijdValue}:00`,
      adres: location.value.trim(),
      notitie: note.value.trim()
    };

    const desired = [...picker.querySelectorAll(
      'input[data-account-id]:checked'
    )].map(input => Number(input.dataset.accountId));

    saveButton.disabled = true;
    setMessage('Activiteit opslaan…');

    try {
      const wasEditing = Boolean(editingId);
      const saved = await request(
        wasEditing ? `${activiteitenPath}/${editingId}` : activiteitenPath,
        jsonOptions(wasEditing ? 'PUT' : 'POST', payload)
      );

      const id = saved?.activiteitId ?? editingId;

      if (!id) {
        throw new Error('De API gaf geen activiteitId terug.');
      }

      editingId = id;
      await loadActivities();

      const changes = [
        ...desired
          .filter(accountId => !assignedIds.includes(accountId))
          .map(accountId => ({ method: 'POST', accountId })),
        ...assignedIds
          .filter(accountId => !desired.includes(accountId))
          .map(accountId => ({ method: 'DELETE', accountId }))
      ];

      const results = await Promise.allSettled(
        changes.map(async ({ method, accountId }) => {
          await request(
            `${activiteitenPath}/${id}/medewerkers/${accountId}`,
            { method }
          );

          if (method === 'POST') {
            assignedIds.push(accountId);
          } else {
            assignedIds = assignedIds.filter(value => value !== accountId);
          }
        })
      );

      const failed = results.find(result => result.status === 'rejected');

      if (failed) {
        throw new Error(
          `Activiteit opgeslagen, maar niet alle medewerkers konden worden toegewezen: ${failed.reason.message}`
        );
      }

      resetForm();
      setMessage('Activiteit opgeslagen.');
    } catch (error) {
      setMessage(`Opslaan mislukt: ${error.message}`, true);
    } finally {
      saveButton.disabled = false;
    }
  });

  taskForm?.addEventListener('submit', saveTask);

  render();

  loadPermissions().catch(error => {
    setMessage(`Permissions konden niet worden geladen: ${error.message}`, true);
  });

  Promise.allSettled([
    loadActivities(),
    loadEmployees()
  ]).then(results => {
    if (results[0].status === 'rejected') {
      calendarEvents.textContent =
        `Activiteiten konden niet worden geladen: ${results[0].reason.message}`;
      dayActivities.textContent = 'Activiteiten niet beschikbaar.';
    }

    if (results[1].status === 'rejected') {
      picker.textContent =
        `Medewerkers konden niet worden geladen: ${results[1].reason.message}`;

      if (taskPerson) {
        taskPerson.replaceChildren();
        const option = document.createElement('option');
        option.value = '';
        option.textContent = 'Medewerkers konden niet worden geladen';
        taskPerson.append(option);
        taskPerson.disabled = true;
      }
    }
  });

  window.addEventListener('focus', () => {
    loadActivities().catch(error => {
      calendarEvents.textContent =
        `Vernieuwen mislukt: ${error.message}`;
    });
    loadEmployees().catch(error => {
      setTaskMessage(`Medewerkers vernieuwen mislukt: ${error.message}`, true);
    });
  });
});
