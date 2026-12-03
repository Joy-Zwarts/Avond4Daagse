document.addEventListener('DOMContentLoaded', () => {
  // Vervang deze voorbeeldgebruiker door de ingelogde medewerker bij aansluiting op de backend.
  const volunteer = { id: 'jan', name: 'Jan de Vries' };
  const storageKey = 'avond4daagseShifts';
  const defaultShifts = [
    { id: 'shift-1', type: 'Opbouw', date: '2027-05-17', startTime: '14:00', endTime: '17:00', required: 6, registrations: [] },
    { id: 'shift-2', type: 'Tijdens Avond4daagse', date: '2027-05-17', startTime: '17:00', endTime: '21:30', required: 12, registrations: [] },
    { id: 'shift-3', type: 'Afbouw', date: '2027-05-17', startTime: '21:00', endTime: '22:30', required: 5, registrations: [] }
  ];
  function getShifts() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      return Array.isArray(saved) ? saved : structuredClone(defaultShifts);
    } catch {
      return structuredClone(defaultShifts);
    }
  }
  const saveShifts = shifts => localStorage.setItem(storageKey, JSON.stringify(shifts));
  const registrations = shift => Array.isArray(shift.registrations) ? shift.registrations : [];
  const labelDate = date => new Intl.DateTimeFormat('nl-NL', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(new Date(`${date}T12:00:00`));
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

  function renderShifts() {
    const shifts = getShifts().sort((a, b) =>
      `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
    const open = shifts.filter(shift =>
      !registrations(shift).includes(volunteer.id) &&
      registrations(shift).length < Number(shift.required));
    const mine = shifts.filter(shift => registrations(shift).includes(volunteer.id));

    function card(shift, enrolled) {
      return `<article class="shift-card">
        <div class="shift-type">${escapeHtml(shift.type)}</div>
        <div class="shift-meta"><strong>${labelDate(shift.date)}</strong><br>
          ${escapeHtml(shift.startTime)} – ${escapeHtml(shift.endTime)}<br>
          <span class="capacity">${registrations(shift).length} van ${Number(shift.required)} medewerkers ingeschreven</span>
        </div>
        <button class="${enrolled ? 'danger' : 'primary'}"
          data-${enrolled ? 'unregister' : 'register'}="${escapeHtml(shift.id)}" type="button">
          ${enrolled ? 'Uitschrijven' : 'Inschrijven'}
        </button>
      </article>`;
    }

    document.querySelector('#open-shifts').innerHTML = open.length
      ? open.map(shift => card(shift, false)).join('')
      : '<p class="empty">Er zijn momenteel geen open shifts.</p>';
    document.querySelector('#my-shifts').innerHTML = mine.length
      ? mine.map(shift => card(shift, true)).join('')
      : '<p class="empty">Je bent nog niet ingeschreven voor een shift.</p>';
  }

  document.querySelector('main').addEventListener('click', event => {
    const register = event.target.closest('[data-register]');
    const unregister = event.target.closest('[data-unregister]');
    if (!register && !unregister) return;

    const shifts = getShifts();
    const shift = shifts.find(item => String(item.id) ===
      (register?.dataset.register || unregister?.dataset.unregister));
    if (!shift) return;
    shift.registrations = registrations(shift);

    if (register) {
      if (shift.registrations.includes(volunteer.id) ||
          shift.registrations.length >= Number(shift.required)) {
        renderShifts();
        return;
      }
      shift.registrations.push(volunteer.id);
    } else {
      shift.registrations = shift.registrations.filter(id => id !== volunteer.id);
    }
    saveShifts(shifts);
    renderShifts();
  });

  window.addEventListener('storage', event => {
    if (event.key === storageKey) renderShifts();
  });
  renderShifts();
});
