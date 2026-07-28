import React, { useRef } from 'react';
import { BookingProvider, useBookings } from './context/BookingContext';
import Header from './components/Header';
import ChatAssistant from './components/ChatAssistant';
import CalendarView from './components/CalendarView';
import { formatDateKey } from './utils/dateHelpers';

function Dashboard() {
  const chatRef = useRef(null);
  const { appointments } = useBookings();
  
  const todayKey = formatDateKey(new Date());
  const todayBookings = appointments.filter(a => a.dateKey === todayKey).length;
  const totalBookings = appointments.length;
  const availableToday = 18 - todayBookings - 2; // assuming 18 slots minus blocked

  const handleSlotSelect = (date, hour, minute) => {
    if (chatRef.current) {
      chatRef.current(date, hour, minute);
    }
  };

  return (
    <div className="app">
      <Header />
      
      <div className="stats-bar">
        <div className="stat">
          <div className="stat-icon booked">📅</div>
          <span><strong>{totalBookings}</strong> Total Bookings</span>
        </div>
        <div className="stat">
          <div className="stat-icon today">🔥</div>
          <span><strong>{todayBookings}</strong> Today</span>
        </div>
        <div className="stat">
          <div className="stat-icon avail">✅</div>
          <span><strong>{Math.max(0, availableToday)}</strong> Available Today</span>
        </div>
        <div className="stat" style={{ marginLeft: 'auto', fontSize: '11px', color: 'var(--text-muted)' }}>
          💡 Click any free slot in calendar → AI auto-fills booking | Type naturally in chat
        </div>
      </div>

      <div className="main-content">
        <ChatAssistant onBookingComplete={chatRef} />
        <CalendarView onSlotSelect={handleSlotSelect} />
      </div>

      <div className="help-footer">
        Built with React + AI NLP Parser • Real-time sync • No refresh needed • Conflict detection & alternative suggestions • Business Hours: 9AM-6PM (Lunch 1-2PM blocked, Weekends off)
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BookingProvider>
      <Dashboard />
    </BookingProvider>
  );
}
