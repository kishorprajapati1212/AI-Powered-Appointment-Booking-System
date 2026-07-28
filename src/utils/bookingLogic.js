import { formatDateKey, timeToMinutes } from './dateHelpers';

// Business hours: 9 AM to 6 PM, slots 30 mins, lunch blocked 1-2pm on weekdays
export const BUSINESS_HOURS = { start: 9, end: 18, slotDuration: 30 };
export const BLOCKED_SLOTS = [
  { start: { h: 13, m: 0 }, end: { h: 14, m: 0 }, reason: "Lunch Break" }
];

export const generateTimeSlots = (date) => {
  const slots = [];
  const isWeekend = date.getDay() === 0 || date.getDay() === 6;
  
  for (let h = BUSINESS_HOURS.start; h < BUSINESS_HOURS.end; h++) {
    for (let m = 0; m < 60; m += BUSINESS_HOURS.slotDuration) {
      // Skip blocked
      const isBlocked = BLOCKED_SLOTS.some(b => {
        const s = timeToMinutes(b.start.h, b.start.m);
        const e = timeToMinutes(b.end.h, b.end.m);
        const curr = timeToMinutes(h, m);
        return curr >= s && curr < e;
      });
      
      slots.push({
        hour: h,
        minute: m,
        timeLabel: `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`,
        isWeekend,
        isBlocked,
        blockedReason: isBlocked ? BLOCKED_SLOTS[0].reason : null
      });
    }
  }
  return slots;
};

export const checkConflict = (appointments, dateKey, hour, minute, duration = 30) => {
  const newStart = timeToMinutes(hour, minute);
  const newEnd = newStart + duration;
  
  return appointments.some(appt => {
    if (appt.dateKey !== dateKey) return false;
    const existStart = timeToMinutes(appt.hour, appt.minute);
    const existEnd = existStart + (appt.duration || 30);
    // Overlap check
    return newStart < existEnd && newEnd > existStart;
  });
};

export const getBookedSlotsForDate = (appointments, dateKey) => {
  return appointments.filter(a => a.dateKey === dateKey);
};

export const getAvailableSlots = (appointments, date) => {
  const dateKey = formatDateKey(date);
  const allSlots = generateTimeSlots(date);
  const booked = getBookedSlotsForDate(appointments, dateKey);
  
  return allSlots.filter(slot => {
    if (slot.isWeekend || slot.isBlocked) return false;
    return !checkConflict(appointments, dateKey, slot.hour, slot.minute, BUSINESS_HOURS.slotDuration);
  });
};

export const suggestAlternatives = (appointments, requestedDate, requestedHour, requestedMinute, count = 3) => {
  const alternatives = [];
  let currentDate = new Date(requestedDate);
  let attempts = 0;
  
  while (alternatives.length < count && attempts < 14) { // Look up to 14 days
    const available = getAvailableSlots(appointments, currentDate);
    
    // If same day as requested, filter for slots near requested time
    let candidates = available;
    if (formatDateKey(currentDate) === formatDateKey(requestedDate)) {
      const reqMin = timeToMinutes(requestedHour, requestedMinute);
      candidates = available
        .map(s => ({ ...s, diff: Math.abs(timeToMinutes(s.hour, s.minute) - reqMin) }))
        .sort((a, b) => a.diff - b.diff)
        .slice(0, 5);
    }
    
    for (const slot of candidates) {
      if (alternatives.length >= count) break;
      const isSameAsRequested = formatDateKey(currentDate) === formatDateKey(requestedDate) && 
                                slot.hour === requestedHour && slot.minute === requestedMinute;
      if (!isSameAsRequested) {
        alternatives.push({
          date: new Date(currentDate),
          dateKey: formatDateKey(currentDate),
          hour: slot.hour,
          minute: slot.minute,
          display: `${new Date(currentDate).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric'})} at ${slot.hour % 12 || 12}:${slot.minute.toString().padStart(2,'0')} ${slot.hour < 12 ? 'AM' : 'PM'}`
        });
      }
    }
    
    currentDate = new Date(currentDate);
    currentDate.setDate(currentDate.getDate() + 1);
    attempts++;
  }
  
  return alternatives;
};

export const validateBooking = (booking) => {
  const errors = {};
  if (!booking.name || booking.name.trim().length < 2) errors.name = "Name must be at least 2 characters";
  if (!booking.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(booking.email)) errors.email = "Invalid email address";
  if (!booking.purpose || booking.purpose.trim().length < 3) errors.purpose = "Please enter purpose";
  if (booking.dateKey === undefined || booking.hour === undefined) errors.slot = "Date/time missing";
  return { isValid: Object.keys(errors).length === 0, errors };
};
