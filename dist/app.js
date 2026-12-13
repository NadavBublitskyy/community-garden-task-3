import { days, statuses, shiftTypes, required, returnedTools, inventory, months, initial, shortDate, fullDate, openSlot, capacity } from './data.js';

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
};
const roles = [
  ['schedule', 'גיא · מחשב'], ['round', 'גיא · טלפון'], ['reminder', 'ענבל והנערים · טלפון'],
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
const title = (heading, sub, buttons = '') => `<header class="page-head"><div><h1>${heading}</h1><p class="meta">${sub}</p></div>${buttons ? `<div class="actions">${buttons}</div>` : ''}</header>`;
const phoneTitle = (heading, sub) => `<header class="phone-title"><h1>${heading}</h1><p class="meta">${sub}</p></header>`;
const dateAndTime = (week, day, type) => `${fullDate(week, day)} · ${number(shiftTypes[type].time)}`;
const brand = (sub = '') => `<div class="brand"><img src="./garden.svg" alt="" width="42" height="42"><div><strong>הגינה הקהילתית</strong>${sub ? `<small>${sub}</small>` : ''}</div></div>`;

function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return saved ? { ...structuredClone(initial), ...saved } : structuredClone(initial);
  } catch {
    return structuredClone(initial);
  }
}
let state = readState();
let route = routeFromUrl();
let week = 0;
let filter = 'all';
let selectedReport = 'report-0';
let templateType = 'am';
let checklistId;
const templateDrafts = {};
let roundDraft = null;
let photoPending = false;
let roundSaving = false;
let toastTimer;
let taskDrag;

function routeFromUrl() {
  const hash = location.hash.slice(1);
  return Object.hasOwn(routes, hash) ? hash : (matchMedia('(max-width: 600px)').matches ? 'shifts' : 'schedule');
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
  const active = desktop.includes(route) ? 'schedule' : route === 'round' ? 'round' : 'reminder';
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
    ${['round', 'reminder'].includes(route) ? '' : `<nav class="mobile-nav" aria-label="תפריט המשמרת">${navLink('shifts')}${navLink('checklist')}</nav>`}
  </div>`;
}

function slotsFor(data, weekIndex, type, day) {
  return data.assignments.filter(a => a.week === weekIndex && a.type === type && a.day === day);
}
function eventName() { return 'יום שתילה עם הגן'; }
const eventDate = 'חמישי 17.12';
const eventTime = '10:00–12:00';
function schedule() {
  const isCurrent = week === 0;
  const urgent = state.assignments.find(a => a.week === week && a.status === 'cancelled');
  const nextOpened = state.openWeeks.includes(week + 1);
  const prev = week ? action('week', 'שבוע קודם', 'btn', 'data-delta="-1"') : '';
  const next = action('week', 'שבוע הבא', 'btn', 'data-delta="1"');
  const open = nextOpened ? '' : action('open-week', 'פתיחת השיבוצים לשבוע הבא', 'btn primary');
  const dateRange = 'שבוע ' + number(shortDate(week, 0) + '–' + shortDate(week, 4));
  const dayHead = days.map((day, i) => `<th scope="col" class="${isCurrent && i === 2 ? 'today' : ''}"><span class="day-head">${day} <small>${number(shortDate(week, i))}</small>${isCurrent && i === 2 ? '<span class="today-label">היום</span>' : ''}</span></th>`);
  const row = type => `<tr><th scope="row" class="row-name">${shiftTypes[type].group}</th>${days.map((_, day) => {
    const slots = slotsFor(state, week, type, day);
    const todayClass = isCurrent && day === 2 ? 'today' : '';
    if (!openSlot(type, day) && !slots.length) return `<td class="${todayClass}"><span class="empty-cell">—</span></td>`;
    const items = slots.map(s => {
      const [label, description] = statuses[s.status];
      return action('slot', `<span class="dot ${s.status}"></span><b>${esc(s.name)}</b><small>${label}</small>`,
        'slot ' + s.status, `data-id="${s.id}" aria-label="${esc(s.name)} · ${description} · ${days[day]}"`);
    }).join('');
    const space = slots.length < capacity(type)
      ? action('slot', '+ מקום פנוי', 'slot empty', `data-type="${type}" data-day="${day}" aria-label="הוספת שיבוץ · ${days[day]} · ${shiftTypes[type].name}"`) : '';
    return `<td class="${todayClass}"><div class="meta cell-time">${number(shiftTypes[type].time)}</div>${items}${space}</td>`;
  }).join('')}</tr>`;
  const eventRow = `<tr><th scope="row" class="row-name">אירועים מיוחדים</th>${days.map((_, i) => `<td class="${isCurrent && i === 2 ? 'today' : ''}">${isCurrent && i === 4
    ? action('event', `<b>${eventName()}</b><small>${number(eventTime)} · 22 משתתפים</small><small>${toolStatus()}</small>`, 'slot event-mini') : '<span class="empty-cell">—</span>'}</td>`).join('')}</tr>`;
  return `${title('לוח השיבוץ השבועי', dateRange + ' · ' + (isCurrent ? 'השבוע הנוכחי' : state.openWeeks.includes(week) ? 'פתוח להרשמה' : 'טרם נפתח להרשמה'), open + prev + next)}
    ${urgent ? `<section class="alert-banner" aria-label="משמרת שמחפשת מחליף"><p><b>משמרת בוטלה ואין לה מחליף.</b> ${dateAndTime(week, urgent.day, urgent.type)} · ${esc(urgent.name)} ביטל.</p>${action('manual', 'שיבוץ ידני', 'btn danger', `data-id="${urgent.id}"`)}</section>` : ''}
    <div class="calendar-wrap" tabindex="0" role="region" aria-label="לוח שבועי, ניתן לגלול לרוחב">
      <table class="calendar" aria-label="לוח השיבוץ"><thead><tr><th scope="col" class="row-name">סוג משמרת</th>${dayHead.join('')}</tr></thead>
      <tbody>${row('pm')}${row('am')}${eventRow}</tbody></table>
    </div>
    <div class="legend meta"><span>מקרא</span>${Object.entries(statuses).map(([name, [, label]]) => `<span><i class="dot ${name}"></i>${label}</span>`).join('')}</div>`;
}

function reports() {
  const all = [...state.reports].sort((a, b) => Number(Boolean(b.note)) - Number(Boolean(a.note)));
  const noted = all.filter(r => r.note).length;
  const visible = all.filter(r => filter === 'all' || Boolean(r.note) === (filter === 'note'));
  const filters = [['all', 'הכול', all.length], ['note', 'עם הערה', noted], ['ok', 'תקין', all.length - noted]];
  const rows = visible.map(r => {
    const expanded = r.id === selectedReport;
    return `<article class="report-item ${r.note && expanded ? 'with-note' : ''}">
      ${action('report', `<div><b>${esc(r.name)}</b><small>${shiftTypes[r.type].name}</small></div><span class="report-date meta">${esc(r.date)} · ${number(shiftTypes[r.type].time)}</span>
        <span class="badge ${r.note ? 'note' : ''}">${r.note ? 'עם הערה' : 'הכול תקין'}</span>${icon('chevron')}`,
        'report-row', `data-id="${r.id}" aria-expanded="${expanded}" aria-controls="details-${r.id}"`)}
      <div id="details-${r.id}" ${expanded ? '' : 'hidden'}>${expanded ? reportDetails(r) : ''}</div>
    </article>`;
  });
  return `${title('דיווחי המשמרות', 'הצ׳קליסטים שהוגשו בסוף המשמרת')}
    <div class="tabs" aria-label="סינון דיווחים">${filters.map(([value, label, count]) => action('filter', `${label} (${count})`, '', `data-value="${value}" aria-pressed="${value === filter}"`)).join('')}</div>
    <section class="panel report-list" aria-label="רשימת דיווחים">${rows.join('') || '<p class="meta empty-message">אין דיווחים בסינון הזה.</p>'}</section>`;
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
    <details><summary>פירוט המשימות</summary>${checks(r.tasks)}</details>
    ${r.note ? `<div class="warn-box"><b>הערה מ${esc(r.name)}</b><p>${esc(r.note)}</p></div>` : ''}
    ${r.status !== 'new'
      ? `<div class="success">${icon('check')}${r.status === 'repair' ? 'הועבר לתיקון' : 'סומן כטופל'}</div>`
      : `<div class="actions">${action('resolve', 'סימון כטופל', 'btn primary', `data-id="${r.id}" data-value="done"`)}${r.note ? action('resolve', 'העברה לתיקון', 'btn', `data-id="${r.id}" data-value="repair"`) : ''}</div>`}
  </section>`;
}

function toolStatus() { return state.toolsOrdered ? 'הוזמנו 7 כלי שתילה' : 'חסרים 7 כלי שתילה'; }
function tables(headers, rows) {
  return `<table class="data-table"><thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function gardenData() {
  const latest = state.rounds.at(-1);
  const water = Math.max(0, Math.round((latest.meter - 1237) * 10) / 10);
  const plants = state.rounds.flatMap(r => r.plants).reduce((sum, plant) => sum + plant.count, 0);
  const compost = state.rounds.reduce((sum, round) => sum + round.compost, 0);
  const outgoing = state.rounds.reduce((sum, round) => sum + round.outgoing, 0);
  const bars = [...months, ['דצמבר', water, plants, compost, outgoing]];
  const peak = Math.max(...bars.map(([, value]) => value), 1);
  const entries = [...state.rounds].reverse().flatMap(r => [
    ...r.plants.filter(p => p.count).map(p => [r.date, esc(p.name), number('+' + p.count)]),
    ...(r.outgoing ? [[r.date, 'שתילים שיצאו', number('−' + r.outgoing)]] : []),
    ...(r.compost ? [[r.date, 'קומפוסט', number('−' + r.compost) + (r.compost === 1 ? ' שק' : ' שקים')]] : []),
    ...(r.photo ? [[r.date, 'צילום מהגינה', action('photo', 'הצגה', 'plain', `data-id="${r.id}"`)]] : []),
  ]);
  return `${title('נתוני הגינה', `מתעדכן מהדיווח בסיבוב בגינה · עדכון אחרון ${latest.date} ב־${number(latest.time)}`)}
    <div class="split data-grid">
      <section class="panel monthly"><h2>כניסות ויציאות לפי חודש</h2>
        ${tables(['חודש', 'מים (מ״ק)', 'שתילים נכנסו', 'שקי אדמה וקומפוסט', 'שתילים יצאו'], bars.map(([month, ...values], i) => [month + (i === bars.length - 1 ? ' (עד ' + latest.date + ')' : ''), ...values.map(value => number(fmt(value)))]))}
      </section>
      <section class="panel"><h2>צריכת מים לפי חודש (מ״ק)</h2>
        <div class="chart" role="list" aria-label="צריכת מים חודשית במטרים מעוקבים">
        ${bars.map(([month, value], i) => `<div class="bar-column" role="listitem"><small>${number(fmt(value))}</small><div class="bar ${i === bars.length - 1 ? 'current' : ''}" style="--bar:${Math.max(2, value / peak * 72)}%"></div><small>${month}</small></div>`).join('')}</div>
      </section>
      <section class="panel inventory"><h2>מלאי הכלים במחסן</h2>${tables(['כלי', 'סה״כ', 'במחסן', 'מחוץ למחסן'], inventory)}</section>
      <section class="panel warn-box event-details"><small>אירוע מיוחד מתקרב</small><h2>${eventName()}</h2><p>${eventDate} · ${number(eventTime)} · 22 משתתפים צפויים</p>
        ${tables(['כלי', 'נדרש', 'יש במחסן', 'חסר'], [['כפות שתילה', 15, 8, 7], ['כפפות (זוגות)', 15, 20, 0], ['מזלפים', 4, 5, 0]])}
        <div class="actions"><strong>${toolStatus()}</strong>${state.toolsOrdered ? '' : action('tools', 'הזמנת 7 כלים', 'btn primary')}</div>
      </section>
      <section class="panel monthly"><h2>פירוט הדיווחים של החודש</h2>${tables(['תאריך', 'פריט', 'כמות'], entries)}</section>
    </div>`;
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
  for (const w of state.openWeeks.filter(w => w > 0).sort((a, b) => a - b)) {
    for (const [type, day] of [['am', 0], ['am', 1], ['pm', 3], ['am', 4]]) openings.push([w, type, day]);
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
    <section><h2 class="section-label">אירועים מיוחדים</h2><div class="warn-box phone-event"><h3>${eventName()}</h3><p class="meta">${eventDate} · ${number(eventTime)} · 22 משתתפים</p><strong>${toolStatus()}${state.toolsOrdered ? '' : ' · אפשר להביא מהבית'}</strong>
    ${state.eventAttendance ? '<div class="success">' + icon('check') + ' נרשמת לאירוע</div>' : action('event-rsvp', 'אני מגיעה', 'btn full')}</div></section>`;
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
  if (!shift) return `${phoneTitle('הצ׳קליסט של המשמרת', '')}<p class="panel">אין משמרת זמינה לדיווח.</p><a href="#shifts" class="btn">למשמרות שלי</a>`;
  const heading = phoneTitle('הצ׳קליסט של המשמרת', dateAndTime(shift.week, shift.day, shift.type));
  if (state.checklists[shift.id]) {
    return `${heading}<div class="success">${icon('check')} המשמרת הסתיימה והדיווח נשלח לגיא.</div><a href="#shifts" class="btn">למשמרות שלי</a>`;
  }
  const items = state.templates[shift.type];
  const current = progressFor(shift);
  const checked = items.filter(t => current.checks.includes(t.id)).length;
  const missing = required.filter(t => !current.checks.includes(t.id));
  const row = item => `<label class="check"><input type="checkbox" data-check="${item.id}" ${current.checks.includes(item.id) ? 'checked' : ''}><span>${esc(item.text)}</span></label>`;
  return `${heading}
    <div><b class="progress-text" id="progress-text">${checked} מתוך ${items.length} משימות</b><progress max="${items.length || 1}" value="${items.length ? checked : 1}" aria-labelledby="progress-text"></progress></div>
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
    meter: String(last.meter), compost: baseline ? last.compost : 0,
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
  const delta = Number(form.meter.replace(',', '.')) - previous;
  const difference = Number.isFinite(delta) ? fmt(delta) : '—';
  const photo = form.photo
    ? `<div class="photo-preview"><img src="${esc(form.photo)}" alt="התמונה שצורפה">${action('remove-photo', 'הסרת תמונה', 'plain')}</div>`
    : `<label class="upload" for="photo-input">${icon('camera')} ${photoPending ? 'מכין את התמונה…' : 'צילום (לא חובה)'}</label>`;
  return `${phoneTitle('תיעוד בסיבוב בגינה', 'שלישי 15.12 · גיא')}
    <form class="round-form" id="round-form">
      <section class="panel"><h2><label for="meter">מונה המים</label></h2>
        <div class="meter"><input type="text" id="meter" name="meter" inputmode="decimal" pattern="[0-9]+([.,][0-9]+)?" value="${esc(form.meter)}" required><span class="meta">מ״ק</span></div>
        <small class="meta" id="difference" data-previous="${previous}">קריאה קודמת ${fmt(previous)} · הפרש ${difference} מ״ק</small>
      </section>
      <section class="panel"><h2>שתילים שהגיעו</h2>
        ${form.plants.map(p => `<div class="counter-row"><span>${esc(p.name)}</span>${counter(p.id, p.count, p.name)}</div>`).join('')}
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

const pages = { schedule, reports, data: gardenData, templates, shifts, checklist, round, reminder };
function render() {
  finishTaskDrag(false);
  const view = pages[route]();
  app.innerHTML = desktop.includes(route) ? desktopShell(view) : phoneShell(view);
  document.title = routes[route][0] + ' · הגינה הקהילתית';
}
function openDialog(heading, content, kind = '') {
  dialog.className = kind;
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${heading}</h2>${action('close-dialog', icon('close'), 'icon-btn', 'aria-label="סגירה"')}</div>${content}`;
  dialog.showModal();
}
function confirmDialog(heading, question, label, callback) {
  openDialog(heading, `<form class="dialog-form"><p>${question}</p><div class="actions"><button class="btn primary">${label}</button>${action('close-dialog', 'חזרה')}</div></form>`);
  const form = dialog.querySelector('form');
  form.addEventListener('submit', e => {
    e.preventDefault();
    callback();
  });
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
function showEvent() {
  openDialog(eventName(), `<div class="warn-box"><p>${eventDate} · ${number(eventTime)}</p>
    <p>22 משתתפים צפויים · 8 כפות שתילה במלאי</p><p><b>${toolStatus()}</b></p></div>
    <div class="actions" style="margin-top: 13px"><a class="btn primary" href="#data">לנתוני הגינה</a>${action('close-dialog', 'סגירה')}</div>`);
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
    if (!data.openWeeks.includes(Number(w)) || assigned.length >= capacity(type)) throw new Error('המשמרת כבר אינה זמינה.');
    if (assigned.some(a => a.name === volunteer)) throw new Error('את כבר משובצת למשמרת הזו.');
    data.assignments.push({ id: uuid(), week: Number(w), day: Number(day), type, name: volunteer, status: 'yes' });
  }, 'ההרשמה למשמרת נשמרה');
}
function finishChecklist() {
  const shift = shiftChecklist();
  if (!shift) return;
  checklistId = shift.id;
  const progress = progressFor(shift);
  if (!required.every(item => progress.checks.includes(item.id))) return;
  update(data => {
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
  }, 'הדיווח נשלח לגיא');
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
  const meter = Number(content.meter.replace(',', '.'));
  if (!Number.isFinite(meter) || !content.meter.trim()) return announce('יש להזין קריאת מונה תקינה.');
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
  }, 'הדיווח נשמר · נתוני הגינה עודכנו');
  if (!saved) roundDraft = content;
  roundSaving = false;
}
const actions = {
  week: b => { week = Math.max(0, week + Number(b.dataset.delta)); render(); },
  'open-week': () => confirmDialog('פתיחת שיבוץ לשבוע הבא', `לאפשר הרשמה לשבוע ${number(shortDate(week + 1, 0) + '–' + shortDate(week + 1, 4))}?`, 'פתיחת שיבוץ', () => {
    const next = week + 1;
    update(data => {
      if (!data.openWeeks.includes(next)) data.openWeeks.push(next);
      week = next;
    }, 'השיבוץ לשבוע הבא נפתח להרשמה');
  }),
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
  filter: b => { filter = b.dataset.value; render(); app.querySelector(`[data-action="filter"][data-value="${filter}"]`).focus(); },
  report: b => {
    selectedReport = selectedReport === b.dataset.id ? null : b.dataset.id;
    render();
    app.querySelector(`[data-action="report"][data-id="${b.dataset.id}"]`).focus();
  },
  resolve: b => update(data => {
    const report = data.reports.find(r => r.id === b.dataset.id);
    if (report) report.status = b.dataset.value;
  }, b.dataset.value === 'repair' ? 'הדיווח הועבר לתיקון' : 'הדיווח סומן כטופל'),
  tools: () => confirmDialog('הזמנת כלים', 'לרשום הזמנה של 7 כלים ליום השתילה?', 'רישום הזמנה', () => {
    update(data => { data.toolsOrdered = true; }, 'נרשמה הזמנה ל־7 כלים');
  }),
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
  'event-rsvp': () => update(data => { data.eventAttendance = true; }, 'ההרשמה ליום השתילה נשמרה'),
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
  if (event.target.closest('a[href="#main"]')) {
    event.preventDefault();
    document.querySelector('#main').focus();
  }
});
app.addEventListener('input', event => {
  const input = event.target;
  if (input.dataset.templateInput) draft().find(item => item.id === input.dataset.templateInput).text = input.value;
  if (input.hasAttribute('data-check-note')) progressFor(shiftChecklist()).note = input.value;
  if (input.dataset.counter) updateCounter(input);
  if (input.name === 'meter') {
    currentRound().meter = input.value;
    const difference = app.querySelector('#difference');
    const previous = Number(difference.dataset.previous);
    const current = Number(input.value.replace(',', '.'));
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
});
window.addEventListener('storage', event => {
  if (event.key !== key) return;
  state = readState();
  if (!app.contains(document.activeElement) || !document.activeElement.matches('input, textarea, select')) render();
});
render();
