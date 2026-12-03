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
const tag = value => statusLabels[value] || String(value ?? '');
const roles = {MANAGER: 'МЕНЕДЖЕР', TOURIST: 'ТУРИСТ'};
function userName(name) {
  return ({'Agency Manager': 'Менеджер агентства', 'Demo Manager': 'Менеджер агентства',
           'Agency Tourist': 'Турист агентства', 'Demo Tourist': 'Турист агентства'})[name] || name;
}
const knownCountries = {
  france: 'Франция', 'france ': 'Франция',
  turkiye: 'Турция', 'türkiye': 'Турция', turkey: 'Турция', turquie: 'Турция', 'турция': 'Турция',
  egypt: 'Египет', egypte: 'Египет', 'египет': 'Египет',
  'united arab emirates': 'Объединённые Арабские Эмираты', uae: 'Объединённые Арабские Эмираты', 'emirats arabes unis': 'Объединённые Арабские Эмираты',
  china: 'Китай', chine: 'Китай', 'китай': 'Китай',
  mali: 'Мали',
  senegal: 'Сенегал', 'sénégal': 'Сенегал', 'сенегал': 'Сенегал',
  'south africa': 'Южно-Африканская Республика', 'afrique du sud': 'Южно-Африканская Республика', 'south african republic': 'Южно-Африканская Республика', 'южная африка': 'Южно-Африканская Республика', 'юар': 'Южно-Африканская Республика', 'южно-африканская республика': 'Южно-Африканская Республика',
  russia: 'Россия', russie: 'Россия', 'россия': 'Россия', 'russian federation': 'Россия', 'российская федерация': 'Россия'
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
function splitTourDisplay(name) {
  const label = tourName(name);
  const match = label.match(/^(.*?)(?:\s+—\s+)(.+)$/);
  if (!match) return {title: label, meta: ''};
  return {title: match[1].trim(), meta: match[2].trim()};
}
// Libellés compacts pour les listes et les sélecteurs, sans modifier la base.
// Продолжительность считается по календарным датам, а не по старому названию тура.
function stayDays(record) {
  const parse = value => {
    const iso = String(value || '').slice(0,10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return NaN;
    const date = new Date(iso+'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===iso ? date.getTime() : NaN;
  };
  const n = (parse(record?.endDate)-parse(record?.startDate))/86400000;
  return Number.isInteger(n) && n>=0 ? n+1 : null;
}
function russianCount(n, forms) {
  const last=n%10, lastTwo=n%100;
  return `${n} ${lastTwo>=11&&lastTwo<=14 ? forms[2] : last===1 ? forms[0] : last>=2&&last<=4 ? forms[1] : forms[2]}`;
}
function durationLabel(record) {
  const n=stayDays(record);
  return n===null ? '' : russianCount(n,['день','дня','дней']);
}
function stayLabel(record) {
  const n=stayDays(record);
  return n===null ? 'Уточняется' : `${durationLabel(record)} / ${russianCount(n-1,['ночь','ночи','ночей'])}`;
}
function displayMeta(name, record) {
  const {meta}=splitTourDisplay(name);
  if (record) return durationLabel(record) || '';
  // Never claim a stale duration when the dates are not available.
  return /^\d+\s+д/i.test(meta) ? '' : meta;
}
function compactTourName(name, record) {
  const {title}=splitTourDisplay(name), meta=displayMeta(name,record);
  return meta ? `${title} (${meta})` : title;
}
function tourListTitle(name, record) {
  const {title}=splitTourDisplay(name), meta=displayMeta(name,record);
  return `${safe(title)}${meta ? ` <span class="list-tour-meta">${safe(meta)}</span>` : ''}`;
}

// Реальные фотографии: Wikimedia Commons. При отсутствии доступа показывается нейтральная заглушка.
// Источник, автор и лицензия каждого изображения приведены внизу страницы.
const photos = {
  france: 'Eiffel_Tower_from_Champ-de-Mars%2C_Paris_2014.jpg',
  turkiye: 'Hagia_Sophia_Istanbul_July_2022-1.jpg',
  egypt: 'Pyramids_of_Giza%2C_Egypt.jpg',
  'united arab emirates': 'Dubai_Burj_Khalifa.jpg',
  china: 'Great_Wall_of_China_%282639612640%29.jpg',
  'senegal': 'Ngor_Senegal.jpg',
  'south-africa': 'Cape_Town.jpg',
  'petersburg': 'Church_of_the_Saviour_on_the_Blood-st._Petersburg.jpg',
  'sochi': '%D0%9C%D0%BE%D1%80%D1%81%D0%BA%D0%BE%D0%B9-%D0%9F%D0%BE%D1%80%D1%82-%D0%A1%D0%BE%D1%87%D0%B8-%D0%B2%D0%B8%D0%B4-%D1%81%D0%B2%D0%B5%D1%80%D1%85%D1%83.jpg'
};
const localPhotoNames = {france:'paris.jpg', turkiye:'istanbul.jpg', egypt:'egypte.jpg',
  'united arab emirates':'dubai.jpg', china:'chine.jpg', senegal:'dakar.jpg', 'south-africa':'cape-town.jpg', petersburg:'saint-petersburg.jpg', sochi:'sochi.jpg'};
function countryKey(tour) {
  const country = String(tour.country || '').trim().toLowerCase();
  if (['turkiye','türkiye','turkey','turquie','турция'].includes(country)) return 'turkiye';
  if (['egypt','egypte','египет'].includes(country)) return 'egypt';
  if (['china','chine','китай'].includes(country)) return 'china';
  if (['united arab emirates','uae','emirats arabes unis'].includes(country)) return 'united arab emirates';
  const normalizedCountry = countryName(tour.country);
  const tourLabel = String(tour.name || '').toLowerCase();
  if (normalizedCountry === 'Сенегал') return 'senegal';
  if (normalizedCountry === 'Южно-Африканская Республика') return 'south-africa';
  if (normalizedCountry === 'Россия') {
    if (/сочи|sochi/.test(tourLabel)) return 'sochi';
    if (/петербург|petersburg/.test(tourLabel)) return 'petersburg';
  }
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

// Catalogue : filtres locaux, sans modifier les données ni les routes API.
function renderCatalog() {
  const query = $('#tourSearch').value.trim().toLocaleLowerCase('ru');
  const country = $('#filterCountry').value;
  const budget = $('#filterBudget').value;
  const hot = $('#filterHot').checked;
  const sort = $('#filterSort').value;
  let visible = tours.filter(t => {
    const haystack = [t.name, tourName(t.name), t.country, countryName(t.country)].join(' ').toLocaleLowerCase('ru');
    return (!query || haystack.includes(query)) && (!country || countryName(t.country) === country)
      && (budget === '' || Number(t.finalPrice) <= Number(budget)) && (!hot || t.isHotTour);
  });
  if (sort === 'priceAsc') visible.sort((a,b) => a.finalPrice - b.finalPrice);
  if (sort === 'priceDesc') visible.sort((a,b) => b.finalPrice - a.finalPrice);
  $('#tourCount').textContent = `Туров: ${visible.length} из ${tours.length}`;
  $('#tourCards').innerHTML = visible.length ? visible.map((t,i) => {
    const display = splitTourDisplay(t.name);
    const meta = durationLabel(t);
    return `<article class="card">${cover(t,i)}<div class="card-body">
      <div class="card-meta"><span class="country">${safe(countryName(t.country))}</span>${t.isHotTour && t.discountPercent ? `<span class="pill">−${safe(t.discountPercent)}%</span>` : ''}</div>
      <h3 class="tour-title">${safe(display.title)}</h3>
      <div class="tour-subline">${meta ? `<span class="tour-chip">${safe(meta)}</span>` : (t.isHotTour ? '<span class="tour-chip">Горящий тур</span>' : '')}</div>
      <div class="card-pricing"><span class="price">${money(t.finalPrice)}</span>${t.isHotTour && Number(t.finalPrice) < Number(t.price) ? `<span class="old">${money(t.price)}</span>` : ''}</div>
      <div class="stock"><span class="stock-dot ${Number(t.availableSeats) <= 0 ? 'sold-out' : ''}"></span>Свободных мест: ${safe(t.availableSeats)}</div>
      <button type="button" class="ghost tour-detail-btn" data-tour-details="${safe(t.id)}">Подробнее</button>
      <button type="button" class="primary" data-plan="${safe(t.id)}" ${Number(t.availableSeats) <= 0 ? 'disabled' : ''}>${Number(t.availableSeats) <= 0 ? 'Нет свободных мест' : '＋ В план отдыха'}</button>
    </div></article>`;
  }).join('') : '<div class="catalog-empty panel pad"><h3>Туры не найдены</h3><p>Попробуйте изменить условия поиска.</p></div>';
}
async function loadCatalog() {
  tours = await request('/api/tours', {protectedRequest: false});
  const filter = $('#filterCountry');
  const selected = filter.value;
  const names = [...new Set(tours.map(t => countryName(t.country)).filter(Boolean))].sort((a,b) => a.localeCompare(b,'ru'));
  filter.innerHTML = '<option value="">Все страны</option>' + names.map(n => `<option value="${safe(n)}">${safe(n)}</option>`).join('');
  if (names.includes(selected)) filter.value = selected;
  renderCatalog();
  $('#homeDestinations').innerHTML=tours.slice(0,4).map(t=>`<button type="button" class="destination-tile" data-tour-details="${safe(t.id)}">${cover(t,0)}<span><small>${safe(countryName(t.country))}</small><strong>${safe(splitTourDisplay(t.name).title)}</strong><small>от ${money(t.finalPrice)}</small></span></button>`).join('');
  $('#bookingTourSelect').innerHTML = tours.map(t => `<option value="${t.id}">${safe(compactTourName(t.name,t))} · ${money(t.finalPrice)}</option>`).join('');
  const directSelect = $('#directOfferTourSelect'), oldOfferTour = directSelect.value;
  directSelect.innerHTML = '<option value="">Выберите тур</option>' + tours.filter(t=>Number(t.availableSeats)>0&&String(t.startDate).slice(0,10)>=todayIso()).map(t=>`<option value="${safe(t.id)}">${safe(compactTourName(t.name,t))} · ${money(t.finalPrice)}</option>`).join('');
  if(Array.from(directSelect.options).some(o=>o.value===oldOfferTour)) directSelect.value=oldOfferTour;
  updateDirectOfferTotal();
  countries = await request('/api/countries', {protectedRequest: false});
  const countrySelect = $('#countrySelect');
  const previousCountry = countrySelect.value;
  countrySelect.innerHTML = countries.map(c => `<option value="${safe(c.id)}">${safe(countryName(c.name))}</option>`).join('');
  if (countries.some(c => String(c.id) === previousCountry)) countrySelect.value = previousCountry;
  $('#countryList').innerHTML = countries.map(c => `<article class="country-record"><strong>${safe(countryName(c.name))}</strong><small>${safe(c.description || 'Описание не указано')}</small><button type="button" class="ghost" data-edit-country="${safe(c.id)}">Изменить</button></article>`).join('');
  renderManagerTours();
  const ticketSelect = $('#ticketTourSelect');
  const oldTicketTour = ticketSelect.value;
  ticketSelect.innerHTML = '<option value="">Выберите тур</option>' + tours.map(t => `<option value="${safe(t.id)}">${safe(compactTourName(t.name,t))}</option>`).join('');
  if (tours.some(t => String(t.id) === oldTicketTour)) ticketSelect.value = oldTicketTour;
  if (role === 'MANAGER') renderCountryStats();
  if (role === 'TOURIST') renderMyBookings();
}

// Navigation dans les espaces personnels : les formulaires restent dans le DOM.
const menuItems = {
  MANAGER: [['forms','Анкеты туристов'],['clients','Туристы'],['bookings','Заявки и бронирования'],['tours','Управление турами'],['countries','Справочник стран'],['stats','Статистика по странам'],['tickets','Билеты']],
  TOURIST: [['forms','Мои анкеты'],['plan','Мой план отдыха'],['bookings','Мои заявки'],['tickets','Мои билеты']]
};
function showWorkspaceSection(key) {
  const root = role === 'MANAGER' ? $('#managerUI') : $('#touristUI');
  root.querySelectorAll('[data-section]').forEach(panel => panel.classList.toggle('hide', panel.dataset.section !== key));
  $('#workspaceNav').querySelectorAll('button').forEach(button => {
    if (button.dataset.workspaceSection === key) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  });
}
function updateWorkspaceNav() {
  const signedIn = !!menuItems[role];
  $('#loginGuest').classList.toggle('hide', signedIn);
  $('#registerGuest').classList.add('hide');
  $('#registerForm').reset();
  $('#registerError').hidden = true;
  $('#signedInMenu').classList.toggle('hide', !signedIn);
  $('#workspaceLayout').classList.toggle('signed-in', signedIn);
  $('#accountLink').textContent = signedIn ? 'Мой профиль' : 'Войти / Регистрация';
  if (!signedIn) { $('#workspaceNav').replaceChildren(); return; }
  $('#workspaceRoleTitle').textContent = role === 'MANAGER' ? 'Панель менеджера' : 'Кабинет туриста';
  $('#workspaceNav').innerHTML = menuItems[role].map(([key,label]) => `<button type="button" class="nav-item" data-workspace-section="${key}">${label}</button>`).join('');
  showWorkspaceSection(menuItems[role][0][0]);
}
$('#workspaceNav').addEventListener('click', event => {
  const button = event.target.closest('[data-workspace-section]');
  if (button && menuItems[role]?.some(([key]) => key === button.dataset.workspaceSection)) showWorkspaceSection(button.dataset.workspaceSection);
});
const heroSlides=[{label:'DAYANA · Мир открытий',markup:'<div class="cover"><img src="/images/hero-home.webp" alt="Пейзаж"></div>'},...[
  ['France','Paris','Париж'],['Egypt','Cairo','Египет'],['Senegal','Дакар','Сенегал'],['Russia','Сочи','Сочи']
].map(([country,name,label])=>({label,markup:cover({country,name},0)}))];
let heroIndex=0, heroPlaying=!matchMedia('(prefers-reduced-motion: reduce)').matches;
function showHero(index){heroIndex=(index+heroSlides.length)%heroSlides.length; $('#heroVisual').innerHTML=heroSlides[heroIndex].markup;$('#heroCaption').textContent=heroSlides[heroIndex].label;}
function toggleHero(){ $('#heroPause').textContent=heroPlaying?'Ⅱ':'▶';$('#heroPause').setAttribute('aria-label',heroPlaying?'Приостановить слайды':'Запустить слайды');}
showHero(0);toggleHero();$('#heroPrev').onclick=()=>showHero(heroIndex-1);$('#heroNext').onclick=()=>showHero(heroIndex+1);$('#heroPause').onclick=()=>{heroPlaying=!heroPlaying;toggleHero();};
setInterval(()=>{if(heroPlaying&&!document.hidden&&!$('#home').hidden)showHero(heroIndex+1);},6500);
$('#tourSearch').addEventListener('input', renderCatalog);
$('#filterBudget').addEventListener('input', renderCatalog);
['#filterCountry','#filterHot','#filterSort'].forEach(id => $(id).addEventListener('change',renderCatalog));
$('#resetFilters').addEventListener('click', () => {
  $('#tourSearch').value = ''; $('#filterCountry').value = ''; $('#filterBudget').value = '';
  $('#filterHot').checked = false; $('#filterSort').value = 'default'; renderCatalog();
});

async function loadWorkspace() {
  if (!auth) return;
  if (role === 'MANAGER') {
    const [forms, bookings, stats, tickets, clients] = await Promise.all([
      request('/api/travel-forms'), request('/api/applications'),
      request('/api/statistics/countries?'+new URLSearchParams(Object.entries(formData($('#statsPeriod'))).filter(([k,v])=>v))), request('/api/tickets'), request('/api/auth/tourists')
    ]);
    managerFormsData = forms; managerBookingsData = bookings;
    clientData = clients; renderClients();
    renderManagerForms(); renderManagerBookings(); renderManagerOffers();
    countryStatsData = stats; ticketData = tickets;
    renderCountryStats(); renderTickets();
  } else {
    const [forms, bookings, plan, personalTickets] = await Promise.all([
      request('/api/travel-forms'), request('/api/applications'), request('/api/plans/me'), request('/api/tickets')
    ]);
    const questionnaires = forms.filter(f=>!isDirectOffer(f));
    $('#touristForms').innerHTML = questionnaires.length ? questionnaires.map(f => `<article class="tourist-form-card ${f.status === 'SENT' ? 'is-open' : 'is-readonly'}">
      <div class="tourist-form-head">
        <div>
          <p class="tourist-form-label">Анкета №${f.id}</p>
          <h4>${safe(titleName(f.title))}</h4>
        </div>
        <span class="status-badge ${f.status === 'SENT' ? 'is-pending' : 'is-success'}">${f.status==='SENT'?'Ожидает заполнения':safe(tag(f.status))}</span>
      </div>
      ${f.managerMessage?`<div class="tourist-form-note"><b>Сообщение менеджера:</b> ${safe(f.managerMessage)}</div>`:''}
      ${f.status!=='SENT'?`<div class="tourist-form-summary">
        <span><b>Направление:</b> ${f.destination ? safe(countryName(f.destination)) : 'ещё не выбрано'}</span>
        <span><b>Дата выезда:</b> ${dateRu(f.desiredDeparture)}</span>
        <span><b>Дата возвращения:</b> ${f.desiredReturn ? dateRu(f.desiredReturn) : 'Не указана'}</span>
        <span><b>Путешественников:</b> ${f.travelers || '—'}</span>
        <span><b>Бюджет:</b> ${f.budget != null ? money(f.budget) : '—'}</span><span><b>Продолжительность:</b> ${f.desiredDeparture&&f.desiredReturn?Math.round((new Date(f.desiredReturn)-new Date(f.desiredDeparture))/86400000)+' ноч.':'—'}</span>
      </div>
      ${f.notes ? `<div class="tourist-form-note"><b>Пожелания:</b> ${safe(f.notes)}</div>` : ''}`:''}
      ${renderOffer(f)}
      ${f.status === 'SENT' ? `<form class="form-answer tourist-form-answer" data-submit-form="${f.id}">
        <label>Страна назначения<input name="destination" list="destinationOptions" required maxlength="120" placeholder="Выберите или введите страну" value="${safe(f.destination||'')}"></label>
        <label>Дата выезда<input name="desiredDeparture" type="date" min="${todayIso()}" value="${safe(String(f.desiredDeparture||'').slice(0,10))}" required></label>
        <label>Дата возвращения<input name="desiredReturn" type="date" min="${todayIso()}" value="${safe(String(f.desiredReturn||'').slice(0,10))}" required></label>
        <label>Количество путешественников<input name="travelers" type="number" min="1" max="40" value="${safe(f.travelers||1)}" required></label>
        <label>Бюджет (€)<input name="budget" type="number" min="1" max="100000000" value="${safe(f.budget||1500)}" required></label>
        <label>Предпочитаемый транспорт<select name="transport"><option value="">Не выбрано / без изменений</option><option>Самолёт</option><option>Поезд</option><option>Автобус</option><option>Самостоятельно</option></select></label><label class="full">Пожелания<textarea name="notes" maxlength="1400" placeholder="Отель, питание, экскурсии...">${safe(f.notes||'')}</textarea></label>
        <button class="primary" type="submit">Отправить ответы</button></form>` : ''}
    </article>`).join('') : '<span class="empty">Менеджер ещё не отправил вам анкету.</span>';
    $('#touristForms').insertAdjacentHTML('beforeend',`<datalist id="destinationOptions">${countries.map(c=>`<option value="${safe(countryName(c.name))}"></option>`).join('')}</datalist>`);
    myBookingData = bookings; renderMyBookings();
    const pending = forms.filter(f=>f.offerDecision==='PENDING').length;
    const offers = forms.filter(f=>f.offerDecision);
    $('#pendingOffers').hidden=!offers.length;
    $('#pendingOffersCount').textContent=`(${pending} ожидают ответа)`;
    $('#myOfferList').innerHTML=offers.map(f=>`<article class="tourist-form-card"><small class="record-overline">ПРЕДЛОЖЕНИЕ №${safe(f.id)}</small>${f.managerMessage?`<p>${safe(f.managerMessage)}</p>`:''}${renderOffer(f)}</article>`).join('');
    $('#myPlan').innerHTML = plan.tours.length ? plan.tours.map(t => `<article class="personal-booking"><div class="personal-booking-top"><div class="manager-tour-photo booking-photo">${cover(t,0)}</div><div class="record-main"><small>${safe(countryName(t.country))}</small><strong>${tourListTitle(t.name,t)}</strong><small>${dateRu(t.startDate)} — ${dateRu(t.endDate)}</small><small>Свободных мест: ${safe(t.availableSeats)}</small></div><strong data-plan-price="${safe(t.id)}">${money(t.finalPrice)}</strong></div><div class="personal-booking-bottom"><label>Туристов<input type="number" min="1" max="${Math.min(40,Number(t.availableSeats)||1)}" value="1" data-travelers="${safe(t.id)}"></label><button type="button" class="primary" data-book-tour="${safe(t.id)}" ${Number(t.availableSeats)<1?'disabled':''}>Отправить заявку</button><button type="button" class="ghost" data-remove="${safe(t.id)}">Удалить</button></div></article>`).join('') + `<strong id="planTotal">Стоимость выбранных туров: ${money(plan.totalPrice)}</strong><a href="#tours" class="primary link-btn">Продолжить выбор</a>` : '<div class="empty-plan"><p>Ваш план отдыха пока пуст.</p><a class="primary link-btn" href="#tours">Выбрать тур</a></div>';
    $('#myTickets').innerHTML = personalTickets.length ? personalTickets.slice().sort((a,b)=>a.tourId-b.tourId||String(a.departureDate).localeCompare(String(b.departureDate))).map(t => `<article class="travel-ticket"><div class="ticket-top"><div><small class="record-overline">БИЛЕТ №${safe(t.id)}</small><strong>${tourListTitle(t.tourName,tours.find(x=>x.id===t.tourId))}</strong></div><span class="manager-status neutral">${safe(placeName(t.type))} · ${safe(ticketDirection(t))}</span></div><div class="ticket-route"><div><small>Отправление</small><strong>${safe(placeName(t.departurePlace))}</strong><span>${safe(ticketDate(t.departureDate))}</span></div><span>→</span><div><small>Прибытие</small><strong>${safe(placeName(t.arrivalPlace))}</strong><span>${safe(ticketDate(t.arrivalDate))}</span></div></div><div class="ticket-bottom"><span><small>Перевозчик</small><strong>${safe(placeName(t.transportCompany)||'Не указан')}</strong></span><span><small>Стоимость билета</small><strong>${money(t.price)}</strong></span>${ticketExtras(t)}</div></article>`).join('') : '<p class="empty">Билетов для подтверждённых туров пока нет.</p>';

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
    $('#sessionName').textContent = userName(user.fullName);
    $('#sessionName').title = `${userName(user.fullName)} · ${roles[role] || role}`;
    $('#roleTag').textContent = roles[role] || role;
    $('#locked').classList.add('hide');
    $('#managerUI').classList.toggle('hide', role !== 'MANAGER');
    $('#touristUI').classList.toggle('hide', role !== 'TOURIST');
    $('#loginPassword').value = '';
    updateWorkspaceNav();
    await loadWorkspace();
    notify(`Вход выполнен: ${userName(user.fullName)}`);
  } catch (error) {
    logout();
    notify(`Не удалось войти: ${error.message}`, true);
  }
}
function logout() {
  closeTourEditor();
  managerFormsData = []; managerBookingsData = [];
  clientData = []; renderClients();
  $('#managerForms').replaceChildren(); $('#managerBookings').replaceChildren();
  $('#directOfferForm').reset(); $('#directOfferEditor').open=false; $('#managerOfferList').replaceChildren(); $('#myOfferList').replaceChildren(); updateDirectOfferTotal();
  $('#newBooking').reset(); $('#manualBooking').open=false; $('#newForm').reset();
  auth = null; role = null; resetCountryEditor(); $('#newCountry').reset();
  countryStatsData = []; ticketData = []; myBookingData = [];
  $('#newTicket').reset(); editingTicketId=null; toggleTicketEditor(false);
  $('#statsPeriod').reset(); $('#personalPlan').reset(); ['#touristForms','#myPlan','#myTickets'].forEach(id=>$(id).replaceChildren()); $('#statsMetric').value = 'count'; $('#ticketSearch').value = ''; $('#ticketTypeFilter').value = ''; $('#myBookingStatus').value = '';
  renderCountryStats(); renderTickets(); renderMyBookings();
  $('#sessionName').textContent = 'Не авторизован';
  $('#sessionName').removeAttribute('title');
  $('#roleTag').textContent = 'Требуется вход';
  $('#locked').classList.remove('hide');
  $('#managerUI').classList.add('hide');
  $('#touristUI').classList.add('hide');
  $('#loginPassword').value = '';
  updateWorkspaceNav();
  if ($('#clientDialog').open) $('#clientDialog').close(); $('#clientBody').replaceChildren();
  if ($('#formDetailsDialog').open) $('#formDetailsDialog').close();
  if ($('#tourDetailsDialog').open) $('#tourDetailsDialog').close();
  if ($('#bookingDetailsDialog').open) $('#bookingDetailsDialog').close();
  $('#bookingDetailsBody').replaceChildren();
  $('#pendingOffers').hidden=true;
}
async function wrap(fn) { try { await fn(); } catch (error) { notify(error.message, true); } }
function formData(form) { return Object.fromEntries(new FormData(form).entries()); }

function showAuthMode(register) {
  if (role) return;
  $('#loginGuest').classList.toggle('hide', register);
  $('#registerGuest').classList.toggle('hide', !register);
  $('#registerError').hidden = true;
  if (!register) $('#registerForm').reset();
  else $('#loginPassword').value = '';
  if (location.hash !== '#workspace') { history.pushState(null,'','#workspace'); routePage(); }
  (register ? $('#registerForm').elements.fullName : $('#loginEmail')).focus();
}
$('#showRegister').addEventListener('click', () => showAuthMode(true));
$('#showLogin').addEventListener('click', () => showAuthMode(false));
$('#registerForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget, button = form.querySelector('[type=submit]');
  if (role || button.disabled) return;
  const data = formData(form), errorBox = $('#registerError');
  errorBox.hidden = true;
  if (data.password !== data.confirmPassword) {
    errorBox.textContent = 'Пароли не совпадают.'; errorBox.hidden = false; return;
  }
  button.disabled = true;
  try {
    const user = await request('/api/auth/register', {method:'POST', body:data, protectedRequest:false});
    form.reset();
    $('#loginEmail').value = user.login;
    showAuthMode(false);
    $('#loginPassword').focus();
    notify('Аккаунт создан. Введите пароль, чтобы войти.');
  } catch (error) {
    errorBox.textContent = error.message; errorBox.hidden = false;
  } finally { button.disabled = false; }
});
$('#loginForm').addEventListener('submit', login);
$('#logoutBtn').addEventListener('click', () => { logout(); notify('Вы вышли из системы.'); });
$('#newForm').addEventListener('submit', event => { event.preventDefault(); const form=event.currentTarget,btn=form.querySelector('[type=submit]');if(btn.disabled)return;btn.disabled=true;wrap(async () => {try{
  await request('/api/travel-forms', {method:'POST', body:formData(form)});
  form.elements.managerMessage.value='';notify('Анкета отправлена туристу.'); await loadWorkspace();
}finally{btn.disabled=false;}}); });
$('#newBooking').addEventListener('submit', event => { event.preventDefault(); wrap(async () => {
  const form=event.target, btn=form.querySelector("[type=submit]");
  if(role!=="MANAGER"||btn.disabled)return;
  if(!form.elements.clientRequested.checked)throw new Error("Подтвердите просьбу клиента.");
  const raw = formData(form);
  const client=clientData.find(c=>c.email===raw.touristEmail);if(!client)throw new Error('Выберите туриста.');
  btn.disabled=true;
  try { await request('/api/applications', {method:'POST', body:{touristEmail:client.email,touristName:client.fullName,tourId:Number(raw.tourId),travelers:Number(raw.travelers),clientRequested:true}});
  form.reset(); $('#manualBooking').open=false; notify('Заявка создана по просьбе клиента.'); await loadCatalog(); await loadWorkspace(); } finally {btn.disabled=false;}
}); });
// Используем существующие защищённые API; идентификаторы берём из базы.
let editingCountryId = null;
function resetCountryEditor(){editingCountryId=null;$('#newCountry').querySelector('[type=submit]').textContent='Добавить страну';$('#cancelCountry').hidden=true;}
const canonicalCountry = name => countryName(name).trim().toLocaleLowerCase('ru');
$('#newCountry').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector('button');
  if (button.disabled || role !== 'MANAGER') return;
  button.disabled = true;
  wrap(async () => {
    try {
      const raw = formData(form);
      const name = raw.name.trim();
      if (!name) throw new Error('Введите название страны.');
      const list = await request('/api/countries', {protectedRequest:false});
      if (list.some(c => c.id !== editingCountryId && canonicalCountry(c.name) === canonicalCountry(name))) throw new Error('Такая страна уже существует.');
      const created = await request(editingCountryId ? `/api/countries/${editingCountryId}` : '/api/countries', {method:editingCountryId ? 'PUT' : 'POST', body:{name,description:raw.description.trim()}});
      await loadCatalog();
      $('#countrySelect').value = String(created.id);
      form.reset(); resetCountryEditor(); notify('Страна сохранена.');
    } finally { button.disabled = false; }
  });
});
// Создание и редактирование туров через существующий API.
let editingTourId = null;
function closeTourEditor() {
  editingTourId = null; $('#newTour').reset(); $('#tourEditor').hidden = true;
}
function openTourEditor(tour = null) {
  if (role !== 'MANAGER') return;
  const form = $('#newTour'); form.reset(); editingTourId = tour ? tour.id : null;
  $('#tourEditorTitle').textContent = tour ? 'Редактировать тур' : 'Добавить тур';
  $('#saveTour').textContent = tour ? 'Сохранить изменения' : 'Добавить в каталог';
  if (tour) {
    const values = {name:tour.name,countryId:tour.countryId,startDate:String(tour.startDate||'').slice(0,10),endDate:String(tour.endDate||'').slice(0,10),price:tour.price,availableSeats:tour.availableSeats,discountPercent:tour.discountPercent};
    Object.entries(values).forEach(([key,value]) => {form.elements.namedItem(key).value = value ?? '';});
    form.elements.namedItem('isHotTour').checked = !!tour.isHotTour;
  }
  $('#tourEditor').hidden = false;
  $('#tourEditor').scrollIntoView({block:'nearest',behavior:'smooth'});
  form.elements.namedItem('name').focus({preventScroll:true});
}
$('#openNewTour').addEventListener('click', () => openTourEditor());
$('#cancelTourEdit').addEventListener('click', closeTourEditor);
$('#newTour').addEventListener('submit', event => {
  event.preventDefault(); if(role !== 'MANAGER' || $('#saveTour').disabled) return;
  const raw = formData(event.target);
  const body = {...raw, name:raw.name.trim(), countryId:Number(raw.countryId),price:Number(raw.price),availableSeats:Number(raw.availableSeats),discountPercent:Number(raw.discountPercent||0),isHotTour:!!raw.isHotTour};
  const id = editingTourId;
  wrap(async () => {
    if (!body.name) throw new Error('Введите название тура.');
    if (!body.startDate || !body.endDate || body.endDate <= body.startDate) throw new Error('Дата окончания должна быть позже даты начала.');
    $('#saveTour').disabled = true;
    try {
      await request(id == null ? '/api/tours' : `/api/tours/${id}`, {method:id == null ? 'POST' : 'PUT',body});
      closeTourEditor(); notify(id == null ? 'Тур добавлен в каталог.' : 'Изменения сохранены.');
      await loadCatalog(); await loadWorkspace();
    } finally { $('#saveTour').disabled = false; }
  });
});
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
        travelers:Number(raw.travelers), budget:Number(raw.budget), notes:raw.transport?`Транспорт: ${raw.transport}. ${raw.notes||''}`:raw.notes}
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
    ${detailRow('Сообщение менеджера',form.managerMessage||'Не указано')}
    ${detailRow('Предложение',offerLabel(form.offerDecision))}
    ${detailRow('Страна назначения', countryName(form.destination) || 'Не указана')}
    ${detailRow('Дата выезда', dateRu(form.desiredDeparture))}
    ${detailRow('Дата возвращения', form.desiredReturn ? dateRu(form.desiredReturn) : 'Не указана (старая анкета)')}
    ${detailRow('Количество путешественников', form.travelers)}
    ${detailRow('Бюджет', form.budget != null ? money(form.budget) : 'Не указан')}
    ${detailRow('Пожелания туриста', form.notes || 'Не указаны')}
  </dl>`;
  $('#confirmReview').classList.toggle('hide', role !== 'MANAGER' || form.status !== 'SUBMITTED');
  const canAct=role==='MANAGER'&&['SUBMITTED','REVIEWED'].includes(form.status)&&!['PENDING','ACCEPTED'].includes(form.offerDecision);
  $('#formOfferActions').hidden=!canAct;$('#clarificationForm').reset();$('#offerForm').hidden=form.status!=='REVIEWED';
  $('#offerForm').elements.tourId.innerHTML='<option value="">Выберите тур</option>'+tours.filter(t=>Number(t.availableSeats)>=(form.travelers||1)&&String(t.startDate).slice(0,10)>=todayIso()).map(t=>`<option value="${safe(t.id)}">${safe(compactTourName(t.name,t))} · ${money(t.finalPrice*(form.travelers||1))}</option>`).join('');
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
    if (button.dataset.bookingDetails) {
      await showBookingDetails(Number(button.dataset.bookingDetails)); return;
    }
    if (button.hasAttribute('data-open-offers') && role==='TOURIST') {
      showWorkspaceSection('forms'); return;
    }
    if (button.dataset.tourDetails) {
      showTourDetails(Number(button.dataset.tourDetails));
      return;
    }
    if (button.dataset.clientProfile) {showClient(Number(button.dataset.clientProfile));return;}
    if (button.dataset.bookTour && role==='TOURIST') {
      const id=Number(button.dataset.bookTour),t=tours.find(x=>x.id===id),travelers=Number($(`[data-travelers="${id}"]`).value);
      if(!t||!Number.isInteger(travelers)||travelers<1||travelers>40||travelers>t.availableSeats)throw new Error('Проверьте количество туристов.');
      if(!confirm(`Отправить заявку на ${compactTourName(t.name,t)}? Стоимость тура: ${money(t.finalPrice*travelers)}. Дополнительные билеты уточняет менеджер.`))return;
      if(button.disabled)return;button.disabled=true;
      try{await request('/api/applications/me',{method:'POST',body:{tourId:id,travelers}});await loadCatalog();await loadWorkspace();showWorkspaceSection('bookings');notify('Заявка отправлена менеджеру.');}finally{button.disabled=false;}return;
    }
    if (button.dataset.offerDecision && role==='TOURIST') {
      const [id,decision,total]=button.dataset.offerDecision.split(':');if(!confirm(decision==='accept'?'Принять предложение и отправить заявку?':'Отклонить предложение?'))return;
      if(button.disabled)return;button.disabled=true;try{await request(`/api/travel-forms/${id}/decision`,{method:'POST',body:{accept:decision==='accept',expectedTotal:decision==='accept'?Number(total):null}});await loadCatalog();await loadWorkspace();showWorkspaceSection('bookings');notify('Ответ на предложение сохранён.');}finally{button.disabled=false;}return;
    }
    if (button.dataset.deleteTicket && role==='MANAGER') {if(!confirm('Удалить билет?'))return;await request(`/api/tickets/${button.dataset.deleteTicket}`,{method:'DELETE'});await loadWorkspace();notify('Билет удалён.');return;}
    if (button.dataset.clientForm) {
      if (role !== 'MANAGER') return;
      const client = clientData.find(x => String(x.id) === button.dataset.clientForm);
      if (!client) return;
      showWorkspaceSection('forms');
      $('#newForm').elements.touristEmail.value = client.email;
      $('#newForm').elements.title.focus();
      return;
    }
    if (button.dataset.plan) {
      if ($('#tourDetailsDialog').open) $('#tourDetailsDialog').close();
      if (!role) { showAuthMode(false); notify('Войдите или зарегистрируйтесь, затем выберите тур.'); return; }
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
    if (button.dataset.cancelBooking && role==='TOURIST') {
      if(!confirm('Отменить заявку? Места будут освобождены.'))return;
      if(button.disabled)return;button.disabled=true;
      try{await request(`/api/applications/${button.dataset.cancelBooking}/cancel`,{method:'POST'});await loadCatalog();await loadWorkspace();if($('#bookingDetailsDialog').open)await showBookingDetails(Number(button.dataset.cancelBooking));notify('Заявка отменена.');}finally{button.disabled=false;}return;
    }
    if (button.dataset.status && role==='MANAGER') {
      const [id, status] = button.dataset.status.split(':');
      if (['CANCELLED','REJECTED'].includes(status) && !confirm('Изменить статус заявки? Зарезервированные места будут освобождены.')) return;
      if (button.disabled) return;
      button.disabled=true;
      try {
        await request(`/api/applications/${id}/status`, {method:'PATCH', body:{status}});
        notify(`Статус заявки: ${tag(status)}`); await loadCatalog(); await loadWorkspace();
        if ($('#bookingDetailsDialog').open) await showBookingDetails(Number(id));
      } finally { button.disabled=false; }
    }
  });
});
// Панель менеджера: все показатели вычисляются из данных API.
let managerFormsData = [], managerBookingsData = [], clientData = [];
function renderClients() {
  kpis('#clientKpis', [['Зарегистрировано туристов',clientData.length]]);
  $('#clientEmails').innerHTML = clientData.map(c=>`<option value="${safe(c.email)}">${safe(c.fullName)}</option>`).join('');
  ['#formClientSelect','#bookingClientSelect','#offerClientSelect'].forEach(id=>{const el=$(id),prev=el.value;el.innerHTML='<option value="">Выберите туриста</option>'+clientData.map(c=>`<option value="${safe(c.email)}">${safe(userName(c.fullName))} · ${safe(c.email)}</option>`).join('');if(clientData.some(c=>c.email===prev))el.value=prev;});
  const q = normalized($('#clientSearch').value);
  const visible = clientData.filter(c=>matchesSearch(q,c.fullName,c.email,c.phone));
  $('#clientList').innerHTML = visible.length ? visible.map(c=>`<article class="manager-record"><div class="record-main"><small class="record-overline">ТУРИСТ №${safe(c.id)}</small><strong>${safe(userName(c.fullName))}</strong><small>${safe(c.email)}</small><small>${safe(c.phone||'Телефон не указан')}</small></div><div class="record-actions"><small>Анкет: ${managerFormsData.filter(f=>f.touristEmail===c.email).length} · Заявок: ${managerBookingsData.filter(b=>b.touristEmail===c.email).length}</small><button type="button" class="ghost" data-client-profile="${safe(c.id)}">Открыть профиль</button><button type="button" class="ghost" data-client-form="${safe(c.id)}">Создать анкету</button></div></article>`).join('') : '<p class="empty">Туристы не найдены.</p>';
}
$('#clientSearch').addEventListener('input',renderClients);
function showTourDetails(id) {
  const t = tours.find(x=>Number(x.id)===id);
  if (!t) return;
  $('#tourDetailsHeading').textContent = splitTourDisplay(t.name).title;
  $('#tourDetailsBody').innerHTML = `<div class="tour-detail-photo">${cover(t,0)}</div><dl class="form-details-grid">${detailRow('Страна',countryName(t.country))}${detailRow('Дата начала',dateRu(t.startDate))}${detailRow('Дата окончания',dateRu(t.endDate))}${detailRow('Продолжительность',stayLabel(t))}${detailRow('Свободных мест',t.availableSeats)}${detailRow('Стоимость тура',money(t.finalPrice))}${detailRow('Скидка',t.isHotTour?String(t.discountPercent)+'%':'Нет')}</dl><p class="hint">Информация о составе услуг и билетах уточняется у менеджера.</p><button class="primary" type="button" data-plan="${safe(t.id)}" ${Number(t.availableSeats)<=0?'disabled':''}>${Number(t.availableSeats)<=0?'Нет свободных мест':'＋ В план отдыха'}</button>`;
  $('#tourDetailsDialog').showModal();
}
$('#closeTourDetails').addEventListener('click',()=>$('#tourDetailsDialog').close());
const normalized = value => String(value ?? '').toLocaleLowerCase('ru').trim();
function matchesSearch(query, ...values) { return !query || values.map(normalized).join(' ').includes(query); }
function kpis(target, values) { $(target).innerHTML = values.map(([label,value]) => `<div class="manager-kpi"><small>${safe(label)}</small><strong>${safe(value)}</strong></div>`).join(''); }
function statusPill(status) {
  const type = ['REVIEWED','CONFIRMED'].includes(status) ? 'positive' : ['REJECTED','CANCELLED'].includes(status) ? 'negative' : ['SUBMITTED','UNDER_REVIEW'].includes(status) ? 'waiting' : 'neutral';
  return `<span class="manager-status ${type}">${safe(tag(status))}</span>`;
}
function renderManagerTours() {
  kpis('#tourKpis', [['Туров в каталоге',tours.length],['Стран в каталоге',new Set(tours.map(t=>t.countryId)).size],['Горящие туры',tours.filter(t=>t.isHotTour).length]]);
  const q = normalized($('#managerTourSearch').value);
  const visible = tours.filter(t=>matchesSearch(q,t.name,tourName(t.name),t.country,countryName(t.country)));
  $('#managerTourList').innerHTML = visible.length ? visible.map((t,i)=>`<article class="manager-tour-row"><div class="manager-tour-photo">${cover(t,i)}</div><div class="record-main"><small class="record-overline">${safe(countryName(t.country))}</small><strong>${tourListTitle(t.name,t)}</strong><small>${dateRu(t.startDate)} – ${dateRu(t.endDate)}</small></div><div class="record-price"><strong>${money(t.finalPrice)}</strong><small>Мест: ${safe(t.availableSeats)}</small></div><div class="record-actions"><button class="ghost" type="button" data-edit-tour="${safe(t.id)}">Изменить</button><button class="danger-btn" type="button" data-delete-tour="${safe(t.id)}">Удалить</button></div></article>`).join('') : '<p class="empty">Туры не найдены.</p>';
}
function renderManagerForms() {
  const list=managerFormsData.filter(f=>!isDirectOffer(f)), q=normalized($('#managerFormSearch').value), status=$('#managerFormStatus').value;
  kpis('#formKpis',[['Всего анкет',list.length],['Ожидают ответа',list.filter(f=>f.status==='SENT').length],['На проверку',list.filter(f=>f.status==='SUBMITTED').length],['Проверено',list.filter(f=>f.status==='REVIEWED').length]]);
  const visible=list.filter(f=>(!status||f.status===status)&&matchesSearch(q,f.id,f.title,titleName(f.title),f.touristEmail,f.destination,countryName(f.destination)));
  $('#managerForms').innerHTML=visible.length ? visible.map(f=>`<article class="manager-record"><div class="record-main"><small class="record-overline">Анкета №${safe(f.id)}</small><strong>${safe(titleName(f.title))}</strong><small>${safe(f.touristEmail)}${f.destination?' · '+safe(countryName(f.destination)):''}</small>${f.offerDecision?`<small>${safe(offerLabel(f.offerDecision))}</small>`:''}</div><div>${statusPill(f.status)}</div><div class="record-actions">${['SUBMITTED','REVIEWED'].includes(f.status)?`<button type="button" class="ghost" data-view-form="${safe(f.id)}">${f.status==='SUBMITTED'?'Открыть и проверить':'Посмотреть ответы'}</button>`:'<small class="empty">Ожидается ответ</small>'}</div></article>`).join('') : '<p class="empty">Анкеты не найдены.</p>';
}
function bookingOrigin(b){return ({TOURIST:'Создана туристом',MANAGER_REQUEST:'Оформлена по просьбе клиента',ACCEPTED_OFFER:'Турист принял предложение'})[b.origin]||'Источник не указан (старая заявка)';}
function bookingDates(b){return b.startDate&&b.endDate?`${dateRu(b.startDate)} — ${dateRu(b.endDate)}`:'Даты не указаны';}
function renderManagerBookings() {
  const list=managerBookingsData, q=normalized($('#managerBookingSearch').value), status=$('#managerBookingStatus').value;
  kpis('#bookingKpis',[['Всего заявок',list.length],['В обработке',list.filter(b=>['CREATED','UNDER_REVIEW'].includes(b.status)).length],['Подтверждено',list.filter(b=>b.status==='CONFIRMED').length],['Сумма подтверждённых',money(list.filter(b=>b.status==='CONFIRMED').reduce((sum,b)=>sum+Number(b.totalPrice),0))]]);
  const visible=list.filter(b=>(!status||b.status===status)&&matchesSearch(q,b.id,b.tourName,tourName(b.tourName),b.touristEmail,b.touristName));
  $('#managerBookings').innerHTML=visible.length?visible.map(b=>`<article class="manager-record booking-record"><div class="record-main"><small class="record-overline">Заявка №${safe(b.id)}</small><strong>${tourListTitle(b.tourName,b)}</strong><small>${safe(userName(b.touristName||''))} · ${safe(b.touristEmail)} · Туристов: ${safe(b.travelers||1)}</small><small>${safe(bookingOrigin(b))} · ${safe(bookingDates(b))}</small></div><div class="record-price"><strong>${money(b.totalPrice)}</strong>${statusPill(b.status)}</div><div class="record-actions"><button type="button" class="ghost" data-booking-details="${safe(b.id)}">Подробнее</button>${managerBookingActions(b)}</div></article>`).join(''):'<p class="empty">Заявки не найдены.</p>';
}
$('#managerTourSearch').addEventListener('input',renderManagerTours);
$('#managerFormSearch').addEventListener('input',renderManagerForms);
$('#managerFormStatus').addEventListener('change',renderManagerForms);
$('#managerBookingSearch').addEventListener('input',renderManagerBookings);
$('#managerBookingStatus').addEventListener('change',renderManagerBookings);
document.addEventListener('click', event=>{
  const button=event.target.closest('button[data-edit-tour],button[data-delete-tour]');
  if(!button || role!=='MANAGER' || button.disabled) return;
  const tour=tours.find(t=>String(t.id)===(button.dataset.editTour||button.dataset.deleteTour));
  if(!tour) return;
  if(button.dataset.editTour) {openTourEditor(tour);return;}
  if(!confirm(`Удалить тур «${compactTourName(tour.name,tour)}»?`)) return;
  button.disabled=true;
  wrap(async()=>{try {await request(`/api/tours/${tour.id}`,{method:'DELETE'}); if(editingTourId===tour.id) closeTourEditor(); notify('Тур удалён.'); await loadCatalog(); await loadWorkspace();} catch(error){if(error.message.includes('referenced by')) throw new Error('Нельзя удалить тур: он связан с заявками, билетами или планами отдыха.'); throw error;} finally{button.disabled=false;}});
});
// V7: reporting, tickets and personal booking cards. No new server routes.
let countryStatsData = [], ticketData = [], myBookingData = [], editingTicketId = null;
function renderCountryStats() {
  const byCountry = new Map();
  const addCountry = name => { const key = canonicalCountry(name); if (!byCountry.has(key)) byCountry.set(key,{name:countryName(name),count:0,amount:0}); return byCountry.get(key); };
  countries.forEach(c => addCountry(c.name));
  countryStatsData.forEach(s => {const row=addCountry(s.country); row.count+=Number(s.confirmedApplications)||0; row.amount+=Number(s.totalAmount)||0;});
  const rows=[...byCountry.values()].sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name,'ru'));
  kpis('#statsKpis',[['Подтверждено заявок',rows.reduce((n,r)=>n+r.count,0)],['Сумма заявок',money(rows.reduce((n,r)=>n+r.amount,0))],['Стран с заявками',rows.filter(r=>r.count>0).length]]);
  const metric=$('#statsMetric').value==='amount'?'amount':'count';
  const max=Math.max(1,...rows.map(r=>r[metric]));
  rows.sort((a,b)=>b[metric]-a[metric] || a.name.localeCompare(b.name,'ru'));
  $('#stats').innerHTML=rows.length?rows.map(r=>`<div class="stats-row"><div class="stats-row-label"><strong>${safe(r.name)}</strong><small>${r.count} · ${money(r.amount)}</small></div><div class="stats-track" aria-hidden="true"><div class="stats-fill" style="width:${100*r[metric]/max}%"></div></div><strong class="stats-value">${metric==='amount'?money(r.amount):r.count}</strong></div>`).join(''):'<p class="empty">Нет данных по странам.</p>';
}
function ticketDate(value) {if(!value)return 'Не указано'; const d=new Date(value);return Number.isNaN(d.getTime())?'Не указано':dateRu(value)+(String(value).includes('T')?' · '+String(value).slice(11,16):'');}
function ticketType(t) { return String(t.type||'').trim().toUpperCase(); }
function renderTickets() {
  kpis('#ticketKpis',[['Всего билетов',ticketData.length],['Туров с билетами',new Set(ticketData.map(t=>t.tourId)).size],['Общая стоимость',money(ticketData.reduce((n,t)=>n+(Number(t.price)||0),0))]]);
  const q=normalized($('#ticketSearch').value), type=$('#ticketTypeFilter').value;
  const visible=ticketData.filter(t=>(!type||ticketType(t)===type)&&matchesSearch(q,t.tourName,tourName(t.tourName),t.transportCompany,placeName(t.transportCompany),t.departurePlace,placeName(t.departurePlace),t.arrivalPlace,placeName(t.arrivalPlace),placeName(t.type)));
  $('#ticketList').innerHTML=visible.length?visible.map(t=>`<article class="travel-ticket"><div class="ticket-top"><div><small class="record-overline">БИЛЕТ №${safe(t.id)}</small><h4>${tourListTitle(t.tourName,tours.find(x=>x.id===t.tourId))}</h4></div><span class="manager-status neutral">${safe(placeName(t.type))}</span></div><div class="ticket-route"><div><small>Отправление</small><strong>${safe(placeName(t.departurePlace)||'Не указано')}</strong><span>${safe(ticketDate(t.departureDate))}</span></div><span class="route-arrow" aria-hidden="true">→</span><div><small>Прибытие</small><strong>${safe(placeName(t.arrivalPlace)||'Не указано')}</strong><span>${safe(ticketDate(t.arrivalDate))}</span></div></div><div class="ticket-bottom"><span><small>Перевозчик</small><strong>${safe(placeName(t.transportCompany)||'Не указан')}</strong></span><span><small>Стоимость билета</small><strong>${money(t.price)}</strong></span>${ticketExtras(t)}<div class="record-actions"><button type="button" class="ghost" data-edit-ticket="${safe(t.id)}">Изменить</button><button type="button" class="danger-btn" data-delete-ticket="${safe(t.id)}">Удалить</button></div></div></article>`).join(''):'<p class="empty">Билеты не найдены.</p>';
}
function toggleTicketEditor(open){$('#ticketEditor').hidden=!open;$('#openNewTicket').setAttribute('aria-expanded',String(open)); if(open) $('#ticketTourSelect').focus();}
$('#openNewTicket').addEventListener('click',()=>toggleTicketEditor($('#ticketEditor').hidden));
$('#cancelTicket').addEventListener('click',()=>{$('#newTicket').reset();editingTicketId=null;toggleTicketEditor(false);});
$('#newTicket').addEventListener('submit',e=>{e.preventDefault();if(role!=='MANAGER')return;const form=e.currentTarget, btn=form.querySelector('button[type="submit"]');if(btn.disabled)return; const raw=formData(form); wrap(async()=>{if(raw.arrivalDate<raw.departureDate)throw new Error('Дата прибытия не может быть раньше отправления.');btn.disabled=true;try{await request(editingTicketId ? `/api/tickets/${editingTicketId}` : '/api/tickets',{method:editingTicketId ? 'PUT' : 'POST',body:{...raw,tourId:Number(raw.tourId),price:Number(raw.price),includedInTour:raw.includedInTour===''?null:raw.includedInTour==='true'}});form.reset();editingTicketId=null;toggleTicketEditor(false);notify('Билет сохранён.');await loadWorkspace();}finally{btn.disabled=false;}});});
function renderMyBookings(){
  const list=myBookingData, confirmed=list.filter(b=>b.status==='CONFIRMED');
  kpis('#myBookingKpis',[['Всего заявок',list.length],['В обработке',list.filter(b=>['CREATED','UNDER_REVIEW'].includes(b.status)).length],['Подтверждено',confirmed.length]]);
  const status=$('#myBookingStatus').value;
  const hints={CREATED:'Заявка создана. Ожидайте рассмотрения менеджером.',UNDER_REVIEW:'Менеджер рассматривает вашу заявку.',CONFIRMED:'Менеджер подтвердил вашу заявку.',REJECTED:'Менеджер отклонил заявку.',CANCELLED:'Заявка отменена.'};
  const visible=list.filter(b=>!status||b.status===status);
  $('#myBookings').innerHTML=visible.length?visible.map(b=>{const t=tours.find(t=>t.id===b.tourId);return `<article class="personal-booking"><div class="personal-booking-top">${t?`<div class="manager-tour-photo booking-photo">${cover(t,0)}</div>`:''}<div class="record-main"><small class="record-overline">ЗАЯВКА №${safe(b.id)}</small><strong>${tourListTitle(b.tourName,b)}</strong><small>${t?safe(countryName(t.country))+' · ':''}Создана: ${dateRu(b.createdAt)} · Туристов: ${safe(b.travelers||1)}</small><small>${safe(bookingOrigin(b))} · ${safe(bookingDates(b))}</small></div>${statusPill(b.status)}</div><div class="personal-booking-bottom"><p>${safe(hints[b.status]||tag(b.status))}</p><div><small>Стоимость заявки</small><strong>${money(b.totalPrice)}</strong><button type="button" class="ghost" data-booking-details="${safe(b.id)}">Подробнее о заявке</button>${['CREATED','UNDER_REVIEW'].includes(b.status)?`<button type="button" class="danger-btn" data-cancel-booking="${safe(b.id)}">Отменить заявку</button>`:''}</div></div></article>`;}).join(''):`<div class="empty-plan"><p>${list.length?'Нет заявок с таким статусом.':'У вас пока нет заявок.'}</p>${list.length?'':'<a class="primary link-btn" href="#tours">Посмотреть туры</a>'}</div>`;
}
$('#statsMetric').addEventListener('change',renderCountryStats);
$('#ticketSearch').addEventListener('input',renderTickets);
$('#ticketTypeFilter').addEventListener('change',renderTickets);
$('#myBookingStatus').addEventListener('change',renderMyBookings);
loadCatalog().catch(error => notify(`Не удалось загрузить каталог: ${error.message}`, true));

// Navigation entre les trois vues : l'état de connexion reste uniquement en mémoire.
const pageTitles = {home:'Главная', tours:'Направления', about:'О нас', workspace:'Мой профиль'};
function routePage(resetScroll = true) {
  const requested = location.hash.slice(1);
  const page = Object.hasOwn(pageTitles, requested) ? requested : 'home';
  document.querySelectorAll('.page-view').forEach(view => { view.hidden = view.id !== page; });
  document.querySelectorAll('.main-nav a').forEach(link => {
    if (link.hash === '#' + page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  document.title = `${pageTitles[page]} | DAYANA`;
  if (resetScroll) window.scrollTo({top:0, behavior:'instant'});
}
window.addEventListener('hashchange', () => routePage());
// Évite le défilement natif vers les sections lors de la navigation au clic.
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || !Object.hasOwn(pageTitles, link.hash.slice(1)) || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  routePage();
});
window.addEventListener('popstate', () => routePage());
$('#openCredits').addEventListener('click', () => $('#creditsDialog').showModal());
$('#closeCredits').addEventListener('click', () => $('#creditsDialog').close());
routePage();

$('#personalPlan').addEventListener('submit', event => {event.preventDefault(); const f=event.currentTarget, btn=f.querySelector('button'); if(role!=='TOURIST'||btn.disabled)return; const x=formData(f); wrap(async()=>{if(x.desiredReturn<=x.desiredDeparture)throw new Error('Дата возвращения должна быть позже даты выезда.');btn.disabled=true;try{await request('/api/travel-forms/personal',{method:'POST',body:{destination:x.destination,desiredDeparture:x.desiredDeparture,desiredReturn:x.desiredReturn,travelers:Number(x.travelers),budget:Number(x.budget),notes:`Транспорт: ${x.transport}. ${x.notes||''}`}});f.reset();await loadWorkspace();showWorkspaceSection('forms');notify('Индивидуальный план отправлен менеджеру.');}finally{btn.disabled=false;}});});
$('#statsPeriod').addEventListener('submit', event=>{event.preventDefault();const x=formData(event.currentTarget);wrap(async()=>{countryStatsData=await request('/api/statistics/countries?'+new URLSearchParams(Object.entries(x).filter(([k,v])=>v)));renderCountryStats();});});

$('#cancelCountry').addEventListener('click',()=>{$('#newCountry').reset();resetCountryEditor();});
$('#countryList').addEventListener('click',e=>{const b=e.target.closest('[data-edit-country]');if(!b||role!=='MANAGER')return;const c=countries.find(c=>String(c.id)===b.dataset.editCountry);if(!c)return;editingCountryId=c.id;const f=$('#newCountry');f.elements.name.value=c.name;f.elements.description.value=c.description;f.querySelector('[type=submit]').textContent='Сохранить изменения';$('#cancelCountry').hidden=false;f.elements.name.focus();});
$('#ticketList').addEventListener('click',e=>{const b=e.target.closest('[data-edit-ticket]');if(!b||role!=='MANAGER')return;const t=ticketData.find(t=>String(t.id)===b.dataset.editTicket);if(!t)return;editingTicketId=t.id;const f=$('#newTicket');for(const k of ['tourId','type','transportCompany','departurePlace','arrivalPlace','price','direction','serviceNumber','travelClass','includedInTour'])f.elements[k].value=t[k]??'';for(const k of ['departureDate','arrivalDate'])f.elements[k].value=String(t[k]).slice(0,16);toggleTicketEditor(true);});

function todayIso(){return new Date().toISOString().slice(0,10);}
function offerLabel(v){return ({PENDING:'Предложение отправлено',ACCEPTED:'Предложение принято',DECLINED:'Предложение отклонено'})[v]||'Нет предложения';}
function isDirectOffer(f){return f.title==='Предложение тура от DAYANA' && !!f.offerDecision && !f.desiredDeparture;}
function renderOffer(f){
  if(!f.offerDecision)return '';
  const t=tours.find(t=>Number(t.id)===Number(f.proposedTourId)), total=t?Number(t.finalPrice)*(f.travelers||1):0;
  const pending=f.offerDecision==='PENDING', available=t&&Number(t.availableSeats)>=(f.travelers||1)&&String(t.startDate).slice(0,10)>=todayIso();
  return `<div class="offer-panel"><b>${safe(offerLabel(f.offerDecision))}</b>${t?`<strong>${safe(compactTourName(t.name,t))}</strong><small>${dateRu(t.startDate)} — ${dateRu(t.endDate)} · ${safe(stayLabel(t))} · ${safe(f.travelers||1)} турист(ов)</small><button type="button" class="ghost" data-tour-details="${safe(t.id)}">Подробнее о туре</button>`:'<small>Тур недоступен в каталоге.</small>'}${pending?`${t?`<span>Текущая стоимость тура: ${money(total)}. Дополнительные услуги уточняются.</span>`:''}${!available?'<small>Тур сейчас недоступен для бронирования.</small>':''}<div class="record-actions"><button type="button" class="primary" data-offer-decision="${safe(f.id)}:accept:${total}" ${available?'':'disabled'}>Принять предложение</button><button type="button" class="danger-btn" data-offer-decision="${safe(f.id)}:decline:0">Отказаться от предложения</button></div><small>После принятия будет создана заявка на рассмотрение менеджером.</small>`:''}</div>`;
}
function updateDirectOfferTotal(){
  const form=$('#directOfferForm'), t=tours.find(t=>Number(t.id)===Number(form.elements.tourId.value)), n=Number(form.elements.travelers.value);
  $('#directOfferTotal').textContent=t&&Number.isInteger(n)&&n>=1&&n<=40?`Стоимость тура: ${money(t.finalPrice*n)} · Свободных мест: ${t.availableSeats}`:'Выберите тур и количество туристов.';
}
function renderManagerOffers(){
  const offers=managerFormsData.filter(f=>f.offerDecision);
  $('#managerOfferList').innerHTML=offers.length?offers.map(f=>{const t=tours.find(t=>Number(t.id)===Number(f.proposedTourId));return `<article class="manager-record"><div class="record-main"><small class="record-overline">ПРЕДЛОЖЕНИЕ №${safe(f.id)}</small><strong>${safe(t?compactTourName(t.name,t):'Тур недоступен')}</strong><small>${safe(f.touristEmail)} · Туристов: ${safe(f.travelers||1)}</small>${f.managerMessage?`<small>${safe(f.managerMessage)}</small>`:''}</div><div class="record-actions"><span class="manager-status neutral">${safe(offerLabel(f.offerDecision))}</span>${t?`<button type="button" class="ghost" data-tour-details="${safe(t.id)}">Подробнее о туре</button>`:''}</div></article>`;}).join(''):'<p class="empty">Предложений пока нет.</p>';
}
$('#directOfferForm').addEventListener('input',updateDirectOfferTotal);
$('#directOfferForm').addEventListener('submit',e=>{e.preventDefault();wrap(async()=>{
  const form=e.target, btn=form.querySelector('[type=submit]');if(role!=='MANAGER'||btn.disabled)return;
  const raw=formData(form), t=tours.find(t=>Number(t.id)===Number(raw.tourId)), n=Number(raw.travelers);
  if(!clientData.some(c=>c.email===raw.touristEmail)||!t||!Number.isInteger(n)||n<1||n>40||n>Number(t.availableSeats))throw new Error('Проверьте туриста, тур и количество мест.');
  btn.disabled=true;try{await request('/api/travel-forms/direct-offer',{method:'POST',body:{touristEmail:raw.touristEmail,tourId:t.id,travelers:n,message:raw.message}});form.reset();$('#directOfferEditor').open=false;updateDirectOfferTotal();await loadWorkspace();notify('Предложение отправлено. Ожидается решение туриста.');}finally{btn.disabled=false;}
});});
function ticketDirection(t){return ({OUTBOUND:'Туда',RETURN:'Обратно'})[t.direction]||'Направление уточняется';}
function ticketExtras(t){return `<span class="ticket-extra"><small>Направление: ${safe(ticketDirection(t))}</small><small>Номер рейса / поезда</small><strong>${safe(t.serviceNumber||'Уточняется')}</strong><small>Класс: ${safe(t.travelClass||'Уточняется')}</small><small>${t.includedInTour===true?'Включён в стоимость тура':t.includedInTour===false?'Оплачивается отдельно':'Стоимость проезда уточняется'}</small></span>`;}
function showClient(id){if(role!=='MANAGER')return;const c=clientData.find(x=>x.id===id);if(!c)return;const fs=managerFormsData.filter(f=>f.touristEmail===c.email),bs=managerBookingsData.filter(b=>b.touristEmail===c.email);$('#clientHeading').textContent=userName(c.fullName);$('#clientBody').innerHTML=`<dl class="form-details-grid">${detailRow('Электронная почта',c.email)}${detailRow('Телефон',c.phone||'Не указан')}</dl><h4>Анкеты (${fs.length})</h4>${fs.map(f=>`<div class="item"><span>${safe(titleName(f.title))} · ${safe(tag(f.status))}</span></div>`).join('')||'<p class="empty">Нет анкет</p>'}<h4>Заявки (${bs.length})</h4>${bs.map(b=>`<div class="item"><span>${safe(compactTourName(b.tourName,b))} · ${safe(tag(b.status))} · ${money(b.totalPrice)}</span></div>`).join('')||'<p class="empty">Нет заявок</p>'}<div class="record-actions"><button type="button" class="ghost" data-client-history="${safe(id)}:forms">Анкеты</button><button type="button" class="ghost" data-client-history="${safe(id)}:bookings">Заявки</button></div>`;$('#clientDialog').showModal();}
$('#closeClient').onclick=()=>$('#clientDialog').close();
$('#clientBody').addEventListener('click',e=>{const b=e.target.closest('[data-client-history]');if(!b||role!=='MANAGER')return;const [id,section]=b.dataset.clientHistory.split(':'),c=clientData.find(x=>String(x.id)===id);if(!c)return;$('#clientDialog').close();showWorkspaceSection(section);if(section==='forms'){$('#managerFormSearch').value=c.email;$('#managerFormStatus').value='';renderManagerForms();}else{$('#managerBookingSearch').value=c.email;$('#managerBookingStatus').value='';renderManagerBookings();}});
$('#clarificationForm').addEventListener('submit',e=>{e.preventDefault();const id=selectedFormId;if(id==null||role!=='MANAGER')return;wrap(async()=>{await request(`/api/travel-forms/${id}/clarify`,{method:'POST',body:formData(e.target)});$('#formDetailsDialog').close();await loadWorkspace();notify('Уточнение отправлено.');});});
$('#offerForm').addEventListener('submit',e=>{e.preventDefault();const id=selectedFormId;if(id==null||role!=='MANAGER')return;wrap(async()=>{await request(`/api/travel-forms/${id}/offer`,{method:'POST',body:{tourId:Number(formData(e.target).tourId)}});$('#formDetailsDialog').close();await loadWorkspace();notify('Предложение отправлено.');});});

$('#myPlan').addEventListener('input',e=>{if(!e.target.matches('[data-travelers]'))return;let total=0,valid=true;$('#myPlan').querySelectorAll('[data-travelers]').forEach(x=>{const t=tours.find(t=>String(t.id)===x.dataset.travelers),n=Number(x.value);if(!t||!x.checkValidity()||!Number.isInteger(n)){valid=false;return;}const price=Number(t.finalPrice)*n;total+=price;$(`[data-plan-price="${x.dataset.travelers}"]`).textContent=money(price);});if($('#planTotal'))$('#planTotal').textContent=valid?'Стоимость выбранных туров: '+money(total):'Проверьте количество туристов';});

// V10.3: просмотр заявки доступен обеим ролям; изменение статуса — по правам API.
function managerBookingActions(b) {
  const id=safe(b.id), active=['CREATED','UNDER_REVIEW'].includes(b.status);
  return (b.status==='CREATED'?`<button type="button" class="ghost" data-status="${id}:UNDER_REVIEW">Взять на рассмотрение</button>`:'')+
    (b.status==='UNDER_REVIEW'?`<button type="button" class="primary" data-status="${id}:CONFIRMED">Подтвердить</button><button type="button" class="danger-btn" data-status="${id}:REJECTED">Отклонить</button>`:'')+
    (active?`<button type="button" class="danger-btn" data-status="${id}:CANCELLED">Отменить заявку</button>`:'');
}
async function showBookingDetails(id) {
  if(!auth || !['TOURIST','MANAGER'].includes(role) || !Number.isInteger(id) || id<1) return;
  const session=auth, currentRole=role;
  const b=await request(`/api/applications/${id}`);
  if(auth!==session || role!==currentRole)return;
  const t=tours.find(x=>Number(x.id)===Number(b.tourId));
  const count=Number(b.travelers)||1;
  let tickets=[], ticketError=false;
  if(b.status==='CONFIRMED') {
    try {tickets=(await request('/api/tickets')).filter(x=>Number(x.tourId)===Number(b.tourId));}
    catch {ticketError=true;}
  }
  if(auth!==session || role!==currentRole)return;
  const active=['CREATED','UNDER_REVIEW'].includes(b.status);
  $('#bookingDetailsHeading').textContent=`Заявка №${b.id} · ${splitTourDisplay(b.tourName).title}`;
  const ticketSection=b.status!=='CONFIRMED'?'<p class="hint">Информация о билетах доступна после подтверждения заявки.</p>':ticketError?'<p class="hint">Не удалось загрузить билеты. Повторите попытку позже.</p>':tickets.length?tickets.map(x=>`<div class="booking-ticket-summary"><b>${safe(ticketDirection(x))} · ${safe(placeName(x.type))}</b><span>${safe(placeName(x.departurePlace))} → ${safe(placeName(x.arrivalPlace))}</span><small>${safe(ticketDate(x.departureDate))} — ${safe(ticketDate(x.arrivalDate))}</small><small>${safe(placeName(x.transportCompany))} · ${safe(x.serviceNumber||'Номер уточняется')}</small><strong>${money(x.price)}</strong><small>${x.includedInTour===true?'Включён в стоимость тура':x.includedInTour===false?'Оплачивается отдельно':'Включение в стоимость уточняется'}</small></div>`).join(''):'<p class="hint">Билеты пока не оформлены менеджером.</p>';
  $('#bookingDetailsBody').innerHTML=`${t?`<div class="tour-detail-photo">${cover(t,0)}</div>`:''}<div class="booking-detail-state">${statusPill(b.status)}<span>${safe(bookingOrigin(b))}</span></div><dl class="form-details-grid">
    ${detailRow('Турист',userName(b.touristName||''))}${detailRow('Страна',t?countryName(t.country):'Уточняется')}
    ${detailRow('Дата создания',dateRu(b.createdAt))}${detailRow('Количество туристов',count)}
    ${detailRow('Дата выезда',dateRu(b.startDate))}${detailRow('Дата возвращения',dateRu(b.endDate))}
    ${detailRow('Продолжительность',stayLabel(b))}${detailRow('Стоимость на человека',money(Number(b.totalPrice)/count))}
    ${detailRow('Стоимость заявки',money(b.totalPrice))}</dl>
    <h4>Услуги и транспорт</h4><p class="hint">Программа поездки, проживание и дополнительные услуги уточняются менеджером. Стоимость заявки не является подтверждением оплаты.</p>${ticketSection}
    <div class="record-actions booking-detail-actions">${currentRole==='MANAGER'?managerBookingActions(b):active?`<button type="button" class="danger-btn" data-cancel-booking="${safe(b.id)}">Отменить заявку</button>`:''}</div>`;
  if(!$('#bookingDetailsDialog').open)$('#bookingDetailsDialog').showModal();
}
$('#closeBookingDetails').addEventListener('click',()=>$('#bookingDetailsDialog').close());
$('#bookingDetailsDialog').addEventListener('close',()=>$('#bookingDetailsBody').replaceChildren());
