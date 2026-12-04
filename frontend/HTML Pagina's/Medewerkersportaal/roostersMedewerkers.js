document.addEventListener('DOMContentLoaded', () => {
  const volunteers = { jan: 'Jan de Vries', sarah: 'Sarah Meijer', peter: 'Peter Klaassen', lisa: 'Lisa Bakker' };
  const storageKey = 'avond4daagseShifts';
  const defaultShifts = [
    { id: 'shift-1', type: 'Opbouw', date: '2027-05-17', startTime: '14:00', endTime: '17:00', location: 'Malieveld, Koningskade 64, 2596 AA Den Haag', required: 6, registrations: [] },
    { id: 'shift-2', type: 'Tijdens Avond4daagse', date: '2027-05-17', startTime: '17:00', endTime: '21:30', location: 'Malieveld, Koningskade 64, 2596 AA Den Haag', required: 12, registrations: [] },
    { id: 'shift-3', type: 'Afbouw', date: '2027-05-17', startTime: '21:00', endTime: '22:30', location: 'Malieveld, Koningskade 64, 2596 AA Den Haag', required: 5, registrations: [] }
  ];

  const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  const getShifts = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      return Array.isArray(saved) ? saved : structuredClone(defaultShifts);
    } catch {
      return structuredClone(defaultShifts);
    }
  };
  const saveShifts = shifts => localStorage.setItem(storageKey, JSON.stringify(shifts));
  const registrations = shift => Array.isArray(shift.registrations) ? shift.registrations : [];
  const labelDate = date => new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00`));

  function render() {
    const shifts = getShifts().sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
    document.querySelector('#shift-list').innerHTML = shifts.length ? shifts.map(shift => {
      const names = registrations(shift).map(id => `<li class="registration">${escapeHtml(volunteers[id] || id)}</li>`).join('');
      const full = registrations(shift).length >= Number(shift.required);
      return `<article class="shift-card">
        <div class="shift-type">${escapeHtml(shift.type)}</div>
        <div class="shift-meta">
          <strong>${labelDate(shift.date)}</strong><br>
          ${escapeHtml(shift.startTime)} – ${escapeHtml(shift.endTime)}<br>
          <span class="shift-location"><i class="fa-solid fa-location-dot" aria-hidden="true"></i> ${escapeHtml(shift.location || 'Locatie volgt')}</span><br>
          <span class="capacity">${registrations(shift).length} van ${Number(shift.required)} medewerkers ingeschreven</span>
          <ul class="registrations">${names || '<li>Nog geen inschrijvingen</li>'}</ul>
        </div>
        <div>${full ? '<strong class="capacity">Vol</strong>' : ''}<button class="danger" data-delete="${escapeHtml(shift.id)}" type="button">Verwijderen</button></div>
      </article>`;
    }).join('') : '<p class="empty">Er zijn nog geen shifts geopend.</p>';
  }

  document.querySelector('#shift-form').addEventListener('submit', event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const message = document.querySelector('#form-message');

    if (data.startTime >= data.endTime) {
      message.textContent = 'De eindtijd moet later zijn dan de begintijd.';
      return;
    }

    const shifts = getShifts();
    const duplicate = shifts.some(shift => shift.type === data.type && shift.date === data.date && shift.startTime === data.startTime && shift.endTime === data.endTime);
    if (duplicate) {
      message.textContent = 'Deze shift bestaat al op deze datum en tijd. Kies een andere shift of tijd.';
      return;
    }

    shifts.push({
      id: `shift-${Date.now()}`,
      type: data.type,
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
      location: data.location.trim(),
      required: Number(data.required),
      registrations: []
    });

    saveShifts(shifts);
    event.currentTarget.reset();
    message.textContent = 'De shift is geopend en zichtbaar in Mijn Schema.';
    render();
  });

  document.querySelector('#shift-list').addEventListener('click', event => {
    const button = event.target.closest('[data-delete]');
    if (!button) return;
    saveShifts(getShifts().filter(shift => shift.id !== button.dataset.delete));
    render();
  });

  window.addEventListener('storage', event => {
    if (event.key === storageKey) render();
  });

  render();
});