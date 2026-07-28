export const addDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

export const formatDateKey = (date) => {
  return date.toISOString().split('T')[0];
};

export const formatDisplayDate = (date) => {
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
};

export const formatTime = (hour, minute = 0) => {
  const h = hour % 12 || 12;
  const ampm = hour < 12 ? 'AM' : 'PM';
  return `${h}:${minute.toString().padStart(2, '0')} ${ampm}`;
};

export const parseTimeString = (timeStr) => {
  // Handles "3pm" "3:30 pm" "15:00"
  if (!timeStr) return null;
  const lower = timeStr.toLowerCase().replace(/\s+/g, '');
  let match;
  
  match = lower.match(/(\d{1,2}):(\d{2})(am|pm)?/);
  if (match) {
    let h = parseInt(match[1]);
    let m = parseInt(match[2]);
    const ap = match[3];
    if (ap === 'pm' && h !== 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    return { hour: h, minute: m };
  }
  
  match = lower.match(/(\d{1,2})(am|pm)/);
  if (match) {
    let h = parseInt(match[1]);
    const ap = match[2];
    if (ap === 'pm' && h !== 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    return { hour: h, minute: 0 };
  }
  
  match = lower.match(/^(\d{1,2})$/);
  if (match) {
    let h = parseInt(match[1]);
    if (h >= 1 && h <= 12) return { hour: h, minute: 0 }; // ambiguous, assume PM if <9? handled elsewhere
    if (h >= 0 && h <= 23) return { hour: h, minute: 0 };
  }
  return null;
};

export const getWeekDays = (centerDate) => {
  const start = new Date(centerDate);
  const day = start.getDay();
  start.setDate(start.getDate() - day); // Sunday start
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
};

export const getMonthDays = (date) => {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startPadding = firstDay.getDay();
  const days = [];
  
  for (let i = 0; i < startPadding; i++) {
    days.push(addDays(firstDay, i - startPadding));
  }
  for (let i = 1; i <= lastDay.getDate(); i++) {
    days.push(new Date(year, month, i));
  }
  const remaining = 42 - days.length; // 6 rows
  for (let i = 1; i <= remaining; i++) {
    days.push(addDays(lastDay, i));
  }
  return days;
};

export const timeToMinutes = (hour, minute) => hour * 60 + minute;
