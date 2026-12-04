document.addEventListener("DOMContentLoaded", () => {
  const volunteer = { id: "jan", name: "Jan de Vries" };
  const storageKey = "avond4daagseShifts";
  const todoStorageKey = "mijnSchemaTodos";
  const defaultShifts = [
    { id: "shift-1", type: "Opbouw", date: "2027-05-17", startTime: "14:00", endTime: "17:00", location: "Malieveld, Koningskade 64, 2596 AA Den Haag", required: 6, registrations: [] },
    { id: "shift-2", type: "Tijdens Avond4daagse", date: "2027-05-17", startTime: "17:00", endTime: "21:30", location: "Malieveld, Koningskade 64, 2596 AA Den Haag", required: 12, registrations: [] },
    { id: "shift-3", type: "Afbouw", date: "2027-05-17", startTime: "21:00", endTime: "22:30", location: "Malieveld, Koningskade 64, 2596 AA Den Haag", required: 5, registrations: [] }
  ];
  const scheduleData = {
    "2027-04-26": [null, null, null, { title: "Verken regelaar Avond4daagse", detail: "Tesselsestraat 84 kruispunt · 18:30 - 18:45" }, null, null, null],
    "2027-05-03": [{ title: "Materiaal ophalen", detail: "Opslag AVD · 09:00 - 10:00" }, null, { title: "Routecontrole 5 km", detail: "Startlocatie · 18:30 - 19:30" }, null, null, null, null],
    "2027-05-10": [null, { title: "Instructie vrijwilligers", detail: "Wijkcentrum · 19:00 - 20:30" }, null, null, { title: "Avond4daagse – dag 1", detail: "Malieveld · 17:00 - 21:00" }, { title: "Avond4daagse – dag 2", detail: "Malieveld · 17:00 - 21:00" }, null]
  };
  const defaultTodos = [
    { id: "certificate", title: "Certificaat", detail: "Voeg je certificaat toe op de Mijn Account-pagina.", done: true },
    { id: "photo", title: "Profielfoto", detail: "Voeg een profielfoto toe op de Mijn Account-pagina.", done: false },
    { id: "password", title: "Wachtwoord", detail: "Verander je OTP met je eigen wachtwoord.", done: true }
  ];
  const agenda = document.querySelector(".agenda");
  const todo = document.querySelector(".todo");
  const names = ["Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrijdag", "Zaterdag", "Zondag"];
  let weekStart = monday(new Date(2027, 3, 26));

  function readJson(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return Array.isArray(value) ? value : structuredClone(fallback);
    } catch {
      return structuredClone(fallback);
    }
  }

  function monday(date) {
    const value = new Date(date);
    const day = value.getDay() || 7;
    value.setDate(value.getDate() - day + 1);
    value.setHours(0, 0, 0, 0);
    return value;
  }

  const keyFor = date => date.toISOString().slice(0, 10);
  const registrations = shift => Array.isArray(shift.registrations) ? shift.registrations : [];
  const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const labelDate = date => new Intl.DateTimeFormat("nl-NL", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${date}T12:00:00`));

  function formatRange(start) {
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    const formatter = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long" });
    return `${formatter.format(start)} - ${formatter.format(end)} ${end.getFullYear()}`;
  }

  function renderAgenda() {
    const shifts = readJson(storageKey, defaultShifts);
    const eventsByDay = (scheduleData[keyFor(weekStart)] || []).map(event => event ? [event] : []);

    shifts
      .filter(shift => registrations(shift).includes(volunteer.id))
      .forEach(shift => {
        const shiftDate = new Date(`${shift.date}T12:00:00`);
        const dayIndex = Math.round((shiftDate - weekStart) / 86400000);

        if (dayIndex >= 0 && dayIndex < 7) {
          eventsByDay[dayIndex] ??= [];
          eventsByDay[dayIndex].push({
            title: `Shift: ${shift.type}`,
            detail: `${shift.startTime} - ${shift.endTime} · ${shift.location || "Locatie volgt"}`,
            shiftId: shift.id
          });
        }
      });

    agenda.innerHTML = `
      <div class="schedule-navigation">
        <button class="week-button" type="button" data-week="-1"><span aria-hidden="true">‹</span> Vorige week</button>
        <h2 id="agenda-title">Agenda ${formatRange(weekStart)}</h2>
        <button class="week-button" type="button" data-week="1">Volgende week <span aria-hidden="true">›</span></button>
      </div>`;

    names.forEach((name, index) => {
      const date = new Date(weekStart);
      date.setDate(date.getDate() + index);
      const events = eventsByDay[index] || [];
      const day = document.createElement("div");
      const eventMarkup = events.length
        ? events.map(event => `
            <span>${escapeHtml(event.title)}</span>
            <span class="muted">${escapeHtml(event.detail)}</span>
            ${event.shiftId ? `<button class="agenda-unregister" type="button" data-unregister="${escapeHtml(event.shiftId)}">Uitschrijven</button>` : ""}
          `).join("")
        : `<span class="muted">Geen activiteiten</span>`;

      day.innerHTML = `
        <div class="daybar">${name}</div>
        <div class="agenda-day">
          <b>${date.getDate()}</b>
          ${eventMarkup}
        </div>`;
      agenda.append(day);
    });

    agenda.querySelectorAll("[data-week]").forEach(button => button.addEventListener("click", () => {
      weekStart.setDate(weekStart.getDate() + Number(button.dataset.week) * 7);
      renderAgenda();
    }));
  }

  function renderTodos() {
    const todos = readJson(todoStorageKey, defaultTodos);
    todo.innerHTML = '<h2 id="todo-title">To-do list</h2>';
    todos.forEach(item => {
      const row = document.createElement("label");
      row.className = "todo-item";
      row.innerHTML = `
        <input type="checkbox" data-id="${escapeHtml(item.id)}" ${item.done ? "checked" : ""} aria-label="${escapeHtml(item.title)}">
        <div><b>${escapeHtml(item.title)}</b><span class="muted">${escapeHtml(item.detail)}</span></div>`;
      todo.append(row);
    });
    todo.querySelectorAll("input[type=checkbox]").forEach(checkbox => checkbox.addEventListener("change", () => {
      const updated = readJson(todoStorageKey, defaultTodos).map(item => item.id === checkbox.dataset.id ? { ...item, done: checkbox.checked } : item);
      localStorage.setItem(todoStorageKey, JSON.stringify(updated));
    }));
  }

  function renderShifts() {
    const shifts = readJson(storageKey, defaultShifts).sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
    const open = shifts.filter(shift => !registrations(shift).includes(volunteer.id) && registrations(shift).length < Number(shift.required));
    const mine = shifts.filter(shift => registrations(shift).includes(volunteer.id));

    const card = (shift, enrolled) => `<article class="shift-card">
      <div class="shift-type">${escapeHtml(shift.type)}</div>
      <div class="shift-meta"><strong>${labelDate(shift.date)}</strong><br>${escapeHtml(shift.startTime)} – ${escapeHtml(shift.endTime)}<br><span class="shift-location"><i class="fa-solid fa-location-dot" aria-hidden="true"></i> ${escapeHtml(shift.location || "Locatie volgt")}</span><br><span class="capacity">${registrations(shift).length} van ${Number(shift.required)} medewerkers ingeschreven</span></div>
      <button class="${enrolled ? "danger" : "primary"}" data-${enrolled ? "unregister" : "register"}="${escapeHtml(shift.id)}" type="button">${enrolled ? "Uitschrijven" : "Inschrijven"}</button>
    </article>`;

    document.querySelector("#open-shifts").innerHTML = open.length ? open.map(shift => card(shift, false)).join("") : '<p class="empty">Er zijn momenteel geen open shifts.</p>';
    // Ingeschreven shifts worden in de agenda per betreffende dag weergegeven.
    // De aparte lijst met mijn shifts staat daarom niet meer op deze pagina.
  }

  document.querySelector("main").addEventListener("click", event => {
    const register = event.target.closest("[data-register]");
    const unregister = event.target.closest("[data-unregister]");
    if (!register && !unregister) return;
    const shifts = readJson(storageKey, defaultShifts);
    const id = register?.dataset.register || unregister?.dataset.unregister;
    const shift = shifts.find(item => String(item.id) === id);
    if (!shift) return;
    shift.registrations = registrations(shift);
    if (register) {
      if (shift.registrations.includes(volunteer.id) || shift.registrations.length >= Number(shift.required)) return renderShifts();
      shift.registrations.push(volunteer.id);
    } else {
      shift.registrations = shift.registrations.filter(id => id !== volunteer.id);
    }
    localStorage.setItem(storageKey, JSON.stringify(shifts));
    renderShifts();
    renderAgenda();
  });

  window.addEventListener("storage", event => {
    if (event.key === storageKey) {
      renderShifts();
      renderAgenda();
    }
    if (event.key === todoStorageKey) renderTodos();
  });

  renderAgenda();
  renderTodos();
  renderShifts();
});