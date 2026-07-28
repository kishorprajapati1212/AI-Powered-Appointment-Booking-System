import React, { createContext, useContext, useState, useEffect } from 'react';
import { formatDateKey } from '../utils/dateHelpers';
import { checkConflict } from '../utils/bookingLogic';

const BookingContext = createContext();

const SAMPLE_APPOINTMENTS = [
  {
    id: '1',
    dateKey: formatDateKey(new Date()),
    date: new Date(),
    hour: 10,
    minute: 0,
    duration: 30,
    name: 'Aarav Patel',
    email: 'aarav@example.com',
    purpose: 'Product Demo',
    status: 'confirmed'
  },
  {
    id: '2',
    dateKey: formatDateKey(new Date()),
    date: new Date(),
    hour: 11,
    minute: 0,
    duration: 30,
    name: 'Sara Khan',
    email: 'sara@example.com',
    purpose: 'Consultation',
    status: 'confirmed'
  },
  {
    id: '3',
    dateKey: formatDateKey(new Date(Date.now() + 86400000)),
    date: new Date(Date.now() + 86400000),
    hour: 14,
    minute: 30,
    duration: 30,
    name: 'John Doe',
    email: 'john@example.com',
    purpose: 'Follow-up Meeting',
    status: 'confirmed'
  }
];

export const BookingProvider = ({ children }) => {
  const [appointments, setAppointments] = useState(() => {
    const saved = localStorage.getItem('smartbook_appointments');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed.map(a => ({ ...a, date: new Date(a.date) }));
      } catch { return SAMPLE_APPOINTMENTS; }
    }
    return SAMPLE_APPOINTMENTS;
  });

  const [selectedDate, setSelectedDate] = useState(new Date());

  useEffect(() => {
    localStorage.setItem('smartbook_appointments', JSON.stringify(appointments));
  }, [appointments]);

  const addAppointment = (booking) => {
    // Prevent double booking
    if (checkConflict(appointments, booking.dateKey, booking.hour, booking.minute, booking.duration || 30)) {
      return { success: false, error: 'Slot already booked - conflict detected!' };
    }

    const newAppt = {
      id: Date.now().toString(),
      ...booking,
      status: 'confirmed',
      createdAt: new Date().toISOString()
    };

    setAppointments(prev => [...prev, newAppt]);
    return { success: true, appointment: newAppt };
  };

  const cancelAppointment = (id) => {
    setAppointments(prev => prev.filter(a => a.id !== id));
  };

  const isSlotAvailable = (dateKey, hour, minute) => {
    return !checkConflict(appointments, dateKey, hour, minute);
  };

  return (
    <BookingContext.Provider value={{
      appointments,
      selectedDate,
      setSelectedDate,
      addAppointment,
      cancelAppointment,
      isSlotAvailable
    }}>
      {children}
    </BookingContext.Provider>
  );
};

export const useBookings = () => {
  const ctx = useContext(BookingContext);
  if (!ctx) throw new Error('useBookings must be used within BookingProvider');
  return ctx;
};
