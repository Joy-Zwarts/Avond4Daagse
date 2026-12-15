document.addEventListener('DOMContentLoaded', () => {
  const apiBase = String(window.AVOND4DAAGSE_API_BASE_URL || 'http://127.0.0.1:8080').replace(/\/$/, '');
  const endpoint = `${apiBase}/api/shifts`;
  const takenEndpoint = `${apiBase}/api/Taken`;
  const activiteitenEndpoint = `${apiBase}/api/Activiteiten`;
  const accountId = Number(window.MEDEWERKERSACCOUNT_ID);
  const hasAccount = Number.isInteger(accountId) && accountId > 0;
  const agenda = document.querySelector('.agenda');
  const todo = document.querySelector('.todo');
  const openList = document.querySelector('#open-shifts');
  const notice = document.querySelector('.notice');
  const names = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag'];
  let shifts = [];
  let taken = [];
  let activiteiten = [];
  let activiteitenFout = '';
  let weekStart = monday(new Date());

  const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  const localDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const labelDate = date => new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00`));
  const time = value => String(value).slice(0, 5);
  const isMine = shift => hasAccount && shift.aanmeldingen.some(signup => Number(signup.medewerkersaccountId) === accountId);

  function monday(date) {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);
    result.setDate(result.getDate() - (result.getDay() || 7) + 1);
    return result;
  }

  async function request(url, options) {
    const response = await fetch(url, options);
    if (!response.ok) {
      const body = await response.text();
      let reason = body;
      try {
        const parsed = JSON.parse(body);
        reason = typeof parsed === 'string' ? parsed : parsed.detail || parsed.title || body;
      } catch {  }
      throw new Error(reason || `Verzoek mislukt (${response.status}).`);
    }
    return response.status === 204 ? null : response.json();
  }

  function renderAgenda() {
    const end = new Date(weekStart);
    end.setDate(end.getDate() + 6);
    const formatter = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long' });
    agenda.innerHTML = `<div class="schedule-navigation">
      <button class="week-button" type="button" data-week="-1"><span aria-hidden="true">‹</span> Vorige week</button>
      <h2 id="agenda-title">Agenda ${formatter.format(weekStart)} - ${formatter.format(end)} ${end.getFullYear()}</h2>
      <button class="week-button" type="button" data-week="1">Volgende week <span aria-hidden="true">›</span></button>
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
      const events = shifts.filter(shift => shift.datum === localDate(date) && isMine(shift));
      const dayActivities = activiteiten.filter(activity => activity.datum === localDate(date));
      const day = document.createElement('div');
      day.innerHTML = `<div class="daybar">${name}</div><div class="agenda-day">
        <b>${date.getDate()}</b>
        ${events.map(shift => `
          <span>Shift: ${escapeHtml(shift.typeShift)}</span>
          <span class="muted">${escapeHtml(time(shift.begintijd))} - ${escapeHtml(time(shift.eindtijd))}</span>
          <button class="agenda-unregister" type="button" data-unregister="${shift.shiftId}">Uitschrijven</button>
        `).join('')}
        ${dayActivities.map(activity => `
          <span>Activiteit: ${escapeHtml(activity.activiteitTitel)}</span>
          <span class="muted">${escapeHtml(time(activity.tijd))}${activity.adres ? ` · ${escapeHtml(activity.adres)}` : ''}</span>
          ${activity.notitie ? `<span class="muted">${escapeHtml(activity.notitie)}</span>` : ''}
        `).join('')}
        ${!events.length && !dayActivities.length ? '<span class="muted">Geen shifts of activiteiten</span>' : ''}
      </div>`;
      agenda.append(day);
    });
  }

  function renderShifts() {
    const open = shifts.filter(shift => !isMine(shift) && shift.aanmeldingen.length < Number(shift.benodigdeMedewerkers));
    openList.innerHTML = open.length ? open.map(shift => `<article class="shift-card">
      <div class="shift-type">${escapeHtml(shift.typeShift)}</div>
      <div class="shift-meta"><strong>${labelDate(shift.datum)}</strong><br>
        ${escapeHtml(time(shift.begintijd))} – ${escapeHtml(time(shift.eindtijd))}<br>
        <span class="capacity">${shift.aanmeldingen.length} van ${shift.benodigdeMedewerkers} medewerkers ingeschreven</span>
      </div>
      <button class="primary" data-register="${shift.shiftId}" type="button" ${hasAccount ? '' : 'disabled title="Log in om je in te schrijven"'}>Inschrijven</button>
    </article>`).join('') : '<p class="empty">Er zijn momenteel geen open shifts.</p>';
  }

  async function loadShifts() {
    openList.innerHTML = '<p class="empty">Shifts laden…</p>';
    try {
      const result = await request(endpoint);
      if (!Array.isArray(result)) throw new Error('De API gaf geen lijst met shifts terug.');
      // Shift.Aanmeldingen heeft [JsonIgnore]; haal inschrijvingen apart op.
      shifts = await Promise.all(result.map(async shift => ({
        ...shift,
        aanmeldingen: await request(`${endpoint}/${shift.shiftId}/aanmeldingen`)
      })));
      shifts.sort((a, b) => `${a.datum}${a.begintijd}`.localeCompare(`${b.datum}${b.begintijd}`));
      renderShifts();
      renderAgenda();
    } catch (error) {
      openList.innerHTML = `<p class="empty">Shifts konden niet worden geladen: ${escapeHtml(error.message)}</p>`;
      agenda.innerHTML = '<h2 id="agenda-title">Agenda niet beschikbaar</h2>';
    }
  }

  async function loadActiviteiten() {
    if (!hasAccount) {
      activiteiten = [];
      activiteitenFout = '';
      renderAgenda();
      return;
    }
    try {
      const result = await request(`${activiteitenEndpoint}/medewerker/${accountId}`);
      if (!Array.isArray(result)) throw new Error('De API gaf geen lijst met activiteiten terug.');
      activiteiten = result.sort((a, b) => `${a.datum}${a.tijd}`.localeCompare(`${b.datum}${b.tijd}`));
      activiteitenFout = '';
    } catch (error) {
      activiteiten = [];
      activiteitenFout = error.message;
    }
    renderAgenda();
  }

  function renderTaken(errorMessage = '') {
    const ordered = [...taken].sort((a, b) => Number(a.afgevinkt) - Number(b.afgevinkt) ||
      (a.datumDeadline || '9999').localeCompare(b.datumDeadline || '9999'));
    todo.innerHTML = `<h2 id="todo-title">To-do list</h2>
      ${errorMessage ? `<p role="alert">${escapeHtml(errorMessage)}</p>` : ''}
      ${ordered.length ? `<ul class="todo-list">${ordered.map(taak => `<li class="todo-item">
        <label><input type="checkbox" data-taak-id="${taak.taakId}" ${taak.afgevinkt ? 'checked' : ''}>
          <span>${escapeHtml(taak.taakTitel)}</span></label>
        ${taak.beschrijving ? `<p class="muted">${escapeHtml(taak.beschrijving)}</p>` : ''}
        ${taak.datumDeadline ? `<small class="muted">Deadline: ${labelDate(taak.datumDeadline.slice(0, 10))}</small>` : ''}
      </li>`).join('')}</ul>` : '<p class="muted">Er zijn geen taken beschikbaar.</p>'}`;
  }

  async function loadTaken() {
    if (!hasAccount) {
      todo.innerHTML = '<h2 id="todo-title">To-do list</h2><p class="muted">Log in om je taken te bekijken.</p>';
      return;
    }
    todo.innerHTML = '<h2 id="todo-title">To-do list</h2><p class="muted">Taken laden…</p>';
    try {
      const result = await request(`${takenEndpoint}/medewerker/${accountId}`);
      if (!Array.isArray(result)) throw new Error('De API gaf geen lijst met taken terug.');
      taken = result;
      renderTaken();
    } catch (error) {
      todo.innerHTML = `<h2 id="todo-title">To-do list</h2><p role="alert">Taken konden niet worden geladen: ${escapeHtml(error.message)}</p>`;
    }
  }

  todo.innerHTML = '<h2 id="todo-title">To-do list</h2><p class="muted">Taken laden…</p>';
  notice.querySelector('strong').textContent = hasAccount ? 'Mijn schema' : 'Niet ingelogd';
  notice.querySelector('span').textContent = hasAccount
    ? 'Kies een shift om je in te schrijven. Je kunt je later weer uitschrijven.'
    : 'Log in om je voor shifts in te schrijven en je eigen agenda te bekijken.';

  todo.addEventListener('change', async event => {
    const checkbox = event.target.closest('input[data-taak-id]');
    if (!checkbox || !hasAccount) return;
    const id = Number(checkbox.dataset.taakId);
    checkbox.disabled = true;
    try {
      const updated = await request(`${takenEndpoint}/${id}/afvinken`, { method: 'PATCH' });
      taken = taken.map(taak => taak.taakId === id ? updated : taak);
      renderTaken();
    } catch (error) {
      renderTaken(`Afvinken mislukt: ${error.message}`);
    }
  });

  agenda.addEventListener('click', event => {
    const button = event.target.closest('[data-week]');
    if (!button) return;
    weekStart.setDate(weekStart.getDate() + Number(button.dataset.week) * 7);
    renderAgenda();
  });

  document.querySelector('main').addEventListener('click', async event => {
    const button = event.target.closest('[data-register], [data-unregister]');
    if (!button || !hasAccount) return;
    const id = button.dataset.register || button.dataset.unregister;
    const isRegister = button.hasAttribute('data-register');
    button.disabled = true;
    try {
      await request(`${endpoint}/${id}/aanmelden/${accountId}`, { method: isRegister ? 'POST' : 'DELETE' });
      await loadShifts();
    } catch (error) {
      notice.querySelector('span').textContent = `${isRegister ? 'Inschrijven' : 'Uitschrijven'} mislukt: ${error.message}`;
      button.disabled = false;
    }
  });

  window.addEventListener('focus', () => {
    loadShifts();
    loadTaken();
    loadActiviteiten();
  });
  loadShifts();
  loadTaken();
  loadActiviteiten();
});