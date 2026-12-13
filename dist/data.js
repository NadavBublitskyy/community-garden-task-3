export const days = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי'];
export const statuses = {
  yes: ['אישרה הגעה', 'אישור הגעה'],
  waiting: ['טרם אישר', 'ממתין לאישור הגעה'],
  cancelled: ['ביטל, אין מחליף', 'ביטל · אין מחליף'],
  done: ['הגיע, דיווח נשלח', 'דווח בסוף משמרת'],
};
export const shiftTypes = {
  pm: { name: 'משמרת אחר הצהריים', group: 'משמרות נערים', time: '16:00–18:00' },
  am: { name: 'משמרת בוקר', group: 'משמרות מתנדבים', time: '09:00–12:00' },
};
export const required = [
  { id: 'tools', text: 'אילו כלים החזרתי למחסן' },
  { id: 'water', text: 'סגרתי את ההשקיה הידנית' },
];
export const returnedTools = ['מזמרה', 'מזלף', 'כפות שתילה', '2 אתים', 'מגרפה אחת', 'לא השתמשתי בכלים'];
const afternoon = [
  { id: 'lettuce', text: 'להשקות את ערוגת החסה החדשה' },
  { id: 'weeds', text: 'לנכש עשבים בערוגות 3–4' },
  { id: 'drip', text: 'לבדוק את הטפטפות בעגבניות' },
  { id: 'compost', text: 'לאסוף פסולת ירוקה לקומפוסט' },
];
const morning = [
  { id: 'herbs', text: 'לנכש את ערוגת התבלינים' },
  { id: 'beds', text: 'להשקות את ערוגות 3 ו־4 החדשות' },
  { id: 'lock', text: 'לנעול את המחסן בסוף המשמרת' },
];
export const inventory = [
  ['אתים', 8, 8, 0], ['מגרפות', 6, 6, 0], ['מזמרות', 4, 3, 0],
  ['כפות שתילה', 8, 8, 0], ['כפפות (זוגות)', 20, 20, 0], ['מזלפים', 5, 5, 0],
];
export const months = [
  ['ספטמבר', 42, 40, 10, 25], ['אוקטובר', 36, 120, 16, 70], ['נובמבר', 24, 60, 8, 45],
];
const assignments = [
  [0, 'pm', 0, 'נועה', 'done'], [0, 'pm', 1, 'איתי', 'done'], [0, 'pm', 2, 'עומר', 'cancelled'],
  [0, 'pm', 3, 'שירה', 'yes'], [0, 'pm', 4, 'יונתן', 'waiting'],
  [0, 'am', 1, 'ענבל', 'done'], [0, 'am', 3, 'ענבל', 'waiting'],
].map(([week, type, day, name, status], i) => ({ id: 'slot-' + i, week, type, day, name, status }));
const reports = [
  ['איתי', 'שני 14.12', 'pm', 'מגרפה נשברה', 'הידית של המגרפה הגדולה נשברה באמצע העבודה. השארתי אותה ליד דלת המחסן.'],
  ['ענבל', 'שני 14.12', 'am'], ['נועה', 'ראשון 13.12', 'pm'],
  ['שירה', 'חמישי 10.12', 'pm'], ['ענבל', 'רביעי 09.12', 'am'], ['יונתן', 'רביעי 09.12', 'pm'],
  ['נועה', 'שלישי 08.12', 'pm'], ['עומר', 'שני 07.12', 'pm'], ['שירה', 'ראשון 06.12', 'pm'],
  ['איתי', 'חמישי 03.12', 'pm'], ['ענבל', 'חמישי 03.12', 'am'], ['יונתן', 'רביעי 02.12', 'pm'],
  ['עומר', 'שלישי 01.12', 'pm'], ['נועה', 'שני 30.11', 'pm'], ['שירה', 'ראשון 29.11', 'pm'],
  ['איתי', 'חמישי 26.11', 'pm'], ['יונתן', 'רביעי 25.11', 'pm'],
].map(([name, date, type, subject, note], i) => ({
  id: 'report-' + i, name, date, type, subject, note, tasks: type === 'pm' ? afternoon : morning,
  checks: [...(type === 'pm' ? afternoon : morning), ...required].map(item => item.id),
  tools: i === 0 ? ['2 אתים', 'מגרפה', 'מזמרה גדולה'] : ['מזלף', 'כפות שתילה'],
  time: type === 'pm' ? '17:55' : '11:52', status: 'new',
}));
const rounds = [
  {
    id: 'round-0', meter: 1248, time: '18:20', date: '15.12',
    plants: [{ name: 'חסה ופטרוזיליה', count: 30 }], outgoing: 12, compost: 4,
  },
];
export const initial = {
  assignments, reports, rounds, templates: { pm: afternoon, am: morning },
  checklists: {}, openWeeks: [0], toolsOrdered: false, eventAttendance: false,
  weekSettings: {}, gardenEdits: {}, joinedEvents: [], hasSeenOnboarding: false,
};
export function weekDate(week, day) {
  const date = new Date(Date.UTC(2026, 11, 13 + week * 7 + day));
  return { day: date.getUTCDate(), month: date.getUTCMonth() + 1, year: date.getUTCFullYear() };
}
export function shortDate(week, day) {
  const date = weekDate(week, day);
  return date.day + '.' + String(date.month).padStart(2, '0');
}
export function fullDate(week, day) {
  return days[day] + ' ' + shortDate(week, day);
}
export function capacity(type) {
  return type === 'pm' ? 1 : 2;
}
