/* Русскоязычный интерфейс учебного проекта. Пароли не записываются в localStorage. */
let auth = null;
let role = null;
let tours = [];
let countries = [];
const $ = selector => document.querySelector(selector);
const safe = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

function notify(message, error = false) {
  const box = $('#toast');
  box.textContent = message;
  box.className = `show${error ? ' error' : ''}`;
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => { box.className = ''; }, 4500);
}

async function request(path, {method = 'GET', body, protectedRequest = true} = {}) {
  const headers = {'Accept': 'application/json'};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (protectedRequest && auth) {
    headers.Authorization = 'Basic ' + btoa(unescape(encodeURIComponent(auth.email + ':' + auth.password)));
  }
  const response = await fetch(path, {
    method, headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store'
  });
  const content = await response.text();
  let result;
  try { result = content ? JSON.parse(content) : null; } catch { result = content; }
  if (!response.ok) {
    if (response.status === 401) throw new Error('Неверный логин или пароль.');
    if (response.status === 403) throw new Error('Недостаточно прав для выполнения действия.');
    if (response.status === 404) throw new Error('Запись не найдена.');
    const details = typeof result === 'string' ? result : result?.title || result?.message;
    throw new Error(details || `Ошибка сервера (${response.status}).`);
  }
  return result;
}

const money = value => new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 2}).format(value) + ' €';
const statusLabels = {
  SENT: 'Отправлена', SUBMITTED: 'Заполнена', REVIEWED: 'Проверена',
  CREATED: 'Создана', UNDER_REVIEW: 'На рассмотрении', CONFIRMED: 'Подтверждена',
  REJECTED: 'Отклонена', CANCELLED: 'Отменена'
};
const tag = value => statusLabels[value] || value;
const roles = {MANAGER: 'МЕНЕДЖЕР', TOURIST: 'ТУРИСТ'};
function userName(name) {
  return ({'Agency Manager': 'Менеджер агентства', 'Demo Manager': 'Менеджер агентства',
           'Agency Tourist': 'Турист агентства', 'Demo Tourist': 'Турист агентства'})[name] || name;
}
const knownCountries = {
  france: 'Франция', turkiye: 'Турция', 'türkiye': 'Турция', turkey: 'Турция',
  egypt: 'Египет', 'united arab emirates': 'Объединённые Арабские Эмираты',
  china: 'Китай', mali: 'Мали'
};
const knownTours = {
  'Paris 7 days': 'Париж — 7 дней',
  'Istanbul Hot Tour': 'Стамбул — горящий тур',
  'Cairo and Pyramids - 6 days': 'Каир и пирамиды — 6 дней',
  'Dubai City Tour - 5 days': 'Дубай — 5 дней',
  'Beijing and Great Wall - 8 days': 'Пекин и Великая Китайская стена — 8 дней'
};
const knownPlaces = {Moscow: 'Москва', Paris: 'Париж', Beijing: 'Пекин', Istanbul: 'Стамбул',
  'Demo Air': 'Демо Эйр', AIRPLANE: 'Самолёт', TRAIN: 'Поезд', BUS: 'Автобус'};
const countryName = name => knownCountries[String(name || '').trim().toLowerCase()] || name || '';
const tourName = name => knownTours[name] || name || '';
const placeName = name => knownPlaces[name] || countryName(name);
const titleName = name => name === 'Travel preferences' ? 'Пожелания к путешествию' : name;

// Реальные фотографии: Wikimedia Commons. При отсутствии доступа показывается нейтральная заглушка.
// Источник, автор и лицензия каждого изображения приведены внизу страницы.
const photos = {
  france: 'Eiffel_Tower_from_Champ-de-Mars%2C_Paris_2014.jpg',
  turkiye: 'Hagia_Sophia_Istanbul_July_2022-1.jpg',
  egypt: 'Pyramids_of_Giza%2C_Egypt.jpg',
  'united arab emirates': 'Dubai_Burj_Khalifa.jpg',
  china: 'Great_Wall_of_China_%282639612640%29.jpg'
};
const localPhotoNames = {france:'paris.jpg', turkiye:'istanbul.jpg', egypt:'egypte.jpg',
  'united arab emirates':'dubai.jpg', china:'chine.jpg'};
function countryKey(tour) {
  const country = String(tour.country || '').trim().toLowerCase();
  if (['turkiye','türkiye','turkey'].includes(country)) return 'turkiye';
  if (photos[country]) return country;
  const name = String(tour.name || '').toLowerCase();
  if (name.includes('paris')) return 'france';
  if (name.includes('istanbul')) return 'turkiye';
  if (name.includes('cairo') || name.includes('pyramid')) return 'egypt';
  if (name.includes('dubai')) return 'united arab emirates';
  if (name.includes('beijing') || name.includes('great wall')) return 'china';
  return null;
}
function cover(tour, index) {
  const key = countryKey(tour);
  if (!key) return `<div class="cover"><span class="photo-fallback" style="display:grid">🌍</span></div>`;
  const remote = `https://commons.wikimedia.org/wiki/Special:FilePath/${photos[key]}?width=900`;
  const local = `/images/${localPhotoNames[key]}`;
  const alt = `Фотография: ${countryName(tour.country)}`;
  return `<div class="cover"><img loading="lazy" decoding="async" data-photo data-fallback="${safe(remote)}" src="${safe(local)}" alt="${safe(alt)}"><span class="photo-fallback">Фото недоступно</span></div>`;
}
document.addEventListener('error', event => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement) || !img.hasAttribute('data-photo')) return;
  if (img.dataset.fallback) {
    const remote = img.dataset.fallback;
    delete img.dataset.fallback;
    img.src = remote;
  } else {
    img.closest('.cover')?.classList.add('photo-error');
  }
}, true);

async function loadCatalog() {
  tours = await request('/api/tours', {protectedRequest: false});
  $('#tourCount').textContent = `Туров: ${tours.length}`;
  $('#tourCards').innerHTML = tours.map((t, i) => `<article class="card">${cover(t,i)}<div class="card-body">
    <span class="country">${safe(countryName(t.country))}</span><h3>${safe(tourName(t.name))}</h3>
    ${t.isHotTour && t.discountPercent ? `<span class="pill">Скидка ${t.discountPercent}%</span>` : ''}
    <div><span class="price">${money(t.finalPrice)}</span>${t.isHotTour ? `<span class="old">${money(t.price)}</span>` : ''}</div>
    <div class="stock">Свободных мест: ${t.availableSeats}</div>
    <button type="button" class="ghost" data-plan="${t.id}">Добавить в план отдыха</button>
  </div></article>`).join('');
  $('#bookingTourSelect').innerHTML = tours.map(t => `<option value="${t.id}">${safe(tourName(t.name))} — ${money(t.finalPrice)}</option>`).join('');
  countries = await request('/api/countries', {protectedRequest: false});
  $('#countrySelect').innerHTML = countries.map(c => `<option value="${c.id}">${safe(countryName(c.name))}</option>`).join('');
}

async function loadWorkspace() {
  if (!auth) return;
  if (role === 'MANAGER') {
    const [forms, bookings, stats, tickets] = await Promise.all([
      request('/api/travel-forms'), request('/api/applications'),
      request('/api/statistics/countries'), request('/api/tickets')
    ]);
    $('#managerForms').innerHTML = forms.length ? forms.map(f => `<div class="item"><div>
      <b>№${f.id} · ${safe(titleName(f.title))}</b>
      <small>${safe(f.touristEmail)} · ${tag(f.status)} · ${safe(countryName(f.destination || ''))}</small></div>
      <div class="actions">${f.status === 'SUBMITTED' || f.status === 'REVIEWED' ? `<button type="button" class="ghost" data-view-form="${f.id}">${f.status === 'SUBMITTED' ? 'Открыть и проверить' : 'Посмотреть ответы'}</button>` : ''}</div>
    </div>`).join('') : '<span class="empty">Анкеты пока не отправлялись.</span>';
    $('#managerBookings').innerHTML = bookings.length ? bookings.map(b => `<div class="item"><div>
      <b>№${b.id} · ${safe(tourName(b.tourName))}</b><small>${safe(b.touristEmail)} · ${tag(b.status)} · ${money(b.totalPrice)}</small></div>
      <div class="actions">${b.status === 'CREATED' ? `<button class="ghost" data-status="${b.id}:UNDER_REVIEW">Взять на рассмотрение</button>` : ''}
      ${b.status === 'UNDER_REVIEW' ? `<button class="ghost" data-status="${b.id}:CONFIRMED">Подтвердить</button><button class="ghost" data-status="${b.id}:REJECTED">Отклонить</button>` : ''}</div>
    </div>`).join('') : '<span class="empty">Заявок пока нет.</span>';
    $('#stats').innerHTML = stats.length ? stats.map(s => `<div class="item"><b>${safe(countryName(s.country))}</b>
      <span>Подтверждено заявок: ${s.confirmedApplications} · ${money(s.totalAmount)}</span></div>`).join('') : '<span class="empty">Подтверждённых заявок пока нет.</span>';
    $('#ticketList').innerHTML = tickets.length ? tickets.map(t => `<div class="item"><b>${safe(tourName(t.tourName))}</b>
      <small>${safe(placeName(t.type))} · ${safe(placeName(t.departurePlace))} → ${safe(placeName(t.arrivalPlace))} · ${money(t.price)}</small></div>`).join('') : '<span class="empty">Билетов пока нет.</span>';
  } else {
    const [forms, bookings, plan] = await Promise.all([
      request('/api/travel-forms'), request('/api/applications'), request('/api/plans/me')
    ]);
    $('#touristForms').innerHTML = forms.length ? forms.map(f => `<div class="item"><div>
      <b>№${f.id} · ${safe(titleName(f.title))}</b><small>${tag(f.status)} ${f.destination ? '· ' + safe(countryName(f.destination)) : ''}</small>
      ${f.status !== 'SENT' ? `<div class="form-readonly-dates">Дата выезда: ${dateRu(f.desiredDeparture)} · Дата возвращения: ${dateRu(f.desiredReturn)}</div>` : ''}
      ${f.status === 'SENT' ? `<form class="form-answer" data-submit-form="${f.id}">
        <label>Страна назначения<input name="destination" required placeholder="Франция"></label>
        <label>Дата выезда<input name="desiredDeparture" type="date" required></label>
        <label>Дата возвращения<input name="desiredReturn" type="date" required></label>
        <label>Количество путешественников<input name="travelers" type="number" min="1" max="40" value="2" required></label>
        <label>Бюджет (€)<input name="budget" type="number" min="1" value="1500" required></label>
        <label>Пожелания<textarea name="notes" placeholder="Например, тихий отель..."></textarea></label>
        <button class="primary" type="submit">Отправить ответы</button></form>` : ''}</div></div>`).join('') :
      '<span class="empty">Менеджер ещё не отправил вам анкету.</span>';
    $('#myBookings').innerHTML = bookings.length ? bookings.map(b => `<div class="item">
      <b>${safe(tourName(b.tourName))}</b><span>${tag(b.status)} · ${money(b.totalPrice)}</span></div>`).join('') :
      '<span class="empty">У вас пока нет заявок.</span>';
    $('#myPlan').innerHTML = plan.tours.length ? plan.tours.map(t => `<div class="item">
      <b>${safe(tourName(t.name))}</b><div class="actions"><span>${money(t.finalPrice)}</span><button class="ghost" data-remove="${t.id}">Удалить</button></div></div>`).join('') +
      `<strong>Общая стоимость: ${money(plan.totalPrice)}</strong>` : '<span class="empty">Выберите тур из каталога.</span>';
  }
}

async function login(event) {
  event.preventDefault();
  const email = $('#loginEmail').value.trim();
  const password = $('#loginPassword').value;
  auth = {email, password};
  try {
    const user = await request('/api/auth/me');
    role = user.role;
    $('#sessionName').textContent = `${userName(user.fullName)} · ${roles[role] || role}`;
    $('#roleTag').textContent = roles[role] || role;
    $('#locked').classList.add('hide');
    $('#managerUI').classList.toggle('hide', role !== 'MANAGER');
    $('#touristUI').classList.toggle('hide', role !== 'TOURIST');
    $('#loginPassword').value = '';
    await loadWorkspace();
    notify(`Вход выполнен: ${userName(user.fullName)}`);
  } catch (error) {
    logout();
    notify(`Не удалось войти: ${error.message}`, true);
  }
}
function logout() {
  auth = null; role = null;
  $('#sessionName').textContent = 'Не авторизован';
  $('#roleTag').textContent = 'Требуется вход';
  $('#locked').classList.remove('hide');
  $('#managerUI').classList.add('hide');
  $('#touristUI').classList.add('hide');
  $('#loginPassword').value = '';
}
async function wrap(fn) { try { await fn(); } catch (error) { notify(error.message, true); } }
function formData(form) { return Object.fromEntries(new FormData(form).entries()); }

$('#loginForm').addEventListener('submit', login);
$('#logoutBtn').addEventListener('click', () => { logout(); notify('Вы вышли из системы.'); });
$('#newForm').addEventListener('submit', event => { event.preventDefault(); wrap(async () => {
  await request('/api/travel-forms', {method:'POST', body:formData(event.target)});
  notify('Анкета отправлена туристу.'); await loadWorkspace();
}); });
$('#newBooking').addEventListener('submit', event => { event.preventDefault(); wrap(async () => {
  const raw = formData(event.target);
  await request('/api/applications', {method:'POST', body:{...raw, tourId:Number(raw.tourId)}});
  notify('Заявка создана.'); await loadCatalog(); await loadWorkspace();
}); });
$('#newTour').addEventListener('submit', event => { event.preventDefault(); wrap(async () => {
  const raw = formData(event.target);
  const body = {...raw, countryId:Number(raw.countryId), price:Number(raw.price),
    availableSeats:Number(raw.availableSeats), discountPercent:Number(raw.discountPercent || 0),
    isHotTour:!!raw.isHotTour};
  await request('/api/tours', {method:'POST', body});
  notify('Тур добавлен в каталог.'); event.target.reset(); await loadCatalog(); await loadWorkspace();
}); });
document.addEventListener('submit', event => {
  const form = event.target.closest('[data-submit-form]');
  if (!form) return;
  event.preventDefault();
  wrap(async () => {
    const raw = formData(form);
    if (!raw.desiredDeparture || !raw.desiredReturn || raw.desiredReturn <= raw.desiredDeparture)
      throw new Error('Дата возвращения должна быть позже даты выезда.');
    await request(`/api/travel-forms/${form.dataset.submitForm}/submit`, {
      method:'POST', body:{destination:raw.destination, desiredDeparture:raw.desiredDeparture,
        desiredReturn:raw.desiredReturn,
        travelers:Number(raw.travelers), budget:Number(raw.budget), notes:raw.notes}
    });
    notify('Ответы отправлены менеджеру.'); await loadWorkspace();
  });
});
// Le manager doit lire les réponses avant de confirmer la vérification.
let selectedFormId = null;
function dateRu(value) {
  if (!value) return 'Не указана';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Не указана' :
    new Intl.DateTimeFormat('ru-RU', {timeZone: 'UTC'}).format(date);
}
function detailRow(title, value) {
  return `<div><dt>${safe(title)}</dt><dd>${safe(value ?? 'Не указано')}</dd></div>`;
}
async function showFormDetails(id) {
  const form = await request(`/api/travel-forms/${id}`);
  selectedFormId = form.id;
  $('#formDetailsHeading').textContent = `Анкета №${form.id} — ${titleName(form.title)}`;
  $('#formDetailsBody').innerHTML = `<dl class="form-details-grid">
    ${detailRow('Турист', form.touristEmail)}
    ${detailRow('Статус', tag(form.status))}
    ${detailRow('Страна назначения', countryName(form.destination) || 'Не указана')}
    ${detailRow('Дата выезда', dateRu(form.desiredDeparture))}
    ${detailRow('Дата возвращения', form.desiredReturn ? dateRu(form.desiredReturn) : 'Не указана (старая анкета)')}
    ${detailRow('Количество путешественников', form.travelers)}
    ${detailRow('Бюджет', form.budget != null ? money(form.budget) : 'Не указан')}
    ${detailRow('Пожелания туриста', form.notes || 'Не указаны')}
  </dl>`;
  $('#confirmReview').classList.toggle('hide', form.status !== 'SUBMITTED');
  $('#formDetailsDialog').showModal();
}
$('#closeFormDetails').addEventListener('click', () => $('#formDetailsDialog').close());
$('#formDetailsDialog').addEventListener('close', () => { selectedFormId = null; });
$('#confirmReview').addEventListener('click', () => wrap(async () => {
  if (selectedFormId == null) return;
  $('#confirmReview').disabled = true;
  try {
    await request(`/api/travel-forms/${selectedFormId}/review`, {method:'PATCH'});
    $('#formDetailsDialog').close();
    notify('Анкета проверена менеджером.');
    await loadWorkspace();
  } finally { $('#confirmReview').disabled = false; }
}));
// Eviter une date de retour antérieure au départ dans le formulaire du touriste.
document.addEventListener('change', event => {
  if (!event.target.matches('input[name="desiredDeparture"]')) return;
  const form = event.target.closest('form[data-submit-form]');
  const returnInput = form?.querySelector('input[name="desiredReturn"]');
  if (!returnInput) return;
  returnInput.min = event.target.value || '';
  if (returnInput.value && returnInput.value <= event.target.value) returnInput.value = '';
});

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  wrap(async () => {
    if (button.dataset.plan) {
      if (role !== 'TOURIST') { notify('Для создания плана отдыха войдите как турист.', true); return; }
      await request('/api/plans/add-tour', {method:'POST', body:{tourId:Number(button.dataset.plan)}});
      notify('Тур добавлен в план отдыха.'); await loadWorkspace();
    }
    if (button.dataset.remove) {
      await request(`/api/plans/remove-tour/${button.dataset.remove}`, {method:'DELETE'});
      notify('Тур удалён из плана.'); await loadWorkspace();
    }
    if (button.dataset.viewForm) {
      await showFormDetails(Number(button.dataset.viewForm));
    }
    if (button.dataset.status) {
      const [id, status] = button.dataset.status.split(':');
      await request(`/api/applications/${id}/status`, {method:'PATCH', body:{status}});
      notify(`Статус заявки: ${tag(status)}`); await loadWorkspace();
    }
  });
});
loadCatalog().catch(error => notify(`Не удалось загрузить каталог: ${error.message}`, true));
