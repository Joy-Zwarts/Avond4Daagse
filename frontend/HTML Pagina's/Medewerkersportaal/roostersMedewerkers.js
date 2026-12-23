document.addEventListener('DOMContentLoaded', () => {
  const apiRoot = String(
    window.AVOND4DAAGSE_API_BASE_URL || 'http://localhost:8080'
  ).replace(/\/$/, '');

  const endpoint = `${apiRoot}/api/shifts`;

  const list = document.querySelector('#shift-list');
  const form = document.querySelector('#shift-form');
  const message = document.querySelector('#form-message');
  const shiftManagementCard = document.querySelector(
    '#shift-management-card'
  );

  let shifts = [];

  if (!list) {
    return;
  }

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);

  const labelDate = date => {
    const parsedDate = new Date(`${date}T12:00:00`);

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Onbekende datum';
    }

    return new Intl.DateTimeFormat('nl-NL', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(parsedDate);
  };

  const time = value => String(value ?? '').slice(0, 5);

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

  function decodeJwtPayload(token) {
    try {
      const parts = token.split('.');

      if (parts.length !== 3) {
        return null;
      }

      const base64 = parts[1]
        .replaceAll('-', '+')
        .replaceAll('_', '/');

      const paddedBase64 = base64.padEnd(
        base64.length + (4 - base64.length % 4) % 4,
        '='
      );

      const binary = atob(paddedBase64);
      const bytes = Uint8Array.from(binary, character =>
        character.charCodeAt(0)
      );

      return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return null;
    }
  }

  function getTokenPermissions() {
    const authentication = getAuthentication();

    if (!authentication?.accessToken) {
      return [];
    }

    const payload = decodeJwtPayload(authentication.accessToken);

    if (!payload) {
      return [];
    }

    const permissionClaimNames = [
      'permissions',
      'permission',
      'perms',
      'Permissions',
      'Permission',
      'http://schemas.microsoft.com/ws/2008/06/identity/claims/permissions'
    ];

    const values = permissionClaimNames.flatMap(claimName => {
      const value = payload[claimName];

      if (Array.isArray(value)) {
        return value;
      }

      if (typeof value === 'string') {
        return value.split(/[;,\s]+/);
      }

      return [];
    });

    return values
      .map(permission => String(permission).trim())
      .filter(Boolean);
  }

  function hasPermission(permission) {
    const wantedPermission = permission.toUpperCase();

    return getTokenPermissions().some(tokenPermission =>
      tokenPermission.toUpperCase() === wantedPermission
    );
  }

  function applyShiftPermission() {
    if (!shiftManagementCard) {
      return;
    }

    const allowed = hasPermission('SHIFTS_AANPASSEN');

    shiftManagementCard.hidden = !allowed;

    if (!allowed && form) {
      form.reset();
    }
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

      authentication.storage.setItem(
        'accessToken',
        result.accessToken
      );

      if (result.refreshToken) {
        authentication.storage.setItem(
          'refreshToken',
          result.refreshToken
        );
      }

      return true;
    } catch {
      return false;
    }
  }

  async function request(url, options = {}, retry = true) {
    const authentication = getAuthentication();

    if (!authentication?.accessToken) {
      redirectToLogin();
      throw new Error('Je bent niet ingelogd.');
    }

    const requestOptions = { ...options };
    const isFormData = requestOptions.body instanceof FormData;

    requestOptions.headers = {
      Accept: 'application/json',
      Authorization: `Bearer ${authentication.accessToken}`,
      ...(isFormData || !requestOptions.body
        ? {}
        : { 'Content-Type': 'application/json' }),
      ...(options.headers ?? {})
    };

    const response = await fetch(url, requestOptions);

    if (response.status === 401 && retry) {
      const refreshed = await refreshAccessToken();

      if (refreshed) {
        return request(url, options, false);
      }

      redirectToLogin();
      throw new Error('Je sessie is verlopen.');
    }

    if (response.status === 401) {
      redirectToLogin();
      throw new Error('Je sessie is verlopen.');
    }

    if (response.status === 403) {
      throw new Error(
        'Je hebt geen toestemming om deze actie uit te voeren.'
      );
    }

    if (!response.ok) {
      const body = await response.text();
      let reason = body;

      try {
        const parsed = JSON.parse(body);

        reason = typeof parsed === 'string'
          ? parsed
          : parsed.detail ?? parsed.title ?? parsed.message ?? body;
      } catch {
        // De API gaf gewone tekst terug.
      }

      throw new Error(
        reason || `Verzoek mislukt (${response.status}).`
      );
    }

    if (response.status === 204) {
      return null;
    }

    const contentType = response.headers.get('content-type') ?? '';

    return contentType.includes('application/json')
      ? response.json()
      : null;
  }

  function render() {
    list.innerHTML = shifts.length
      ? shifts.map(shift => {
          const count = Number(shift.aantalAanmeldingen ?? 0);
          const required = Number(shift.benodigdeMedewerkers ?? 0);
          const full = count >= required;

          return `<article class="shift-card">
            <div class="shift-type">
              ${escapeHtml(shift.typeShift)}
            </div>

            <div class="shift-meta">
              <strong>${escapeHtml(labelDate(shift.datum))}</strong><br>
              ${escapeHtml(time(shift.begintijd))}
              –
              ${escapeHtml(time(shift.eindtijd))}<br>
              <span class="capacity">
                ${count} van ${required} medewerkers ingeschreven
              </span>
            </div>

            <div>
              ${full ? '<strong class="capacity">Vol</strong>' : ''}
              ${hasPermission('SHIFTS_AANPASSEN')
                ? `<button
                    class="danger"
                    data-delete="${escapeHtml(shift.shiftId)}"
                    type="button"
                  >
                    Verwijderen
                  </button>`
                : ''}
            </div>
          </article>`;
        }).join('')
      : '<p class="empty">Er zijn nog geen shifts geopend.</p>';
  }

  async function loadShifts() {
    list.innerHTML = '<p class="empty">Shifts laden…</p>';

    try {
      const result = await request(endpoint);

      if (!Array.isArray(result)) {
        throw new Error('De API gaf geen lijst met shifts terug.');
      }

      shifts = await Promise.all(
        result.map(async shift => {
          const signups = await request(
            `${endpoint}/${shift.shiftId}/aanmeldingen`
          );

          return {
            ...shift,
            aantalAanmeldingen: Array.isArray(signups)
              ? signups.length
              : 0
          };
        })
      );

      shifts.sort((a, b) =>
        `${a.datum}${a.begintijd}`.localeCompare(
          `${b.datum}${b.begintijd}`
        )
      );

      render();
    } catch (error) {
      list.innerHTML = `<p class="empty">
        Shifts konden niet worden geladen:
        ${escapeHtml(error.message)}
      </p>`;
    }
  }

  applyShiftPermission();

  if (form && message) {
    form.addEventListener('submit', async event => {
      event.preventDefault();

      if (!hasPermission('SHIFTS_AANPASSEN')) {
        message.textContent =
          'Je hebt geen toestemming om shifts te openen.';
        return;
      }

      const data = Object.fromEntries(new FormData(form));
      message.textContent = '';

      if (data.startTime >= data.endTime) {
        message.textContent =
          'De eindtijd moet later zijn dan de begintijd.';
        return;
      }

      const alreadyExists = shifts.some(shift =>
        shift.typeShift === data.type &&
        shift.datum === data.date &&
        time(shift.begintijd) === data.startTime &&
        time(shift.eindtijd) === data.endTime
      );

      if (alreadyExists) {
        message.textContent =
          'Deze shift bestaat al op deze datum en tijd.';
        return;
      }

      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;

      try {
        await request(endpoint, {
          method: 'POST',
          body: JSON.stringify({
            typeShift: data.type,
            datum: data.date,
            begintijd: `${data.startTime}:00`,
            eindtijd: `${data.endTime}:00`,
            benodigdeMedewerkers: Number(data.required)
          })
        });

        form.reset();
        message.textContent =
          'De shift is geopend en zichtbaar in Mijn Schema.';

        await loadShifts();
      } catch (error) {
        message.textContent =
          `Opslaan mislukt: ${error.message}`;
      } finally {
        submit.disabled = false;
      }
    });
  }

  list.addEventListener('click', async event => {
    const button = event.target.closest('[data-delete]');

    if (!button) {
      return;
    }

    if (!hasPermission('SHIFTS_AANPASSEN')) {
      if (message) {
        message.textContent =
          'Je hebt geen toestemming om shifts te verwijderen.';
      }

      return;
    }

    button.disabled = true;

    try {
      await request(
        `${endpoint}/${button.dataset.delete}`,
        { method: 'DELETE' }
      );

      await loadShifts();
    } catch (error) {
      if (message) {
        message.textContent =
          `Verwijderen mislukt: ${error.message}`;
      }

      button.disabled = false;
    }
  });

  loadShifts();
});
