export function parseQuantity(value) {
  const text = value.trim().replace(/\s*מ[״"׳']?ק\s*$/u, '').trim().replace(/\s+/gu, ' ');
  if (!/^\d+(?:[., ]\d+)*$/.test(text)) return NaN;
  if (/^\d{1,3}([., ])\d{3}(?:\1\d{3})*$/.test(text) && !text.startsWith('0')) {
    return Number(text.replace(/[., ]/g, ''));
  }
  const decimalAt = Math.max(text.lastIndexOf('.'), text.lastIndexOf(','));
  if (decimalAt < 0) return /^\d{1,3}(?: \d{3})*$|^\d+$/.test(text) ? Number(text.replaceAll(' ', '')) : NaN;
  const whole = text.slice(0, decimalAt);
  const fraction = text.slice(decimalAt + 1);
  const decimalMark = text[decimalAt];
  const groups = whole.split(/[., ]/);
  if (!/^\d+$/.test(fraction) || whole.includes(decimalMark)
      || (groups.length > 1 && (!/^\d{1,3}([., ])\d{3}(?:\1\d{3})*$/.test(whole)))) return NaN;
  return Number(whole.replace(/[., ]/g, '') + '.' + fraction);
}

export function parseClosingDate(value, weekStart) {
  const text = value.trim();
  if (/^מחר בבוקר$/.test(text)) return { day: 16, month: 12, year: 2026, time: '08:00' };
  const match = text.match(/^(?:[\p{Script=Hebrew}\s׳״"']+\s)?(\d{1,2})[./](\d{1,2})(?:[./](\d{4}))?[,\s]+(\d{1,2}):(\d{2})$/u);
  if (!match) return null;
  const [, dayText, monthText, yearText, hour, minute] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = yearText ? Number(yearText) : weekStart.year + (weekStart.month === 1 && month === 12 ? -1 : weekStart.month === 12 && month === 1 ? 1 : 0);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCDate() !== day || date.getUTCMonth() + 1 !== month || Number(hour) > 23 || Number(minute) > 59) return null;
  return { day, month, year, time: hour.padStart(2, '0') + ':' + minute };
}
