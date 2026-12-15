document.addEventListener('DOMContentLoaded', () => {
  const api = `${String(window.AVOND4DAAGSE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')}/api`;
  const endpoint = `${api}/Activiteiten`;
  const grid = document.querySelector('#calendar-grid');
  const periodName = document.querySelector('#period-name');
  const calendarTitle = document.querySelector('#calendar-title');
  const calendarEvents = document.querySelector('#calendar-events');
  const selectedDateTitle = document.querySelector('#selected-date-title');
  const dayActivities = document.querySelector('#day-activities');
  const monthButton = document.querySelector('#month-view-button');
  const weekButton = document.querySelector('#week-view-button');
  const form = document.querySelector('.form-card form');
  const saveButton = form.querySelector('button');
  const picker = form.querySelector('.people-picker');
  const title = document.querySelector('#activity-title');
  const time = document.querySelector('#activity-time');
  const location = document.querySelector('#activity-location');
  const note = document.querySelector('#activity-note');
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const dateFromKey = value => new Date(`${value}T12:00:00`);
  const longDate = date => new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  const monthLabel = date => new Intl.DateTimeFormat('nl-NL', { month: 'long', year: 'numeric' }).format(date);
  const monday = date => { const result = new Date(date); result.setDate(result.getDate() - (result.getDay() || 7) + 1); return result; };
  let activities = [];
  let employees = [];
  let accounts = [];
  let displayedDate = new Date();
  let selectedDate = new Date();
  let dateWasChosen = false;
  let view = 'month';
  let editingId = null;
  let assignedIds = [];
  let message = document.createElement('p');
  message.setAttribute('role', 'status');
  form.append(message);

  async function request(url, options) {
    const response = await fetch(url, options);
    if (!response.ok) {
      const body = await response.text();
      let reason = body;
      try { const parsed = JSON.parse(body); reason = typeof parsed === 'string' ? parsed : parsed.detail || parsed.title || body; } catch { /* Tekstfoutmelding. */ }
      throw new Error(reason || `Verzoek mislukt (${response.status}).`);
    }
    return response.status === 204 ? null : response.json();
  }

  const jsonOptions = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const ordered = items => [...items].sort((a, b) => `${a.datum}${a.tijd}`.localeCompare(`${b.datum}${b.tijd}`));
  const itemsOn = date => ordered(activities.filter(item => item.datum === dateKey(date)));

  function renderDayDetails() {
    selectedDateTitle.textContent = longDate(selectedDate);
    const items = itemsOn(selectedDate);
    dayActivities.innerHTML = items.length ? items.map(item => `<article class="activity">
      <div class="activity-time"><span>● &nbsp;${escapeHtml(String(item.tijd).slice(0, 5))}</span><span class="badge">◉ Actief</span></div>
      <b>${escapeHtml(item.activiteitTitel)}</b>
      ${item.adres ? `<p>⌖ ${escapeHtml(item.adres)}</p>` : ''}
      ${item.notitie ? `<p>${escapeHtml(item.notitie)}</p>` : ''}
      <div><button type="button" data-edit="${item.activiteitId}">Bewerken</button>
      <button type="button" data-delete="${item.activiteitId}">Verwijderen</button></div>
    </article>`).join('') : '<p>Er zijn geen activiteiten gepland voor deze dag.</p>';
  }

  function renderSummary(days) {
    const visible = days.flatMap(date => itemsOn(date).map(item => ({ date, item })));
    calendarEvents.innerHTML = visible.length ? visible.map(({ date, item }) => `<div class="upcoming-event">
      <span class="event-date">${date.getDate()}</span><div><b>${longDate(date)}</b><small>${escapeHtml(item.activiteitTitel)}</small></div>
    </div>`).join('') : '<p>Geen activiteiten in deze periode.</p>';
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
      if (muted) displayedDate = new Date(date);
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
      const first = new Date(displayedDate.getFullYear(), displayedDate.getMonth(), 1);
      const start = monday(first);
      const days = Array.from({ length: 42 }, (_, index) => { const date = new Date(start); date.setDate(date.getDate() + index); return date; });
      days.forEach(date => grid.append(dayButton(date, date.getMonth() !== displayedDate.getMonth())));
      periodName.textContent = monthLabel(displayedDate);
      calendarTitle.textContent = `Agenda ${new Intl.DateTimeFormat('nl-NL', { month: 'long' }).format(displayedDate)}`;
      renderSummary(days.filter(date => date.getMonth() === displayedDate.getMonth()));
    } else {
      const start = monday(displayedDate);
      const days = Array.from({ length: 7 }, (_, index) => { const date = new Date(start); date.setDate(date.getDate() + index); return date; });
      days.forEach(date => grid.append(dayButton(date)));
      periodName.textContent = `${longDate(days[0])} – ${longDate(days[6])}`;
      calendarTitle.textContent = 'Agenda week';
      renderSummary(days);
    }
    renderDayDetails();
  }

  function renderEmployees(selected = []) {
    picker.innerHTML = `<div class="people-picker-header"><span>Medewerkers toewijzen</span></div>
      ${employees.length ? employees.map(employee => {
        const account = accounts.find(item => item.accountId === employee.accountId);
        const name = [account?.voornaam, account?.achternaam].filter(Boolean).join(' ') || `Medewerker ${employee.accountId}`;
        return `<label class="person"><input type="checkbox" data-account-id="${employee.accountId}" ${selected.includes(Number(employee.accountId)) ? 'checked' : ''}><span class="initial">${escapeHtml(name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase())}</span>${escapeHtml(name)}</label>`;
      }).join('') : '<p>Geen medewerkers beschikbaar.</p>'}`;
  }

  function resetForm() {
    editingId = null;
    assignedIds = [];
    form.reset();
    renderEmployees();
    form.closest('.form-card').querySelector('h2').textContent = 'Activiteit toevoegen';
    saveButton.textContent = '▣  Activiteit opslaan';
    message.textContent = '';
  }

  async function loadActivities() {
    const result = await request(endpoint);
    if (!Array.isArray(result)) throw new Error('De API gaf geen lijst met activiteiten terug.');
    activities = result;
    if (!dateWasChosen && !itemsOn(selectedDate).length && activities.length) {
      const upcoming = ordered(activities).find(item => item.datum >= dateKey(new Date())) || ordered(activities).at(-1);
      selectedDate = dateFromKey(upcoming.datum);
      displayedDate = new Date(selectedDate);
      dateWasChosen = true;
    }
    render();
  }

  async function loadEmployees() {
    const result = await request(`${api}/Medewerkersaccounts`);
    if (!Array.isArray(result)) throw new Error('De API gaf geen lijst met medewerkers terug.');
    employees = result.filter(item => Number.isInteger(Number(item.accountId)) && Number(item.accountId) > 0);
    try {
      const names = await request(`${api}/Accounts`);
      accounts = Array.isArray(names) ? names : [];
    } catch { accounts = []; }
    renderEmployees();
  }

  document.querySelector('#previous-period').addEventListener('click', () => {
    if (view === 'month') displayedDate = new Date(displayedDate.getFullYear(), displayedDate.getMonth() - 1, 1);
    else displayedDate.setDate(displayedDate.getDate() - 7);
    render();
  });
  document.querySelector('#next-period').addEventListener('click', () => {
    if (view === 'month') displayedDate = new Date(displayedDate.getFullYear(), displayedDate.getMonth() + 1, 1);
    else displayedDate.setDate(displayedDate.getDate() + 7);
    render();
  });
  monthButton.addEventListener('click', () => { view = 'month'; render(); });
  weekButton.addEventListener('click', () => { view = 'week'; render(); });
  document.querySelector('.draaiboek-toolbar button').addEventListener('click', () => {
    resetForm();
    form.closest('.form-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
    title.focus({ preventScroll: true });
  });

  dayActivities.addEventListener('click', async event => {
    const edit = event.target.closest('[data-edit]');
    const remove = event.target.closest('[data-delete]');
    if (edit) {
      const item = activities.find(activity => activity.activiteitId === Number(edit.dataset.edit));
      if (!item) return;
      edit.disabled = true;
      message.textContent = 'Toewijzingen laden…';
      try {
        // De API verbergt Toewijzingen op activiteiten; vraag per medewerker diens activiteiten op.
        const matches = await Promise.all(employees.map(async employee => {
          const assigned = await request(`${endpoint}/medewerker/${employee.accountId}`);
          return assigned.some(activity => activity.activiteitId === item.activiteitId) ? Number(employee.accountId) : null;
        }));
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
        message.textContent = '';
        render();
        form.closest('.form-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (error) { message.textContent = `Toewijzingen konden niet worden geladen: ${error.message}`; }
      finally { edit.disabled = false; }
    }
    if (remove && window.confirm('Deze activiteit verwijderen?')) {
      remove.disabled = true;
      try {
        await request(`${endpoint}/${remove.dataset.delete}`, { method: 'DELETE' });
        if (editingId === Number(remove.dataset.delete)) resetForm();
        await loadActivities();
      } catch (error) { message.textContent = `Verwijderen mislukt: ${error.message}`; remove.disabled = false; }
    }
  });

  saveButton.type = 'submit';
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const activiteitTitel = title.value.trim();
    const tijd = time.value.trim().replace(/^◷\s*/, '');
    if (!activiteitTitel || !/^([01]\d|2[0-3]):[0-5]\d$/.test(tijd)) {
      message.textContent = 'Vul een titel en een geldige tijd (uu:mm) in.';
      return;
    }
    const payload = { activiteitTitel, datum: dateKey(selectedDate), tijd: `${tijd}:00`, adres: location.value.trim(), notitie: note.value.trim() };
    const desired = [...picker.querySelectorAll('input[data-account-id]:checked')].map(input => Number(input.dataset.accountId));
    saveButton.disabled = true;
    message.textContent = 'Activiteit opslaan…';
    try {
      const wasEditing = Boolean(editingId);
      const saved = await request(wasEditing ? `${endpoint}/${editingId}` : endpoint, jsonOptions(wasEditing ? 'PUT' : 'POST', payload));
      const id = saved.activiteitId;
      editingId = id; // Bij een mislukte toewijzing kan opslaan worden herhaald zonder dubbele activiteit.
      await loadActivities();
      const changes = [
        ...desired.filter(accountId => !assignedIds.includes(accountId)).map(accountId => ({ method: 'POST', accountId })),
        ...assignedIds.filter(accountId => !desired.includes(accountId)).map(accountId => ({ method: 'DELETE', accountId }))
      ];
      const results = await Promise.allSettled(changes.map(async ({ method, accountId }) => {
        await request(`${endpoint}/${id}/medewerkers/${accountId}`, { method });
        if (method === 'POST') assignedIds.push(accountId);
        else assignedIds = assignedIds.filter(value => value !== accountId);
      }));
      const failed = results.find(result => result.status === 'rejected');
      if (failed) throw new Error(`Activiteit opgeslagen, maar niet alle medewerkers konden worden toegewezen: ${failed.reason.message}`);
      resetForm();
      message.textContent = 'Activiteit opgeslagen.';
    } catch (error) { message.textContent = `Opslaan mislukt: ${error.message}`; }
    finally { saveButton.disabled = false; }
  });

  render();
  Promise.allSettled([loadActivities(), loadEmployees()]).then(results => {
    if (results[0].status === 'rejected') {
      calendarEvents.textContent = `Activiteiten konden niet worden geladen: ${results[0].reason.message}`;
      dayActivities.textContent = 'Activiteiten niet beschikbaar.';
    }
    if (results[1].status === 'rejected') picker.textContent = `Medewerkers konden niet worden geladen: ${results[1].reason.message}`;
  });
  window.addEventListener('focus', () => loadActivities().catch(error => { calendarEvents.textContent = `Vernieuwen mislukt: ${error.message}`; }));
});