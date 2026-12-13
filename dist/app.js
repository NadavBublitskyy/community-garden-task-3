import { days, statuses, shiftTypes, required, returnedTools, inventory, months, initial, weekDate, shortDate, fullDate, capacity } from './data.js';
import { parseClosingDate, parseQuantity } from './formats.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const key = 'community-garden-demo-v1';
const icons = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  reports: '<path d="M6 3h9l4 4v14H6zM9 12h7m-7 4h7"/>',
  chart: '<path d="M4 4v16h17M8 16v-3m5 3V8m5 8V5"/>',
  list: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="m7 10 1.4 1.4L11 9m2 2h4m-9 5h9"/>',
  switch: '<path d="M7 8h13l-3-3M17 16H4l3 3"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',
  camera: '<path d="M4 7h4l2-3h4l2 3h4v13H4z"/><circle cx="12" cy="13" r="3"/>',
};
const routes = {
  schedule: ['לוח שיבוץ', 'calendar'],
  reports: ['דיווחי משמרות', 'reports'],
  data: ['נתוני הגינה', 'chart'],
  templates: ['צ׳קליסט משמרת', 'list'],
  round: ['סיבוב בגינה', 'chart'],
  shifts: ['המשמרות שלי', 'calendar'],
  checklist: ['צ׳קליסט', 'list'],
  reminder: ['תזכורת משמרת', 'calendar'],
  onboarding: ['היכרות עם הגינה', 'list'],
};
const roles = [
  ['schedule', 'גיא · מחשב'], ['round', 'גיא · טלפון'], ['reminder', 'ענבל והנערים · טלפון'],
  ['onboarding', 'ענבל · פעם ראשונה'],
];
const desktop = ['schedule', 'reports', 'data', 'templates'];
const uuid = () => crypto.randomUUID();
const demoTime = () => new Intl.DateTimeFormat('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' }).format(new Date());
const fmt = (value, digits = 1) => new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value);
const number = value => `<bdi>${value}</bdi>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const action = (name, label, type = 'btn', details = '') => `<button type="button" class="${type}" data-action="${name}" ${details}>${label}</button>`;
const title = (heading, sub, buttons = '', trail = '') => `<header class="page-head"><div>${trail}<h1>${heading}</h1><p class="meta">${sub}</p></div>${buttons ? `<div class="actions">${buttons}</div>` : ''}</header>`;
const phoneTitle = (heading, sub) => `<header class="phone-title"><h1>${heading}</h1><p class="meta">${sub}</p></header>`;
const dateAndTime = (week, day, type) => `${fullDate(week, day)} · ${number(shiftTypes[type].time)}`;
const brand = (sub = '') => `<div class="brand"><img src="./garden.svg" alt="" width="42" height="42"><div><strong>הגינה הקהילתית</strong>${sub ? `<small>${sub}</small>` : ''}</div></div>`;

function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    const defaults = structuredClone(initial);
    if (!saved) return defaults;
    const data = { ...defaults, ...saved };
    const reportIds = new Set(data.reports.map(report => report.id));
    data.reports = [...data.reports, ...defaults.reports.filter(report => !reportIds.has(report.id))];
    return data;
  } catch {
    return structuredClone(initial);
  }
}
let state = readState();
let route = routeFromUrl();
let week = 0;
const reportsPerPage = 5;
let reportsPage = 1;
let selectedReport = 'report-0';
let templateType = 'am';
let checklistId;
const templateDrafts = {};
let roundDraft = null;
let photoPending = false;
let roundSaving = false;
let toastTimer;
let taskDrag;
let onboardingStep = 0;
let onboardingTouch;
let weekDraft;
let gardenDraft = {};
let focusPlanting = false;

function routeFromUrl() {
  const hash = location.hash.slice(1);
  if (Object.hasOwn(routes, hash)) return hash;
  if (!matchMedia('(max-width: 600px)').matches) return 'schedule';
  return state.hasSeenOnboarding ? 'shifts' : 'onboarding';
}
function announce(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
}
async function update(change, message) {
  const commit = () => {
    const latest = readState();
    change(latest);
    localStorage.setItem(key, JSON.stringify(latest));
    state = latest;
  };
  try {
    if (navigator.locks) await navigator.locks.request(key, commit);
    else commit();
    if (dialog.open) dialog.close();
    render();
    if (message) announce(message);
    return true;
  } catch (error) {
    state = readState();
    announce(error.name === 'QuotaExceededError' ? 'נפח האחסון מלא. אפשר לנסות לשמור בלי תמונה.' : (error.message || 'השמירה נכשלה'));
    return false;
  }
}

function rolePicker() {
  const active = desktop.includes(route) ? 'schedule' : ['round', 'onboarding'].includes(route) ? route : 'reminder';
  return `<details class="role"><summary>${icon('switch')} מעבר בין ממשקים ${icon('chevron')}</summary>
    <div class="role-menu">${roles.map(([name, label]) => `<a href="#${name}" ${active === name ? 'aria-current="true"' : ''}>${label}</a>`).join('')}</div></details>`;
}
function navLink(name) {
  const [label, glyph] = routes[name];
  return `<a class="nav-link" href="#${name}" ${route === name ? 'aria-current="page"' : ''}>${icon(glyph)}${label}</a>`;
}
function desktopShell(content) {
  return `<div class="dashboard">
    <aside class="sidebar">
      ${brand('ממשק ניהול')}
      <nav aria-label="תפריט ניהול">${desktop.map(navLink).join('')}</nav>
      <div class="profile-area">${rolePicker()}<div class="profile"><span class="avatar" aria-hidden="true">ג</span><div><b>גיא</b><small>מנהל הגינה</small></div></div></div>
    </aside>
    <main class="main" id="main" tabindex="-1">${content}</main>
  </div>`;
}
function phoneShell(content) {
  return `<div class="phone">
    <header class="phone-top">${brand()}${rolePicker()}</header>
    <main class="phone-main" id="main" tabindex="-1">${content}</main>
    ${route === 'shifts' ? `<nav class="mobile-nav" aria-label="תפריט המשמרת">${navLink('shifts')}${navLink('checklist')}</nav>` : ''}
  </div>`;
}

function slotsFor(data, weekIndex, type, day) {
  return data.assignments.filter(a => a.week === weekIndex && a.type === type && a.day === day);
}
const planting = { id: 'planting', week: 0, day: 4, name: 'יום שתילה עם הגן', time: '10:00–12:00' };
const publishedEvent = (weekIndex, data = state) => weekIndex === 0 ? planting : data.weekSettings[weekIndex]?.event;
const slotEnabled = (data, weekIndex, type) => data.weekSettings[weekIndex]?.types.includes(type) ?? true;
const weekRange = weekIndex => shortDate(weekIndex, 0) + '–' + shortDate(weekIndex, 4);
function registrationOpen(data, weekIndex) {
  if (!data.openWeeks.includes(weekIndex)) return false;
  const closing = data.weekSettings[weekIndex]?.closingDate;
  if (!closing) return true;
  const israel = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jerusalem', dateStyle: 'short', timeStyle: 'short',
  }).format(new Date());
  const deadline = [closing.year, ...[closing.month, closing.day].map(value => String(value).padStart(2, '0'))].join('-') + ' ' + closing.time;
  return israel < deadline;
}
function breadcrumbs(label, detail) {
  return `<nav class="breadcrumbs" aria-label="מיקום באתר"><a href="#schedule">ממשק מנהל הגינה</a><span aria-hidden="true">‹</span>
    ${detail ? `<a href="#reports" data-reset-reports>${label}</a><span aria-hidden="true">‹</span><b aria-current="page">${esc(detail)}</b>` : `<b aria-current="page">${label}</b>`}</nav>`;
}
function schedule() {
  const isCurrent = week === 0;
  const event = publishedEvent(week);
  const urgent = state.assignments.find(a => a.week === week && a.status === 'cancelled');
  const nextOpened = state.openWeeks.includes(week + 1);
  const prev = week ? action('week', 'שבוע קודם', 'btn', 'data-delta="-1"') : '';
  const next = nextOpened ? action('week', 'שבוע הבא', 'btn', 'data-delta="1"') : '';
  const open = nextOpened ? '' : action('open-week', `פתיחת השיבוצים לשבוע הבא (${number(weekRange(week + 1))})`, 'btn primary');
  const registration = registrationOpen(state, week);
  const isClosed = state.openWeeks.includes(week) && !registration;
  const dateRange = isCurrent ? 'שבוע 13–17 בדצמבר 2026, היום שלישי 15.12'
    : `שבוע ${number(weekRange(week))} · ${registration ? 'פתוח להרשמה' : isClosed ? 'ההרשמה נסגרה' : 'טרם נפתח להרשמה'}`;
  const dayHead = days.map((day, i) => `<th scope="col" class="${isCurrent && i === 2 ? 'today' : ''}"><span class="day-head">${day} ${number(shortDate(week, i))}${isCurrent && i === 2 ? ' (היום)' : ''}</span></th>`);
  const row = type => `<tr><th scope="row" class="row-name"><b>${shiftTypes[type].group}</b><small>${type === 'pm' ? 'אחרי בית הספר' : 'בוקר'}, ${number(shiftTypes[type].time)}</small></th>${days.map((_, day) => {
    const slots = slotsFor(state, week, type, day);
    const todayClass = isCurrent && day === 2 ? 'today' : '';
    const items = slots.map(s => {
      const [label, description] = statuses[s.status];
      return action('slot', `<b>${esc(s.name)}</b><small>${label}</small>`,
        'slot ' + s.status, `data-id="${s.id}" aria-label="${esc(s.name)} · ${description} · ${days[day]}"`);
    }).join('');
    const space = slotEnabled(state, week, type) && slots.length < capacity(type)
      ? action('slot', slots.length ? icon('plus') : isClosed ? 'פנוי לאחר הסגירה' : 'פנוי', slots.length ? 'slot-add icon-btn' : `slot empty ${isClosed ? 'empty-closed' : ''}`,
        `data-type="${type}" data-day="${day}" aria-label="הוספת שיבוץ · ${days[day]} · ${shiftTypes[type].name}"`) : '';
    return `<td class="${todayClass}"><div class="slot-cell">${items}${space}</div></td>`;
  }).join('')}</tr>`;
  const eventRow = `<tr><th scope="row" class="row-name"><b>אירועים מיוחדים</b><small>לפי תיאום</small></th>${days.map((_, i) => `<td class="${isCurrent && i === 2 ? 'today' : ''}"><div class="slot-cell">${event?.day === i
    ? action('event', `<b>${esc(event.name)}</b><small>${number(esc(event.time))}</small>${isCurrent ? `<small>${toolStatus()}</small>` : ''}`, 'slot event-mini', `id="event-${esc(event.id)}" data-week="${week}"`) : ''}</div></td>`).join('')}</tr>`;
  return `${title('לוח השיבוץ השבועי', dateRange, open + prev + next, breadcrumbs('לוח השיבוץ'))}
    ${urgent ? `<section class="alert-banner" aria-label="משמרת שמחפשת מחליף"><p><b>משמרת בוטלה ואין לה מחליף:</b> ${dateAndTime(week, urgent.day, urgent.type)}. ${esc(urgent.name)} ביטל${urgent.id === 'slot-2' ? ' ב־08:40, ובקשת החלפה נשלחה ל־4 נערים זמינים' : ''}.</p>${action('manual', 'שיבוץ ידני', 'btn danger', `data-id="${urgent.id}"`)}</section>` : ''}
    <div class="calendar-wrap" tabindex="0" role="region" aria-label="לוח שבועי, ניתן לגלול לרוחב">
      <table class="calendar" aria-label="לוח השיבוץ"><thead><tr><th scope="col" class="row-name">סוג משמרת</th>${dayHead.join('')}</tr></thead>
      <tbody>${row('pm')}${row('am')}${eventRow}</tbody></table>
    </div>
    <div class="legend meta"><b>צבע המשבצת</b>${[['yes', 'אישר / הגיע'], ['waiting', 'טרם אישר'], ['cancelled', 'בוטל ואין מחליף'], ['event-mini', 'אירוע מיוחד']].map(([name, label]) => `<span><i class="swatch ${name}"></i>${label}</span>`).join('')}</div>
    <p class="calendar-note meta">מנהל הגינה יכול לשנות או למחוק שיבוצים. נערים ומתנדבים נרשמים ומבטלים את השיבוץ שלהם.</p>`;
}

function reports() {
  const all = [...state.reports].sort((a, b) => Number(Boolean(b.note)) - Number(Boolean(a.note)));
  const count = Math.max(1, Math.ceil(all.length / reportsPerPage));
  reportsPage = Math.min(reportsPage, count);
  const offset = (reportsPage - 1) * reportsPerPage;
  const visible = all.slice(offset, offset + reportsPerPage);
  const selected = visible.find(r => r.id === selectedReport);
  const first = Math.max(1, Math.min(reportsPage - 1, count - 2));
  const pageNumbers = Array.from({ length: Math.min(3, count) }, (_, i) => first + i);
  const pageButton = (n, label, cls = 'btn', more = '') => action('report-page', label, cls, `data-page="${n}" ${more}`);
  const groups = [['עם הערה', visible.filter(r => r.note)], ['תקין', visible.filter(r => !r.note)]];
  const row = r => {
    const expanded = r.id === selectedReport;
    return `<article class="report-item ${r.note && expanded ? 'with-note' : ''}">
      ${action('report', `<span><b>${esc(r.name)}</b><small>${r.type === 'am' ? 'משמרת מתנדבים' : 'משמרת נערים'}</small></span><span class="report-date">${esc(r.date)}, ${number(shiftTypes[r.type].time)}</span>
        <span class="badge ${r.note ? 'note' : ''}">${r.note ? 'יש הערה' : 'הכול תקין'}</span><span class="report-toggle meta">${expanded ? 'סגירה' : 'פרטים'} ${icon('chevron')}</span>`,
        'report-row', `data-id="${r.id}" aria-expanded="${expanded}" aria-controls="details-${r.id}"`)}
      <div id="details-${r.id}" ${expanded ? '' : 'hidden'}>${expanded ? reportDetails(r) : ''}</div>
    </article>`;
  };
  return `${title('דיווחי המשמרות', 'כל דיווח נשלח בסוף משמרת מהטלפון של מי שהיה בגינה. דיווחים עם הערה מופיעים ראשונים.', '',
    breadcrumbs('דיווחי משמרות', selected && `${selected.name}, ${selected.date}`))}
    <section class="panel report-list" aria-label="רשימת דיווחים">${groups.map(([label, rows]) => rows.length
      ? `<section><h2 class="report-group">${label} (${rows.length})</h2>${rows.map(row).join('')}</section>` : '').join('')}</section>
    <div class="report-pagination"><p class="meta">מוצגים ${visible.length} מתוך ${all.length} דיווחים מהחודש האחרון</p>
      <nav class="actions" aria-label="עמודי דיווחים">${pageButton(reportsPage - 1, 'הקודם', 'plain', reportsPage === 1 ? 'disabled' : '')}
        ${pageNumbers.map(n => pageButton(n, n, n === reportsPage ? 'btn primary' : 'btn', `aria-label="עמוד ${n}" ${n === reportsPage ? 'aria-current="page"' : ''}`)).join('')}
        ${pageButton(reportsPage + 1, 'הבא', 'plain', reportsPage === count ? 'disabled' : '')}</nav>
    </div>`;
}
function reportDetails(r) {
  const checks = list => `<ul class="item-list">${list.map(item => `<li>${r.checks.includes(item.id) ? icon('check') : '<span aria-label="לא בוצעה">○</span>'}${esc(item.text)}</li>`).join('')}</ul>`;
  const done = r.tasks.filter(t => r.checks.includes(t.id)).length;
  return `<section class="report-details" aria-label="פרטי הדיווח">
    <div class="report-facts">
      <div><small>משימות מהצ׳קליסט</small><b>${done} מתוך ${r.tasks.length} בוצעו</b></div>
      <div><small>כלים שהוחזרו</small><b>${esc(r.tools?.join(', ') || 'לפי הצ׳קליסט')}</b></div>
      <div><small>השקיה ידנית</small><b>${r.checks.includes('water') ? 'נסגרה' : 'ממתינה לאישור'}</b></div>
      <div><small>שעת סיום</small><b>${number(r.time ?? '—')}</b></div>
    </div>
    ${r.note ? `<div class="warn-box"><b>הערה של ${esc(r.name)}</b><p>${esc(r.note)}</p></div>` : ''}
    <details><summary>פירוט המשימות וטיפול</summary>${checks(r.tasks)}
    ${r.status !== 'new'
      ? `<div class="success">${icon('check')}${r.status === 'repair' ? 'הועבר לתיקון' : 'סומן כטופל'}</div>`
      : `<div class="actions">${action('resolve', 'סימון כטופל', 'btn primary', `data-id="${r.id}" data-value="done"`)}${r.note ? action('resolve', 'העברה לתיקון', 'btn', `data-id="${r.id}" data-value="repair"`) : ''}</div>`}
    </details>
  </section>`;
}

const eventSupplies = [[3, 15], [4, 15], [5, 4]];
function eventSupplyRows(data, values = {}) {
  return eventSupplies.map(([tool, amount], index) => {
    const needed = values[`e-${index}-0`] ?? data.gardenEdits[`e-${index}-0`] ?? amount;
    const available = values[`e-${index}-1`] ?? data.gardenEdits[`e-${index}-1`]
      ?? values[`t-${tool}-1`] ?? data.gardenEdits[`t-${tool}-1`] ?? inventory[tool][2];
    return [inventory[tool][0], needed, available, Math.max(0, needed - available)];
  });
}
function toolStatus(rows = eventSupplyRows(state)) {
  const missing = rows.reduce((sum, row) => sum + row[3], 0);
  return state.toolsOrdered && missing === 7 ? 'הוזמנו 7 כלי שתילה'
    : missing ? `חסרים ${missing} כלי שתילה` : 'כל כלי השתילה זמינים';
}
function supplyMessage(rows) {
  const shortage = rows.some(row => row[3] > 0);
  const status = toolStatus(rows);
  return { shortage, text: shortage && !state.toolsOrdered ? status + '. אפשר להביא כלים מהבית.' : status };
}
function tables(headers, rows) {
  return `<table class="data-table"><thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function monthlyTotals(data) {
  return [
    Math.max(0, Math.round((data.rounds.at(-1).meter - 1237) * 10) / 10),
    data.rounds.flatMap(r => r.plants).reduce((sum, plant) => sum + plant.count, 0),
    data.rounds.reduce((sum, round) => sum + round.compost, 0),
    data.rounds.reduce((sum, round) => sum + (round.outgoing ?? 0), 0),
  ];
}
function monthlyRows(data, values = {}) {
  return [...months, ['דצמבר', ...monthlyTotals(data)]].map(([month, ...base], row) => [month, ...base.map((amount, col) => {
    const key = `m-${row}-${col}`;
    const saved = data.gardenEdits[key];
    const value = row === months.length ? Math.max(0, amount + (saved ?? 0)) : saved ?? amount;
    return values[key] ?? value;
  })]);
}
function dataField(key, label, value, decimal = false) {
  const display = gardenDraft[key] ?? fmt(value, 3);
  return `<input class="table-input" type="text" inputmode="${decimal ? 'decimal' : 'numeric'}" data-garden="${key}" ${decimal ? 'data-decimal' : ''} value="${esc(display)}" aria-label="${esc(label)}" maxlength="20" required>`;
}
function gardenPreviewValues() {
  const values = {};
  app.querySelectorAll('[data-garden]').forEach(input => {
    if (!Object.hasOwn(gardenDraft, input.dataset.garden)) return;
    const n = parseQuantity(input.value);
    if (Number.isFinite(n) && (input.hasAttribute('data-decimal') || Number.isInteger(n))) values[input.dataset.garden] = n;
  });
  return values;
}
function refreshGardenPreview() {
  const values = gardenPreviewValues();
  const monthly = monthlyRows(state, values);
  const maximum = Math.max(1, ...monthly.map(([, amount]) => amount));
  app.querySelectorAll('.bar-column').forEach((column, i) => {
    const amount = monthly[i][1];
    column.querySelector('bdi').textContent = fmt(amount, 3);
    column.querySelector('.bar').style.setProperty('--bar', `${amount / maximum * 76}%`);
  });
  const supplies = eventSupplyRows(state, values);
  supplies.forEach(([, , available, shortage], index) => {
    const supply = app.querySelector(`[data-garden="e-${index}-1"]`);
    if (!Object.hasOwn(gardenDraft, supply.dataset.garden)) supply.value = fmt(available);
    const cell = app.querySelector(`[data-shortage="${index}"]`);
    cell.textContent = shortage;
    cell.classList.toggle('has-shortage', Boolean(shortage));
  });
  const { shortage, text } = supplyMessage(supplies);
  const message = app.querySelector('#supply-message');
  message.textContent = text;
  message.classList.toggle('has-shortage', shortage);
}
async function saveGardenData(form) {
  const edits = [];
  for (const input of form.querySelectorAll('[data-garden]')) {
    const value = parseQuantity(input.value);
    if (!Number.isFinite(value) || (!input.hasAttribute('data-decimal') && !Number.isInteger(value))) {
      input.setCustomValidity(input.hasAttribute('data-decimal') ? 'יש להזין כמות תקינה.' : 'יש להזין מספר שלם.');
      input.reportValidity();
      return;
    }
    if (Object.hasOwn(gardenDraft, input.dataset.garden)) edits.push([input.dataset.garden, value]);
  }
  if (!edits.length) return announce('אין שינויים לשמירה');
  const roundTotals = monthlyTotals(state);
  const saved = await update(data => {
    for (const [key, value] of edits) {
      const [type, row, col] = key.split('-');
      data.gardenEdits[key] = type === 'm' && Number(row) === months.length ? value - roundTotals[col] : value;
    }
  }, 'השינויים בנתוני הגינה נשמרו');
  if (saved) {
    gardenDraft = {};
    render();
    app.querySelector('#save-garden')?.focus();
  }
}
function gardenData() {
  const latest = state.rounds.at(-1);
  const bars = monthlyRows(state);
  const peak = Math.max(1, ...bars.map(([, value]) => value));
  const supplies = eventSupplyRows(state);
  const supplyStatus = supplyMessage(supplies);
  const monthlyColumns = ['מים (מ״ק)', 'שתילים שנכנסו', 'שקי אדמה וקומפוסט', 'שתילים שיצאו'];
  const toolColumns = ['סה״כ', 'תקינים', 'מחוץ למחסן'];
  const buttons = action('discard-garden', 'ביטול שינויים') + '<button class="btn primary" id="save-garden" type="submit" form="garden-form">שמירת השינויים</button>';
  const entries = [...state.rounds].reverse().flatMap(r => [
    ...r.plants.filter(p => p.count).map(p => [r.date, esc(p.name), number('+' + p.count)]),
    ...(r.outgoing ? [[r.date, 'שתילים שיצאו', number('−' + r.outgoing)]] : []),
    ...(r.compost ? [[r.date, 'קומפוסט', number('−' + r.compost) + (r.compost === 1 ? ' שק' : ' שקים')]] : []),
    ...(r.photo ? [[r.date, 'צילום מהגינה', action('photo', 'הצגה', 'plain', `data-id="${r.id}"`)]] : []),
  ]);
  return `${title('נתוני הגינה', 'הנתונים מתמלאים מהתיעוד בטלפון. אפשר לתקן מספרים ישירות בטבלה ולשמור.', buttons, breadcrumbs('נתוני הגינה'))}
    <form class="split data-grid" id="garden-form">
      <section class="panel monthly"><h2>כניסות ויציאות לפי חודש</h2>
        <div class="table-scroll">${tables(['חודש', ...monthlyColumns], bars.map(([month, ...values], i) => [month + (i === bars.length - 1 ? ' (עד ' + latest.date + ')' : ''),
          ...values.map((value, col) => dataField(`m-${i}-${col}`, `${month} · ${monthlyColumns[col]}`, value, col === 0))]))}</div>
      </section>
      <section class="panel"><h2>צריכת מים לפי חודש (מ״ק)</h2>
        <div class="chart" role="list" aria-label="צריכת מים חודשית במטרים מעוקבים">
        ${bars.map(([month, value], i) => `<div class="bar-column" role="listitem"><b>${number(fmt(value, 3))}</b><div class="bar ${i === bars.length - 1 ? 'current' : ''}" style="--bar:${value / peak * 76}%"></div><small>${month}${i === bars.length - 1 ? '*' : ''}</small></div>`).join('')}</div>
        <p class="meta chart-note">* חודש חלקי, עד ${latest.date}</p>
      </section>
      <section class="panel inventory"><h2>מלאי הכלים במחסן</h2>
        ${tables(['כלי', ...toolColumns], inventory.map(([tool, ...values], i) => [tool, ...values.map((value, col) => {
          const key = `t-${i}-${col}`;
          return dataField(key, `${tool} · ${toolColumns[col]}`, state.gardenEdits[key] ?? value);
        })]))}
        <p class="meta inventory-note">מזמרה אחת דווחה כשבורה בדיווח המשמרת של איתי מ־14.12.</p>
      </section>
      <section class="panel warn-box event-details"><small>האירוע המיוחד הקרוב</small><h2>${planting.name}</h2><p>${fullDate(0, planting.day)}, ${number(planting.time)} · 22 משתתפים צפויים</p>
        <a class="event-link" href="#schedule" data-show-calendar-event>פתיחה בלוח השיבוץ</a>
        ${tables(['כלי', 'צריך', 'יש במחסן', 'חסר'], supplies.map(([tool, needed, available, missing], i) => [tool,
          dataField(`e-${i}-0`, `לאירוע · ${tool} · צריך`, needed), dataField(`e-${i}-1`, `לאירוע · ${tool} · יש במחסן`, available),
          `<b class="${missing ? 'has-shortage' : ''}" data-shortage="${i}">${missing}</b>`] ))}
        <p class="supply-message ${supplyStatus.shortage ? 'has-shortage' : ''}" id="supply-message">${supplyStatus.text}</p>
      </section>
    </form>
    <details class="panel round-history"><summary>פירוט הדיווחים של החודש</summary>${tables(['תאריך', 'פריט', 'כמות'], entries)}</details>`;
}

function draft() {
  return templateDrafts[templateType] ??= structuredClone(state.templates[templateType]);
}
function templates() {
  const tabs = Object.entries(shiftTypes).map(([value, shift]) => action('template-type', `${shift.name} · ${number(shift.time)}`, '', `data-value="${value}" aria-pressed="${value === templateType}"`));
  const items = draft();
  return `${title('הצ׳קליסט של המשמרת', 'המשימות שיופיעו בטלפון של ענבל והנערים', action('save-template', 'שמירת השינויים', 'btn primary'))}
    <div class="tabs" aria-label="סוג משמרת">${tabs.join('')}</div>
    <section class="panel edit-panel">
      <div class="edit-block"><h2>משימות למשמרת</h2><p class="meta">גררו משימות בעזרת ידית האחיזה כדי לשנות את הסדר.</p>
        <span class="sr-only" id="task-sort-help">במקלדת, לחצו רווח כדי לבחור משימה, הזיזו אותה עם מקשי החצים, ולחצו שוב רווח כדי לשחרר. Escape מבטל.</span>
        <span class="sr-only" role="status" id="task-sort-status"></span>
        <div class="edit-list">${items.map((item, i) => `<div class="edit-row" data-task="${item.id}">
          <button type="button" class="icon-btn drag-handle" data-drag-task aria-label="שינוי סדר משימה ${i + 1}" aria-describedby="task-sort-help" aria-pressed="false" ${items.length < 2 ? 'disabled' : ''}>${icon('grip')}</button>
          <input aria-label="משימה ${i + 1}" data-template-input="${item.id}" value="${esc(item.text)}" maxlength="110">
          ${action('remove-task', 'הסרה', 'plain', `data-id="${item.id}" aria-label="הסרת משימה ${i + 1}"`)}
        </div>`).join('')}</div>
        ${action('add-task', icon('plus') + ' הוספת משימה', 'add-task')}
      </div>
      <div class="edit-block"><h2>סעיפי חובה לסיום המשמרת</h2><p class="meta">סימון כל הסעיפים פותח את כפתור סיום המשמרת.</p>
      <div class="edit-list">${required.map(item => `<div class="edit-row locked">${icon('lock')}${item.text}<small>חובה · קבוע</small></div>`).join('')}</div></div>
    </section>`;
}

const volunteer = 'ענבל';
function currentVolunteerShift() {
  return state.assignments.filter(a => a.name === volunteer && !['cancelled', 'done'].includes(a.status)
    && (a.week > 0 || a.day >= 2))
    .sort((a, b) => a.week - b.week || a.day - b.day || a.type.localeCompare(b.type))[0];
}
function reminder() {
  const next = currentVolunteerShift();
  return `<div class="reminder"><p>שלישי, 15 בדצמבר</p><strong aria-label="תשע ארבעים ואחת">09:41</strong>
    <a class="reminder-card" href="#shifts"><small>הגינה הקהילתית · עכשיו</small>
    <h2>${next ? 'תזכורת למשמרת בגינה' : 'המשמרות בגינה'}</h2>
    <p>${next ? dateAndTime(next.week, next.day, next.type) + ' · לחצי כדי לאשר שאת מגיעה.' : 'לצפייה במשמרות פנויות ובאירועים.'}</p></a></div>`;
}
function onboarding() {
  const [heading, description, example] = [
    ['המשמרות שלך במקום אחד', 'המשמרת הקרובה תמיד למעלה. מאשרים הגעה בלחיצה אחת, וגיא רואה את זה מיד.',
      `<div class="intro-card shift-focus"><b class="meta">המשמרת הקרובה שלך</b><h2>מחר, רביעי 16.12</h2><p class="meta">${number('09:00–12:00')}, משמרת בוקר בגינה</p>
      <span class="btn primary full">מגיעה</span><span class="btn full">לא יכולה להגיע</span></div>`],
    ['לא מסתדר? לא צריך להתקשר', 'ביטול שולח בקשת החלפה למתנדבים הזמינים. מי שפנוי לוקח את המשמרת בלחיצה, בלי לעבור דרך גיא.',
      `<div class="intro-card"><b>היום, שלישי 15.12 · ${number('16:00–18:00')}</b><p class="meta">מישהו ביטל ומחפשים מחליף</p><span class="btn full">אני מחליפה</span></div>`],
    ['בסוף המשמרת, צ׳קליסט קצר', 'מסמנים מה נעשה ואילו כלים חזרו למחסן. הדיווח מגיע לגיא, ואת צוברת משמרות לתגים.',
      `<div class="intro-card intro-checks">${['להשקות את ערוגות 3 ו־4 החדשות', 'לנכש את ערוגת התבלינים', 'לנעול את המחסן בסוף המשמרת'].map((text, i) => `<div><span class="${i < 2 ? 'checked' : ''}">${i < 2 ? icon('check') : ''}</span>${text}</div>`).join('')}</div>`],
  ][onboardingStep];
  return `<section class="onboarding" aria-label="הדרכה לענבל">
    <div class="intro-toolbar">${onboardingStep < 2 ? action('finish-onboarding', 'דילוג', 'plain') : ''}</div>
    <div class="intro-example" aria-hidden="true">${example}</div>
    <div class="intro-copy" aria-live="polite"><h1 tabindex="-1">${heading}</h1><p>${description}</p></div>
    <div class="intro-footer">
      <nav class="intro-dots" aria-label="מסכי ההדרכה">${[0, 1, 2].map(index => action('onboarding-step', '<span></span>', 'intro-dot', `data-step="${index}" aria-label="מסך ${index + 1} מתוך 3" ${index === onboardingStep ? 'aria-current="step"' : ''}`)).join('')}</nav>
      ${onboardingStep < 2 ? action('onboarding-step', 'הבא', 'btn primary full', `data-step="${onboardingStep + 1}"`)
        : action('finish-onboarding', 'בואי נתחיל', 'btn primary full')}
    </div>
  </section>`;
}
function showOnboardingStep(index) {
  if (index < 0 || index > 2 || index === onboardingStep) return;
  onboardingStep = index;
  render();
  app.querySelector('.intro-copy h1').focus({ preventScroll: true });
}
function mobileEvent(event) {
  const isPlanting = event.id === planting.id;
  const joined = isPlanting ? state.eventAttendance : state.joinedEvents.includes(event.id);
  const hasShortage = eventSupplyRows(state).some(row => row[3] > 0);
  return `<div class="warn-box phone-event"><h3>${esc(event.name)}</h3>
    <p class="meta">${fullDate(event.week, event.day)} · ${number(esc(event.time))}${isPlanting ? ' · 22 משתתפים' : ''}</p>
    ${isPlanting ? `<strong>${toolStatus()}${hasShortage && !state.toolsOrdered ? ' · אפשר להביא מהבית' : ''}</strong>` : ''}
    ${joined ? `<div class="success">${icon('check')} נרשמת לאירוע</div>` : action('event-rsvp', 'אני מגיעה', 'btn full', `data-id="${esc(event.id)}"`)}
  </div>`;
}
function shifts() {
  const next = currentVolunteerShift();
  const eligible = s => s.status === 'cancelled' && s.name !== volunteer && (s.week > 0 || s.day >= 2) && state.openWeeks.includes(s.week);
  const urgent = state.assignments.filter(eligible);
  const relative = next && next.week === 0 ? { 2: 'היום, ', 3: 'מחר, ' }[next.day] ?? '' : '';
  const nextCard = next ? `<div class="panel shift-focus">
    <h2 class="section-label">המשמרת הקרובה שלך</h2>
    <h3>${relative}${fullDate(next.week, next.day)}</h3>
    <p class="meta">${number(shiftTypes[next.type].time)} · ${shiftTypes[next.type].name} בגינה</p>
    ${next.status === 'yes'
      ? `<div class="two-buttons"><span class="success">${icon('check')} הגעה אושרה</span>${action('decline', 'לא יכולה להגיע', 'btn', `data-id="${next.id}"`)}</div>`
      : `<div class="two-buttons">${action('confirm', icon('check') + ' מגיעה', 'btn primary', `data-id="${next.id}"`)}${action('decline', 'לא יכולה להגיע', 'btn', `data-id="${next.id}"`)}</div>`}
  </div>` : '<div class="panel meta">אין לך משמרת קרובה. אפשר להירשם למשמרת פנויה למטה.</div>';
  const openings = [[0, 'am', 4]];
  for (const w of state.openWeeks.filter(w => w > 0 && registrationOpen(state, w)).sort((a, b) => a - b)) {
    for (const type of Object.keys(shiftTypes).filter(type => slotEnabled(state, w, type))) {
      days.forEach((_, day) => openings.push([w, type, day]));
    }
  }
  const available = openings.filter(([w, type, day]) => {
    const slots = slotsFor(state, w, type, day);
    return slots.length < capacity(type) && !slots.some(a => a.name === volunteer);
  });
  const urgentCards = urgent.map(s => `<div class="panel urgent">
    <b class="urgent-label">דרוש מחליף${s.week === 0 && s.day === 2 ? ' · היום' : ''}</b>
    <h3>${dateAndTime(s.week, s.day, s.type)}</h3>
    <p class="meta">${esc(s.name)} ביטל. מי שלוחץ ראשון מקבל את המשמרת.</p>
    ${action('cover', 'אני מחליפה', 'btn full', `data-id="${s.id}"`)}
  </div>`);
  const freeCards = available.map(([w, type, day]) => {
    const space = capacity(type) - slotsFor(state, w, type, day).length;
    return `<div class="panel open-shift"><div><h3>${dateAndTime(w, day, type)}</h3><div class="meta">${space === 1 ? 'מקום אחד פנוי' : space + ' מקומות פנויים'}</div></div>
    ${action('signup', 'הרשמה', 'btn', `data-week="${w}" data-type="${type}" data-day="${day}"`)}</div>`;
  });
  return `${phoneTitle('שלום ענבל', 'שלישי 15.12')}
    <section aria-label="המשמרת הקרובה שלך">${nextCard}</section>
    <section><h2 class="section-label">משמרות פנויות</h2><div class="available-list">${[...urgentCards, ...freeCards].join('') || '<div class="panel meta">אין משמרות פנויות כרגע.</div>'}</div></section>
    <section><h2 class="section-label">אירועים מיוחדים</h2><div class="available-list">
      ${state.openWeeks.map(w => publishedEvent(w)).filter(Boolean).map(mobileEvent).join('')}
    </div></section>`;
}
const checklistDrafts = {};
function shiftChecklist() {
  const own = state.assignments.filter(a => a.name === volunteer && a.status !== 'cancelled');
  return own.find(a => a.id === checklistId) ?? own.find(a => a.week === 0 && a.day === 2 && a.type === 'pm')
    ?? currentVolunteerShift() ?? own.find(a => state.checklists[a.id]);
}
function progressFor(shift) {
  return checklistDrafts[shift.id] ??= {
    checks: shift.id === 'slot-6' ? ['beds', 'herbs'] : [],
    tools: [],
    note: '',
  };
}
function checklist() {
  const shift = shiftChecklist();
  const back = '<a href="#shifts" class="phone-back"><span aria-hidden="true">‹</span> המשמרות שלי</a>';
  if (!shift) return `${back}${phoneTitle('הצ׳קליסט של המשמרת', '')}<p class="panel">אין משמרת זמינה לדיווח.</p>`;
  const heading = back + phoneTitle('הצ׳קליסט של המשמרת', dateAndTime(shift.week, shift.day, shift.type));
  if (state.checklists[shift.id]) {
    return `${heading}<div class="success">${icon('check')} המשמרת הסתיימה והדיווח נשלח לגיא.</div>${greenHandsBadge()}`;
  }
  const items = state.templates[shift.type];
  const current = progressFor(shift);
  const all = [...items, ...required];
  const checked = all.filter(t => current.checks.includes(t.id)).length;
  const missing = required.filter(t => !current.checks.includes(t.id));
  const row = item => `<label class="check"><input type="checkbox" data-check="${item.id}" ${current.checks.includes(item.id) ? 'checked' : ''}><span>${esc(item.text)}</span></label>`;
  return `${heading}
    <div><b class="progress-text" id="progress-text">${checked} מתוך ${all.length} סומנו</b>
      <div class="progress-segments" role="progressbar" aria-labelledby="progress-text" aria-valuemin="0" aria-valuemax="${all.length}" aria-valuenow="${checked}">
        ${all.map((_, i) => `<span ${i < checked ? 'class="filled"' : ''}></span>`).join('')}
      </div>
    </div>
    <section class="check-stack" aria-label="משימות המשמרת">${items.map(row).join('')}</section>
    <section><h2 class="section-label">חובה לפני סיום</h2><div class="panel required-panel">
      <h3>אילו כלים החזרתי למחסן</h3><div class="tool-choices">
        ${returnedTools.map((tool, i) => action('return-tool', tool, 'tool-choice', `data-value="${i}" aria-pressed="${current.tools.includes(tool)}"`)).join('')}
      </div>${required.filter(item => item.id !== 'tools').map(row).join('')}</div></section>
    <textarea class="phone-note" data-check-note aria-label="הערה לגיא (לא חובה)" placeholder="הערה לגיא (לא חובה)" maxlength="500" rows="1">${esc(current.note)}</textarea>
    <div class="phone-footer">${action('finish', 'סיום משמרת ושליחת דיווח לגיא', 'btn primary full', missing.length ? 'disabled' : '')}
    <small class="finish-note">${missing.length ? 'אפשר לסיים אחרי מילוי סעיפי החובה' : 'אפשר להגיש את הדיווח'}</small></div>`;
}
function currentRound() {
  if (roundDraft) return roundDraft;
  const baseline = state.rounds.at(-1).id === 'round-0';
  const last = state.rounds.at(-1);
  roundDraft = {
    meter: fmt(last.meter, 3), compost: baseline ? last.compost : 0,
    outgoing: baseline ? last.outgoing : 0,
    plants: [{ id: 'lettuce', name: 'חסה ופטרוזיליה', count: baseline ? last.plants[0].count : 0 }],
    photo: '',
  };
  return roundDraft;
}
function counter(id, value, label) {
  return `<div class="counter">
    ${action('counter', '+', 'icon-btn', `data-id="${id}" data-delta="1" aria-label="הוספת ${esc(label)}"`)}
    <input type="number" min="0" max="9999" inputmode="numeric" data-counter="${id}" aria-label="כמות ${esc(label)}" value="${value}" required>
    ${action('counter', '−', 'icon-btn', `data-id="${id}" data-delta="-1" aria-label="הפחתת ${esc(label)}"`)}
  </div>`;
}
function round() {
  const form = currentRound();
  const previous = state.rounds.at(-1).id === 'round-0' ? 1241 : state.rounds.at(-1).meter;
  const delta = parseQuantity(form.meter) - previous;
  const difference = Number.isFinite(delta) ? fmt(delta) : '—';
  const photo = form.photo
    ? `<div class="photo-preview"><img src="${esc(form.photo)}" alt="התמונה שצורפה">${action('remove-photo', 'הסרת תמונה', 'plain')}</div>`
    : `<label class="upload" for="photo-input">${icon('camera')} ${photoPending ? 'מכין את התמונה…' : 'צילום (לא חובה)'}</label>`;
  return `${phoneTitle('תיעוד בסיבוב בגינה', 'שלישי 15.12 · גיא')}
    <form class="round-form" id="round-form">
      <section class="panel"><h2><label for="meter">מונה המים</label></h2>
        <div class="meter"><input type="text" id="meter" name="meter" inputmode="decimal" aria-describedby="meter-format" value="${esc(form.meter)}" required><span class="meta">מ״ק</span></div>
        <small class="meta" id="difference" data-previous="${previous}">קריאה קודמת ${fmt(previous)} · הפרש ${difference} מ״ק</small>
        <small class="meta" id="meter-format">אפשר להקליד עם נקודה, פסיק או רווח בין הספרות</small>
      </section>
      <section class="panel"><h2>שתילים שהגיעו</h2>
        ${form.plants.map(p => `<div class="counter-row">${counter(p.id, p.count, p.name)}<small class="meta">${esc(p.name)}${p.id === 'lettuce' ? ', מהמשתלה' : ''}</small></div>`).join('')}
        ${action('add-plant', icon('plus') + ' פריט נוסף', 'plain')}
      </section>
      <section class="panel"><h2>שתילים שיצאו</h2>
        ${counter('outgoing', form.outgoing, 'שתילים שיצאו')}
        <small class="meta">לגן, ליום השתילה</small>
      </section>
      <details class="panel round-compost"><summary>שקי אדמה וקומפוסט שנלקחו</summary>${counter('compost', form.compost, 'שקי קומפוסט')}</details>
      ${photo}<input type="file" id="photo-input" class="sr-only" accept="image/*" ${form.photo || photoPending ? 'disabled' : ''}>
      <div class="phone-footer"><button class="btn primary full" ${photoPending ? 'disabled' : ''}>שמירה</button></div>
    </form>`;
}

const pages = { schedule, reports, data: gardenData, templates, shifts, checklist, round, reminder, onboarding };
function render() {
  finishTaskDrag(false);
  const view = pages[route]();
  app.innerHTML = desktop.includes(route) ? desktopShell(view) : phoneShell(view);
  document.title = routes[route][0] + ' · הגינה הקהילתית';
  if (route === 'data' && Object.keys(gardenDraft).length) refreshGardenPreview();
}
function openDialog(heading, content, kind = '') {
  dialog.className = kind;
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title" tabindex="-1">${heading}</h2>${action('close-dialog', icon('close'), 'icon-btn', 'aria-label="סגירת חלון"')}</div>${content}`;
  if (!dialog.open) dialog.showModal();
  if (kind === 'wizard-dialog') dialog.querySelector('#dialog-title').focus();
}
function confirmDialog(heading, question, label, callback) {
  openDialog(heading, `<form class="dialog-form"><p>${question}</p><div class="actions"><button class="btn primary">${label}</button>${action('close-dialog', 'חזרה')}</div></form>`);
  const form = dialog.querySelector('form');
  form.addEventListener('submit', e => {
    e.preventDefault();
    callback();
  });
}
const reminderTimes = ['יום לפני', '3 שעות לפני', 'שעה לפני'];
function startWeekWizard() {
  const target = week + 1;
  weekDraft = {
    target, step: 1, types: ['pm', 'am'], closesAt: `ראשון ${shortDate(target, 0)}, 08:00`,
    reminders: reminderTimes.slice(0, 2), addEvent: false, event: { name: '', day: 4, start: '10:00', end: '12:00' },
  };
  showWeekStep();
}
function showWeekStep() {
  const { target, step, types, closesAt, reminders, addEvent, event } = weekDraft;
  const steps = ['בחירת משמרות', 'סגירת ההרשמה', 'סיכום ושליחה'];
  const heading = ['אילו משמרות לפתוח להרשמה?', 'מתי נסגרת ההרשמה?', 'לפתוח את השיבוצים?'][step - 1];
  const stepper = `<ol class="wizard-steps" aria-label="שלבי פתיחת השיבוצים">${steps.map((label, index) => {
    const n = index + 1;
    return `<li ${step === n ? 'aria-current="step"' : ''} class="${n < step ? 'complete' : ''}"><span>${n}</span>${label}</li>`;
  }).join('')}</ol>`;
  const select = `<p class="meta">המשמרות הקבועות כבר מסומנות. אפשר להוסיף אירוע מיוחד לשבוע הזה.</p>
    ${Object.entries(shiftTypes).map(([type, shift]) => `<label class="wizard-check"><input type="checkbox" name="shift-type" value="${type}" ${types.includes(type) ? 'checked' : ''}>
      <span><b>${shift.group}</b><small>ראשון עד חמישי, ${number(shift.time)}</small></span></label>`).join('')}
    <label class="wizard-check"><input type="checkbox" name="add-event" ${addEvent ? 'checked' : ''}>
      <span><b>אירוע מיוחד</b><small>הוספת אירוע לשבוע הזה</small></span></label>
    <fieldset class="wizard-event" ${addEvent ? '' : 'hidden disabled'}><legend class="sr-only">פרטי האירוע</legend>
      <label>שם האירוע<input class="field" name="event-name" value="${esc(event.name)}" required maxlength="80"></label>
      <div class="wizard-event-time">
      <label>יום<select class="field" name="event-day">${days.map((day, index) => `<option value="${index}" ${event.day === index ? 'selected' : ''}>${day} ${shortDate(target, index)}</option>`).join('')}</select></label>
      <label>התחלה<input class="field" type="time" name="event-start" value="${esc(event.start)}" required></label>
      <label>סיום<input class="field" type="time" name="event-end" value="${esc(event.end)}" required></label>
      </div>
    </fieldset>`;
  const deadline = `<p class="meta">מועד הסגירה יופיע בסיכום השיבוצים.</p>
    <div class="deadline-field"><label for="closes-at">סגירת ההרשמה</label>
      <input class="field" id="closes-at" name="closes-at" value="${esc(closesAt)}" aria-describedby="deadline-example" required>
      <small id="deadline-example">אפשר לכתוב גם ${number(shortDate(target, 0).replace('.', '/') + ' 8:00')} או מחר בבוקר</small></div>
    <fieldset class="wizard-reminders"><legend>תזכורות למשובצים</legend><div class="tool-choices">
    ${reminderTimes.map(label => `<label class="reminder-choice"><input type="checkbox" name="reminders" value="${label}" ${reminders.includes(label) ? 'checked' : ''}><span>${label}</span></label>`).join('')}
    </div></fieldset>`;
  const chosen = [...types.map(type => `5 ${shiftTypes[type].group}`), ...(addEvent ? [esc(event.name)] : [])];
  const summary = `<dl class="wizard-summary">
    <div><dt>משמרות ואירועים</dt><dd>${chosen.join(' · ')}</dd></div>
    <div><dt>סגירת ההרשמה</dt><dd>${esc(closesAt)}</dd></div>
    <div><dt>תזכורות</dt><dd>${reminders.join(' · ') || 'ללא תזכורות'}${reminders.length ? ' לפני המשמרת' : ''}</dd></div>
  </dl>`;
  const body = [select, deadline, summary][step - 1];
  const nextLabel = ['המשך לסגירת ההרשמה', 'המשך לסיכום', 'פתיחת השיבוצים'][step - 1];
  openDialog(heading, `<p class="meta wizard-date">פתיחת השיבוצים לשבוע ${number(weekRange(target))}</p>${stepper}
    <form class="dialog-form wizard-form" id="week-wizard">${body}
      <div class="actions"><button class="btn primary" type="submit">${nextLabel}</button>
        ${step === 1 ? action('close-dialog', 'ביטול', 'plain') : action('wizard-back', 'חזרה', 'btn')}</div>
    </form>`, 'wizard-dialog');
}
function readWeekStep(form) {
  const values = new FormData(form);
  if (weekDraft.step === 1) {
    weekDraft.types = values.getAll('shift-type');
    weekDraft.addEvent = values.has('add-event');
    if (weekDraft.addEvent) {
      const name = values.get('event-name').trim();
      const day = Number(values.get('event-day'));
      const start = values.get('event-start');
      const end = values.get('event-end');
      if (!name || !start || !end || start >= end) return 'יש להזין שם ושעות תקינות לאירוע.';
      weekDraft.event = { name, day, start, end };
    }
    if (!weekDraft.types.length && !weekDraft.addEvent) return 'יש לבחור משמרת או להוסיף אירוע.';
  } else if (weekDraft.step === 2) {
    const closesAt = parseClosingDate(values.get('closes-at'), weekDate(weekDraft.target, 0));
    if (!closesAt) return 'יש להזין תאריך ושעה תקינים לסגירת ההרשמה.';
    weekDraft.closingDate = closesAt;
    const date = new Date(Date.UTC(closesAt.year, closesAt.month - 1, closesAt.day));
    const weekday = new Intl.DateTimeFormat('he-IL', { weekday: 'long', timeZone: 'UTC' }).format(date).replace(/^יום /, '');
    weekDraft.closesAt = `${weekday} ${closesAt.day}.${String(closesAt.month).padStart(2, '0')}, ${closesAt.time}`;
    weekDraft.reminders = values.getAll('reminders');
  }
  return '';
}
async function advanceWeekWizard(form) {
  const error = readWeekStep(form);
  if (error) {
    const notice = document.createElement('p');
    notice.className = 'wizard-error';
    notice.setAttribute('role', 'alert');
    notice.textContent = error;
    form.querySelector('.wizard-error')?.remove();
    form.querySelector('.actions').before(notice);
    return;
  }
  if (weekDraft.step < 3) {
    weekDraft.step++;
    showWeekStep();
    return;
  }
  const { target, types, event, addEvent, closingDate, closesAt, reminders } = weekDraft;
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  const saved = await update(data => {
    if (data.openWeeks.includes(target)) throw new Error('השיבוצים לשבוע הזה כבר נפתחו.');
    data.openWeeks.push(target);
    data.weekSettings[target] = { types, closingDate, closesAt, reminders,
      event: addEvent ? { id: uuid(), week: target, day: event.day, name: event.name, time: `${event.start}–${event.end}` } : null };
  });
  if (saved && route === 'schedule') {
    week = target;
    render();
    openDialog(`השיבוצים לשבוע ${number(weekRange(target))} נפתחו`, `<p>המשמרות זמינות להרשמה. מועד הסגירה שנקבע הוא ${esc(closesAt)}.</p>
      <div class="actions confirmation-actions">${action('close-dialog', 'סגירה', 'btn primary')}</div>`);
  }
  else if (submit.isConnected) submit.disabled = false;
}
function slotDialog(button) {
  const slot = state.assignments.find(a => a.id === button.dataset.id);
  const type = slot?.type ?? button.dataset.type;
  const day = slot?.day ?? Number(button.dataset.day);
  const selectedWeek = slot?.week ?? week;
  const options = Object.entries(statuses).map(([value, [, label]]) => `<option value="${value}" ${value === slot?.status ? 'selected' : ''}>${label}</option>`);
  openDialog(slot ? 'עריכת שיבוץ' : 'הוספת שיבוץ', `<form class="dialog-form">
    <p class="meta">${dateAndTime(selectedWeek, day, type)}</p>
    <label>שם המתנדב או המתנדבת<input class="field" name="name" value="${esc(slot?.name)}" required maxlength="40" autofocus></label>
    <label>סטטוס<select class="field" name="status">${slot ? options.join('') : options.reverse().join('')}</select></label>
    <div class="actions"><button class="btn primary">שמירת שיבוץ</button>
    ${slot ? action('remove-slot', 'הסרת שיבוץ', 'btn danger', `data-id="${slot.id}"`) : ''}</div>
  </form>`);
  if (!slot) dialog.querySelector('select').value = 'waiting';
  dialog.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = form.get('name').trim();
    const status = form.get('status');
    if (!name) return announce('יש להזין שם למשתתף.');
    update(data => {
      const live = slotsFor(data, selectedWeek, type, day);
      if (live.some(a => a.id !== slot?.id && a.name === name && a.status !== 'cancelled')) throw new Error('כבר קיים שיבוץ בשם הזה.');
      if (slot) {
        const found = live.find(a => a.id === slot.id);
        if (!found) throw new Error('השיבוץ כבר הוסר.');
        Object.assign(found, { name, status });
      } else {
        if (live.length >= capacity(type)) throw new Error('המשמרת כבר מלאה.');
        data.assignments.push({ id: uuid(), week: selectedWeek, type, day, name, status });
      }
    }, 'השיבוץ נשמר');
  });
}
function manualAssignment(id) {
  const slot = state.assignments.find(a => a.id === id);
  if (!slot) return;
  openDialog('שיבוץ ידני למשמרת פנויה', `<p class="meta">${dateAndTime(slot.week, slot.day, slot.type)} · מתנדבים זמינים</p>
    <div class="actions confirmation-actions">${['נועה', 'יונתן'].map((name, i) => action('assign-name', 'שיבוץ ' + name, i === 0 ? 'btn primary' : 'btn', `data-id="${id}" data-name="${name}"`)).join('')}
    ${action('close-dialog', 'ביטול')}</div>`);
}
function showEvent(button) {
  const event = publishedEvent(Number(button.dataset.week));
  if (!event) return;
  openDialog(esc(event.name), `<div class="warn-box"><p>${fullDate(event.week, event.day)} · ${number(esc(event.time))}</p>
    ${event.id === planting.id ? `<p>22 משתתפים צפויים</p><p><b>${toolStatus()}</b></p>` : ''}</div>
    <div class="actions confirmation-actions">${event.id === planting.id ? '<a class="btn primary" href="#data">לנתוני הגינה</a>' : ''}${action('close-dialog', 'סגירה')}</div>`);
}
async function changeAttendance(id, status) {
  const saved = await update(data => {
    const found = data.assignments.find(a => a.id === id && a.name === volunteer && ['waiting', 'yes'].includes(a.status));
    if (!found) throw new Error('המשמרת עודכנה. אפשר לבדוק את לוח המשמרות.');
    found.status = status;
  }, status === 'yes' ? 'ההגעה אושרה' : 'המשמרת בוטלה ונפתחה להחלפה');
  if (saved && status === 'yes' && route === 'shifts') {
    checklistId = id;
    const shift = state.assignments.find(a => a.id === id);
    openDialog('תודה ענבל, אישרת הגעה', `<p>${dateAndTime(shift.week, shift.day, shift.type)}. גיא רואה שאישרת הגעה.</p>
      <div class="actions confirmation-actions"><a href="#checklist" class="btn primary full">לצ׳קליסט של המשמרת</a>${action('close-dialog', 'סגירה', 'btn full')}</div>`, 'sheet');
  }
}
function cover(id) {
  update(data => {
    const found = data.assignments.find(a => a.id === id && a.status === 'cancelled' && a.name !== volunteer);
    if (!found) throw new Error('המשמרת כבר נתפסה.');
    if (slotsFor(data, found.week, found.type, found.day).some(a => a.name === volunteer && a.status !== 'cancelled')) throw new Error('את כבר משובצת למשמרת הזו.');
    Object.assign(found, { name: volunteer, status: 'yes' });
    checklistId = id;
  }, 'נרשמת כמחליפה. לוח השיבוץ עודכן.');
}
function signup(button) {
  const { week: w, day, type } = button.dataset;
  update(data => {
    const assigned = slotsFor(data, Number(w), type, Number(day));
    if (!registrationOpen(data, Number(w)) || !slotEnabled(data, Number(w), type) || assigned.length >= capacity(type)) throw new Error('המשמרת כבר אינה זמינה.');
    if (assigned.some(a => a.name === volunteer)) throw new Error('את כבר משובצת למשמרת הזו.');
    data.assignments.push({ id: uuid(), week: Number(w), day: Number(day), type, name: volunteer, status: 'yes' });
  }, 'ההרשמה למשמרת נשמרה');
}
function greenHandsBadge() {
  const completed = state.reports.filter(report => report.name === volunteer && /\.12$/.test(report.date)).length;
  return completed >= 4 ? `<div class="green-hands"><b>קיבלת תג: ידיים ירוקות</b><small>${completed} משמרות בחודש אחד. תודה ענבל!</small></div>` : '';
}
async function finishChecklist() {
  const shift = shiftChecklist();
  if (!shift) return;
  checklistId = shift.id;
  const progress = progressFor(shift);
  if (!required.every(item => progress.checks.includes(item.id))) return;
  const saved = await update(data => {
    if (data.checklists[shift.id]) throw new Error('הדיווח למשמרת הזו כבר הוגש.');
    const assignment = data.assignments.find(a => a.id === shift.id && a.name === shift.name && a.type === shift.type);
    if (!assignment || assignment.status === 'cancelled') throw new Error('השיבוץ השתנה. יש לבדוק את לוח המשמרות.');
    const tasks = structuredClone(data.templates[shift.type]);
    const checks = [...tasks, ...required].filter(item => progress.checks.includes(item.id)).map(item => item.id);
    const report = { id: uuid(), name: shift.name, date: fullDate(shift.week, shift.day), type: shift.type,
      tasks, checks, note: progress.note.trim(), tools: [...progress.tools], time: demoTime(), status: 'new' };
    data.reports.unshift(report);
    data.checklists[shift.id] = report.id;
    assignment.status = 'done';
    selectedReport = report.id;
    reportsPage = 1;
  });
  if (saved && route === 'checklist') openDialog('המשמרת הסתיימה', `<p>הדיווח נשלח לגיא, כולל הכלים שהוחזרו למחסן.</p>
    ${greenHandsBadge()}<div class="confirmation-actions"><a href="#shifts" class="btn primary full">חזרה למשמרות שלי</a></div>`, 'sheet');
}
function startTaskDrag(handle, pointerId) {
  const row = handle.closest('[data-task]');
  const list = row.parentElement;
  const rows = [...list.children];
  const index = rows.indexOf(row);
  const offset = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
  taskDrag = { handle, row, list, rows, index, target: index, offset, pointerId };
  return taskDrag;
}
function previewTaskDrop(drag, target) {
  if (target === drag.target) return;
  drag.rows[drag.target].classList.remove('drop-before', 'drop-after');
  drag.target = target;
  if (target !== drag.index) drag.rows[target].classList.add(target < drag.index ? 'drop-before' : 'drop-after');
  if (drag.pointerId === undefined) {
    app.querySelector('#task-sort-status').textContent = `מיקום ${target + 1} מתוך ${drag.rows.length}`;
  }
}
function trackTaskPointer(drag) {
  const list = drag.list.getBoundingClientRect();
  const rowHeight = drag.row.offsetHeight;
  const pointerTop = drag.y - list.top - drag.gripOffset;
  const top = Math.max(0, Math.min(list.height - rowHeight, pointerTop));
  drag.row.style.transform = `translateY(${top - drag.offset}px)`;
  const mid = list.top + pointerTop + rowHeight / 2;
  const target = drag.rows.filter(row => {
    if (row === drag.row) return false;
    const center = row.getBoundingClientRect().top + row.offsetHeight / 2;
    return pointerTop > drag.offset ? center <= mid : center < mid;
  }).length;
  previewTaskDrop(drag, target);

  const edge = 64;
  const bottom = window.innerHeight - edge;
  const speed = drag.y < edge && list.top < 0 ? -Math.min(16, (edge - drag.y) / 3)
    : drag.y > bottom && list.bottom > window.innerHeight ? Math.min(16, (drag.y - bottom) / 3) : 0;
  if (speed) {
    const scroll = window.scrollY;
    window.scrollBy(0, speed);
    if (window.scrollY !== scroll) drag.frame = requestAnimationFrame(() => trackTaskPointer(drag));
  }
}
function finishTaskDrag(commit) {
  if (!taskDrag) return;
  const { handle, row, rows, index, target, pointerId, frame } = taskDrag;
  taskDrag = null;
  cancelAnimationFrame(frame);
  if (pointerId !== undefined && handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
  handle.setAttribute('aria-pressed', 'false');
  row.classList.remove('task-grabbed', 'task-moving');
  row.style.removeProperty('transform');
  rows[target].classList.remove('drop-before', 'drop-after');
  if (!commit || target === index) return;

  const items = draft();
  const [item] = items.splice(index, 1);
  items.splice(target, 0, item);
  render();
  app.querySelector(`[data-task="${CSS.escape(item.id)}"] [data-drag-task]`).focus({ preventScroll: pointerId !== undefined });
  app.querySelector('#task-sort-status').textContent = `המשימה הועברה למיקום ${target + 1} מתוך ${items.length}`;
}
function addPlant() {
  let saved = false;
  openDialog('הוספת פריט', `<form class="dialog-form"><label>שם השתיל<input class="field" name="plant" maxlength="60" required autofocus></label>
    <div class="actions"><button class="btn primary">הוספה</button>${action('close-dialog', 'ביטול')}</div></form>`);
  dialog.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    if (saved) return;
    const name = new FormData(e.currentTarget).get('plant').trim();
    if (!name) return announce('יש להזין שם לשתיל.');
    if (currentRound().plants.some(plant => plant.name === name)) return announce('השתיל הזה כבר מופיע בטופס.');
    saved = true;
    const id = uuid();
    currentRound().plants.push({ id, name, count: 1 });
    dialog.close();
    render();
    app.querySelector(`[data-counter="${id}"]`).focus();
  });
}
async function uploadPhoto(file) {
  if (!file) return;
  const source = URL.createObjectURL(file);
  const draft = currentRound();
  photoPending = true;
  render();
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const ratio = Math.min(1, 800 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * ratio));
    canvas.height = Math.max(1, Math.round(image.height * ratio));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    draft.photo = canvas.toDataURL('image/jpeg', .78);
  } catch {
    announce('לא ניתן לפתוח את התמונה הזו. אפשר לבחור קובץ אחר.');
  } finally {
    URL.revokeObjectURL(source);
    photoPending = false;
    render();
  }
}
async function saveRound() {
  if (roundSaving || photoPending) return;
  const content = currentRound();
  const meter = parseQuantity(content.meter);
  if (!Number.isFinite(meter)) return announce('יש להזין קריאת מונה תקינה.');
  roundSaving = true;
  const plants = content.plants.map(({ name, count }) => ({ name, count }));
  const record = {
    id: uuid(), meter, plants, compost: content.compost, outgoing: content.outgoing, photo: content.photo,
    date: '15.12', time: demoTime(),
  };
  const saved = await update(data => {
    const isSample = data.rounds.at(-1).id === 'round-0';
    const minimum = isSample ? 1241 : data.rounds.at(-1).meter;
    if (meter < minimum) throw new Error('הקריאה נמוכה מקריאת המונה האחרונה.');
    if (isSample) data.rounds.pop();
    data.rounds.push(record);
    roundDraft = null;
  });
  if (!saved) roundDraft = content;
  roundSaving = false;
  if (saved && route === 'round') openDialog('הנתונים נשמרו', `<p>מונה המים והשתילים נשמרו. הנתונים המעודכנים מופיעים בנתוני הגינה במחשב.</p>
    <div class="confirmation-actions"><a href="#data" class="btn primary full">לנתוני הגינה</a>${action('close-dialog', 'סגירה', 'btn full')}</div>`, 'sheet');
}
const actions = {
  week: b => { week = Math.max(0, week + Number(b.dataset.delta)); render(); },
  'open-week': startWeekWizard,
  'wizard-back': () => {
    if (weekDraft.step === 2) {
      const form = dialog.querySelector('#week-wizard');
      weekDraft.closesAt = form.elements['closes-at'].value;
      weekDraft.reminders = new FormData(form).getAll('reminders');
    }
    weekDraft.step--;
    showWeekStep();
  },
  slot: slotDialog,
  manual: b => manualAssignment(b.dataset.id),
  'assign-name': b => update(data => {
    const slot = data.assignments.find(a => a.id === b.dataset.id && a.status === 'cancelled');
    if (!slot) throw new Error('המשמרת כבר שובצה.');
    Object.assign(slot, { name: b.dataset.name, status: 'waiting' });
  }, 'המחליף שובץ וממתין לאישור הגעה'),
  'remove-slot': b => {
    const id = b.dataset.id;
    dialog.close();
    confirmDialog('הסרת שיבוץ', 'להסיר את השיבוץ מהלוח השבועי?', 'הסרת שיבוץ', () => {
      update(data => { data.assignments = data.assignments.filter(a => a.id !== id); }, 'השיבוץ הוסר');
    });
  },
  event: showEvent,
  'close-dialog': () => dialog.close(),
  'report-page': b => {
    reportsPage = Number(b.dataset.page);
    selectedReport = null;
    render();
    app.querySelector(`[data-action="report-page"][aria-current="page"]`)?.focus();
  },
  report: b => {
    selectedReport = selectedReport === b.dataset.id ? null : b.dataset.id;
    render();
    app.querySelector(`[data-action="report"][data-id="${b.dataset.id}"]`).focus();
  },
  resolve: b => update(data => {
    const report = data.reports.find(r => r.id === b.dataset.id);
    if (report) report.status = b.dataset.value;
  }, b.dataset.value === 'repair' ? 'הדיווח הועבר לתיקון' : 'הדיווח סומן כטופל'),
  'discard-garden': () => {
    gardenDraft = {};
    render();
    app.querySelector('[data-action="discard-garden"]').focus();
  },
  photo: b => {
    const photo = state.rounds.find(r => r.id === b.dataset.id)?.photo;
    if (photo) openDialog('צילום מהגינה', `<img class="dialog-photo" src="${esc(photo)}" alt="צילום מסיבוב בגינה">`);
  },
  'template-type': b => { templateType = b.dataset.value; render(); app.querySelector(`[data-action="template-type"][data-value="${templateType}"]`).focus(); },
  'add-task': () => {
    const id = uuid();
    draft().push({ id, text: '' });
    render();
    app.querySelector(`[data-template-input="${id}"]`).focus();
  },
  'remove-task': b => {
    const items = draft();
    const index = items.findIndex(item => item.id === b.dataset.id);
    if (index >= 0) items.splice(index, 1);
    render();
    (app.querySelectorAll('[data-template-input]')[Math.max(0, index - 1)] || app.querySelector('[data-action="add-task"]')).focus();
  },
  'save-template': () => {
    const type = templateType;
    const items = draft().map(item => ({ ...item, text: item.text.trim() }));
    if (items.some(item => !item.text)) return announce('יש למלא את המשימות הריקות או להסיר אותן.');
    update(data => { data.templates[type] = items; delete templateDrafts[type]; }, 'הצ׳קליסט נשמר ויופיע בטלפון');
  },
  confirm: b => changeAttendance(b.dataset.id, 'yes'),
  decline: b => confirmDialog('ביטול הגעה למשמרת', 'לפתוח את המקום למתנדב או מתנדבת אחרים?', 'ביטול הגעה', () => changeAttendance(b.dataset.id, 'cancelled')),
  cover: b => cover(b.dataset.id),
  'event-rsvp': b => update(data => {
    const id = b.dataset.id;
    if (id === planting.id) data.eventAttendance = true;
    else if (!data.joinedEvents.includes(id)) data.joinedEvents.push(id);
  }, 'ההרשמה לאירוע נשמרה'),
  'onboarding-step': b => showOnboardingStep(Number(b.dataset.step)),
  'finish-onboarding': async () => {
    if (await update(data => { data.hasSeenOnboarding = true; })) location.hash = 'shifts';
  },
  signup,
  finish: finishChecklist,
  'return-tool': b => {
    const current = progressFor(shiftChecklist());
    const tool = returnedTools[Number(b.dataset.value)];
    const none = returnedTools.at(-1);
    if (current.tools.includes(tool)) current.tools = current.tools.filter(name => name !== tool);
    else current.tools = tool === none ? [none] : [...current.tools.filter(name => name !== none), tool];
    current.checks = current.checks.filter(id => id !== 'tools');
    if (current.tools.length) current.checks.push('tools');
    render();
    app.querySelector(`[data-action="return-tool"][data-value="${b.dataset.value}"]`).focus({ preventScroll: true });
  },
  'add-plant': addPlant,
  counter: b => {
    const input = app.querySelector(`[data-counter="${b.dataset.id}"]`);
    input.value = Math.min(9999, Math.max(0, (Number(input.value) || 0) + Number(b.dataset.delta)));
    updateCounter(input);
  },
  'remove-photo': () => { currentRound().photo = ''; render(); },
};
function updateCounter(input) {
  const id = input.dataset.counter;
  const count = Math.min(9999, Math.max(0, Math.trunc(Number(input.value) || 0)));
  const draft = currentRound();
  if (id === 'compost' || id === 'outgoing') draft[id] = count;
  else draft.plants.find(plant => plant.id === id).count = count;
}

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (button) actions[button.dataset.action]?.(button);
  const picker = app.querySelector('.role[open]');
  if (picker && (!event.target.closest('.role') || event.target.closest('.role-menu a'))) picker.open = false;
  if (event.target.closest('[data-reset-reports]')) {
    event.preventDefault();
    selectedReport = null;
    reportsPage = 1;
    render();
    app.querySelector('h1').setAttribute('tabindex', '-1');
    app.querySelector('h1').focus();
  }
  if (event.target.closest('[data-show-calendar-event]')) {
    week = 0;
    focusPlanting = true;
  }
  if (event.target.closest('.role-menu a[href="#onboarding"]')) {
    if (route === 'onboarding') showOnboardingStep(0);
    else onboardingStep = 0;
  }
  if (event.target.closest('a[href="#main"]')) {
    event.preventDefault();
    document.querySelector('#main').focus();
  }
});
app.addEventListener('input', event => {
  const input = event.target;
  if (input.dataset.garden) {
    input.setCustomValidity('');
    gardenDraft[input.dataset.garden] = input.value;
    refreshGardenPreview();
  }
  if (input.dataset.templateInput) draft().find(item => item.id === input.dataset.templateInput).text = input.value;
  if (input.hasAttribute('data-check-note')) progressFor(shiftChecklist()).note = input.value;
  if (input.dataset.counter) updateCounter(input);
  if (input.name === 'meter') {
    currentRound().meter = input.value;
    const difference = app.querySelector('#difference');
    const previous = Number(difference.dataset.previous);
    const current = parseQuantity(input.value);
    difference.textContent = `קריאה קודמת ${fmt(previous)} · הפרש ${input.value && Number.isFinite(current) ? fmt(current - previous) : '—'} מ״ק`;
  }
});
app.addEventListener('change', event => {
  const input = event.target;
  if (input.id === 'photo-input') uploadPhoto(input.files[0]);
  if (input.dataset.check) {
    const progress = progressFor(shiftChecklist());
    progress.checks = progress.checks.filter(id => id !== input.dataset.check);
    if (input.checked) progress.checks.push(input.dataset.check);
    render();
    app.querySelector(`[data-check="${input.dataset.check}"]`).focus({ preventScroll: true });
  }
});
app.addEventListener('submit', event => {
  if (event.target.id === 'round-form') {
    event.preventDefault();
    saveRound();
  }
  if (event.target.id === 'garden-form') {
    event.preventDefault();
    saveGardenData(event.target);
  }
});
dialog.addEventListener('change', event => {
  if (event.target.name !== 'add-event') return;
  const fields = dialog.querySelector('.wizard-event');
  fields.hidden = fields.disabled = !event.target.checked;
});
dialog.addEventListener('submit', event => {
  if (event.target.id !== 'week-wizard') return;
  event.preventDefault();
  advanceWeekWizard(event.target);
});
app.addEventListener('touchstart', event => {
  if (event.target.closest('.intro-example') && event.touches.length === 1) {
    const { clientX, clientY } = event.touches[0];
    onboardingTouch = { clientX, clientY };
  }
}, { passive: true });
app.addEventListener('touchend', event => {
  if (!onboardingTouch) return;
  const { clientX, clientY } = event.changedTouches[0];
  const x = clientX - onboardingTouch.clientX;
  const y = clientY - onboardingTouch.clientY;
  onboardingTouch = null;
  if (route === 'onboarding' && Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) showOnboardingStep(onboardingStep + (x > 0 ? 1 : -1));
}, { passive: true });
app.addEventListener('touchcancel', () => {
  onboardingTouch = null;
});
app.addEventListener('pointerdown', event => {
  const handle = event.target.closest('[data-drag-task]');
  if (taskDrag && taskDrag.pointerId === undefined) finishTaskDrag(false);
  if (!handle || handle.disabled || taskDrag || !event.isPrimary || event.button !== 0) return;
  const drag = startTaskDrag(handle, event.pointerId);
  drag.startY = event.clientY;
  drag.gripOffset = event.clientY - drag.row.getBoundingClientRect().top;
  handle.setPointerCapture(event.pointerId);
});
app.addEventListener('pointermove', event => {
  const drag = taskDrag;
  if (drag?.pointerId !== event.pointerId) return;
  if (!drag.row.classList.contains('task-moving')) {
    if (Math.abs(event.clientY - drag.startY) < 4) return;
    drag.row.classList.add('task-moving');
    drag.handle.setAttribute('aria-pressed', 'true');
  }
  drag.y = event.clientY;
  cancelAnimationFrame(drag.frame);
  trackTaskPointer(drag);
});
app.addEventListener('pointerup', event => {
  if (taskDrag?.pointerId === event.pointerId) finishTaskDrag(true);
});
for (const eventName of ['pointercancel', 'lostpointercapture']) {
  app.addEventListener(eventName, event => {
    if (taskDrag?.pointerId === event.pointerId) finishTaskDrag(false);
  });
}
app.addEventListener('keydown', event => {
  if (event.key === 'Escape' && taskDrag) {
    event.preventDefault();
    finishTaskDrag(false);
    return;
  }
  const handle = event.target.closest('[data-drag-task]');
  if (!handle || handle.disabled || taskDrag?.pointerId !== undefined) return;
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    if (event.repeat) return;
    if (taskDrag) finishTaskDrag(true);
    else {
      const drag = startTaskDrag(handle);
      drag.row.classList.add('task-grabbed');
      handle.setAttribute('aria-pressed', 'true');
      app.querySelector('#task-sort-status').textContent = `המשימה נבחרה. מיקום ${drag.index + 1} מתוך ${drag.rows.length}`;
    }
  } else if (taskDrag && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
    event.preventDefault();
    const offset = event.key === 'ArrowUp' ? -1 : 1;
    previewTaskDrop(taskDrag, Math.min(taskDrag.rows.length - 1, Math.max(0, taskDrag.target + offset)));
  }
});
app.addEventListener('focusout', event => {
  if (taskDrag?.handle === event.target && taskDrag.pointerId === undefined) finishTaskDrag(false);
});
window.addEventListener('hashchange', () => {
  route = routeFromUrl();
  if (dialog.open) dialog.close();
  render();
  document.querySelector('#main').focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (route === 'schedule' && focusPlanting) {
    focusPlanting = false;
    document.querySelector('#event-planting')?.focus();
  }
});
window.addEventListener('storage', event => {
  if (event.key !== key) return;
  state = readState();
  if (!app.contains(document.activeElement) || !document.activeElement.matches('input, textarea, select')) render();
});
render();
