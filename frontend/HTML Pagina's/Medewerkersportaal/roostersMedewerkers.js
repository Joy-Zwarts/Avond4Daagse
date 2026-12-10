document.addEventListener('DOMContentLoaded', () => {
  const apiBase = String(window.AVOND4DAAGSE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');
  const endpoint = `${apiBase}/api/shifts`;
  const list = document.querySelector('#shift-list');
  const form = document.querySelector('#shift-form');
  const message = document.querySelector('#form-message');
  let shifts = [];

  const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  const labelDate = date => new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00`));
  const time = value => String(value).slice(0, 5);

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

  function render() {
    list.innerHTML = shifts.length ? shifts.map(shift => {
      const count = shift.aantalAanmeldingen;
      const full = count >= shift.benodigdeMedewerkers;
      return `<article class="shift-card">
        <div class="shift-type">${escapeHtml(shift.typeShift)}</div>
        <div class="shift-meta">
          <strong>${labelDate(shift.datum)}</strong><br>
          ${escapeHtml(time(shift.begintijd))} – ${escapeHtml(time(shift.eindtijd))}<br>
          <span class="capacity">${count} van ${shift.benodigdeMedewerkers} medewerkers ingeschreven</span>
        </div>
        <div>${full ? '<strong class="capacity">Vol</strong>' : ''}<button class="danger" data-delete="${shift.shiftId}" type="button">Verwijderen</button></div>
      </article>`;
    }).join('') : '<p class="empty">Er zijn nog geen shifts geopend.</p>';
  }

  async function loadShifts() {
    list.innerHTML = '<p class="empty">Shifts laden…</p>';
    try {
      const result = await request(endpoint);
      if (!Array.isArray(result)) throw new Error('De API gaf geen lijst met shifts terug.');
      // Aanmeldingen zijn met [JsonIgnore] verborgen in GET /api/shifts.
      shifts = await Promise.all(result.map(async shift => {
        const signups = await request(`${endpoint}/${shift.shiftId}/aanmeldingen`);
        return { ...shift, aantalAanmeldingen: signups.length };
      }));
      shifts.sort((a, b) => `${a.datum}${a.begintijd}`.localeCompare(`${b.datum}${b.begintijd}`));
      render();
    } catch (error) {
      list.innerHTML = `<p class="empty">Shifts konden niet worden geladen: ${escapeHtml(error.message)}</p>`;
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    message.textContent = '';
    if (data.startTime >= data.endTime) {
      message.textContent = 'De eindtijd moet later zijn dan de begintijd.';
      return;
    }
    if (shifts.some(shift => shift.typeShift === data.type && shift.datum === data.date && time(shift.begintijd) === data.startTime && time(shift.eindtijd) === data.endTime)) {
      message.textContent = 'Deze shift bestaat al op deze datum en tijd.';
      return;
    }
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      await request(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          typeShift: data.type,
          datum: data.date,
          begintijd: `${data.startTime}:00`,
          eindtijd: `${data.endTime}:00`,
          benodigdeMedewerkers: Number(data.required)
        })
      });
      form.reset();
      message.textContent = 'De shift is geopend en zichtbaar in Mijn Schema.';
      await loadShifts();
    } catch (error) {
      message.textContent = `Opslaan mislukt: ${error.message}`;
    } finally {
      submit.disabled = false;
    }
  });

  list.addEventListener('click', async event => {
    const button = event.target.closest('[data-delete]');
    if (!button) return;
    button.disabled = true;
    try {
      await request(`${endpoint}/${button.dataset.delete}`, { method: 'DELETE' });
      await loadShifts();
    } catch (error) {
      message.textContent = `Verwijderen mislukt: ${error.message}`;
      button.disabled = false;
    }
  });

  loadShifts();
});