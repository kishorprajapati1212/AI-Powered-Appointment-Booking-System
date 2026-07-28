// Lightweight NLP parser for booking system - no external AI needed, but mimics AI behavior
import { addDays, parseTimeString } from './dateHelpers';

export const parseIntent = (text) => {
  const t = text.toLowerCase();
  
  if (/^(hi|hello|hey|greetings|good morning|good afternoon)/.test(t)) return 'greeting';
  if (/(cancel|delete|remove).*(appointment|booking|slot)/.test(t) || /cancel.*appointment/.test(t)) return 'cancel_appointment';
  if (/(available|free|open|slot|vacant|show).*?(today|tomorrow|week|monday|tuesday|wednesday|thursday|friday|time|calendar|schedule)/.test(t) || /(what|when).*(available|free)/.test(t) || t.includes('check availability')) return 'check_availability';
  if (/(book|schedule|appointment|reserve|meeting|slot|want).*(tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|am|pm|at \d|on \d|next)/.test(t) || /book/.test(t) || /schedule.*meeting/.test(t) || /\d+\s*(am|pm)/.test(t)) return 'book_appointment';
  if (t.includes('@') && t.includes('.')) return 'provide_email';
  if (/(my name is|i am|this is|call me)/.test(t)) return 'provide_name';
  
  // If contains date or time hints, treat as booking intent
  if (/(tomorrow|today|monday|tuesday|wednesday|thursday|friday|next week|am|pm|\d{1,2}:\d{2})/.test(t)) return 'book_appointment';
  
  return 'unknown';
};

export const parseDateFromText = (text) => {
  const t = text.toLowerCase();
  const today = new Date();
  today.setHours(0,0,0,0);
  
  // Relative dates
  if (t.includes('day after tomorrow')) return addDays(today, 2);
  if (t.includes('tomorrow')) return addDays(today, 1);
  if (t.includes('today')) return new Date(today);
  
  // Next week
  if (t.includes('next week')) {
    return addDays(today, 7 - today.getDay() + 1); // Next Monday
  }
  
  // Weekdays
  const weekdays = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
  for (let i = 0; i < weekdays.length; i++) {
    if (t.includes(weekdays[i])) {
      const targetDay = i;
      const currentDay = today.getDay();
      let diff = targetDay - currentDay;
      if (diff <= 0) diff += 7; // Next occurrence
      if (t.includes('next ' + weekdays[i])) diff += 7;
      return addDays(today, diff);
    }
  }
  
  // Explicit date formats: 15th, 15 aug, aug 15, 15/08/2024, 08-15
  const monthMap = { jan:0, feb:1, mar:2, apr:3, may:4, jun:5, jul:6, aug:7, sep:8, oct:9, nov:10, dec:11 };
  
  // "15th August" or "August 15th" or "15 aug"
  let m = t.match(/(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/);
  if (m) {
    const day = parseInt(m[1]);
    const mon = monthMap[m[2].substring(0,3)];
    const y = today.getFullYear();
    const d = new Date(y, mon, day);
    if (d < today) d.setFullYear(y+1);
    return d;
  }
  m = t.match(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?/);
  if (m) {
    const mon = monthMap[m[1].substring(0,3)];
    const day = parseInt(m[2]);
    const y = today.getFullYear();
    const d = new Date(y, mon, day);
    if (d < today) d.setFullYear(y+1);
    return d;
  }
  
  // DD/MM/YYYY or MM/DD
  m = t.match(/(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?/);
  if (m) {
    let d1 = parseInt(m[1]), d2 = parseInt(m[2]);
    let y = m[3] ? parseInt(m[3]) : today.getFullYear();
    if (y < 100) y += 2000;
    // Heuristic: if first >12 it's day/month, else month/day unless specified? We'll assume DD/MM
    const d = new Date(y, d2-1, d1); // try DD/MM
    if (!isNaN(d.getTime())) return d;
  }
  
  return null;
};

export const parseTimeFromText = (text) => {
  // Extract time expressions
  const t = text.toLowerCase();
  
  // Handles "morning", "afternoon", "evening"
  if (t.includes('morning')) return { hour: 10, minute: 0, vague: true };
  if (t.includes('afternoon')) return { hour: 15, minute: 0, vague: true };
  if (t.includes('evening')) return { hour: 17, minute: 0, vague: true };
  if (t.includes('noon')) return { hour: 12, minute: 0 };
  
  // Regex for time
  const timeRegexes = [
    /(\d{1,2}):(\d{2})\s*(am|pm)/g,
    /(\d{1,2})\s*(am|pm)/g,
    /(\d{1,2}):(\d{2})/g,
    /\bat\s+(\d{1,2})\b/g,
  ];
  
  for (const regex of timeRegexes) {
    let match;
    while ((match = regex.exec(t)) !== null) {
      const full = match[0];
      const parsed = parseTimeString(full);
      if (parsed) {
        // If hour <9 without am/pm and detected, assume PM for working hours? Or keep.
        let { hour } = parsed;
        if (!full.includes('am') && !full.includes('pm')) {
          // If parsed hour 1-6, likely PM in business context (1pm-6pm)
          if (hour >= 1 && hour <= 6) hour += 12;
          if (hour === 7 || hour === 8) hour += 12; // edge
        }
        return { hour, minute: parsed.minute };
      }
    }
  }
  return null;
};

export const extractEmail = (text) => {
  const m = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return m ? m[0] : null;
};

export const extractName = (text) => {
  // Simple heuristics
  const patterns = [
    /my name is ([a-zA-Z ]{2,30})/i,
    /i am ([a-zA-Z ]{2,30})/i,
    /this is ([a-zA-Z ]{2,30})/i,
    /call me ([a-zA-Z ]{2,30})/i,
    /^([A-Z][a-z]+ [A-Z][a-z]+)/, // Title case two words at start
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return m[1].trim();
  }
  // Fallback: if text is 2-3 words title case and no other entities, treat as name
  if (/^[A-Za-z ]{2,30}$/.test(text.trim()) && text.trim().split(' ').length <= 3 && !text.includes('@')) {
    if (!/\d/.test(text) && text.length > 2) return text.trim();
  }
  return null;
};

export const extractPurpose = (text) => {
  const lower = text.toLowerCase();
  const triggers = ['for ', 'regarding ', 'about ', 'purpose', 'reason is', 'consultation', 'meeting for'];
  // If text is short and not containing booking keywords, maybe it's purpose
  if (text.length > 5 && text.length < 80 && !/(tomorrow|today|monday|tuesday|@|am|pm|book|available)/i.test(text)) {
    return text.trim();
  }
  for (const trig of triggers) {
    if (lower.includes(trig)) {
      const idx = lower.indexOf(trig);
      return text.substring(idx + trig.length).trim().slice(0, 100);
    }
  }
  return text.trim().slice(0, 100);
};

// Main AI response generator (rule-based but contextual)
export const generateAIResponse = (userText, context) => {
  const intent = parseIntent(userText);
  const date = parseDateFromText(userText);
  const time = parseTimeFromText(userText);
  const email = extractEmail(userText);
  const name = extractName(userText);
  
  return {
    intent,
    entities: { date, time, email, name, rawText: userText }
  };
};
