import React, { useState } from 'react';
import { useBookings } from '../context/BookingContext';
import { formatDateKey, formatDisplayDate, formatTime, getWeekDays, getMonthDays, addDays } from '../utils/dateHelpers';
import { generateTimeSlots, getBookedSlotsForDate } from '../utils/bookingLogic';

export default function CalendarView({ onSlotSelect }) {
  const { appointments, selectedDate, setSelectedDate } = useBookings();
  const [view, setView] = useState('day'); // day, week, month
  const [currentViewDate, setCurrentViewDate] = useState(new Date());

  const handleDateNav = (dir) => {
    if (view === 'day') {
      setCurrentViewDate(addDays(currentViewDate, dir));
    } else if (view === 'week') {
      setCurrentViewDate(addDays(currentViewDate, dir * 7));
    } else {
      const d = new Date(currentViewDate);
      d.setMonth(d.getMonth() + dir);
      setCurrentViewDate(d);
    }
  };

  const renderDayView = () => {
    const dateKey = formatDateKey(currentViewDate);
    const slots = generateTimeSlots(currentViewDate);
    const booked = getBookedSlotsForDate(appointments, dateKey);

    return (
      <div className="day-view">
        <div className="day-header">
          <h3>{formatDisplayDate(currentViewDate)}</h3>
          <span className="slot-count">{booked.length} booked • {slots.filter(s => !s.isBlocked && !s.isWeekend).length - booked.length} available</span>
        </div>
        <div className="slots-grid">
          {slots.map((slot, idx) => {
            const isBooked = booked.some(b => b.hour === slot.hour && b.minute === slot.minute);
            const booking = booked.find(b => b.hour === slot.hour && b.minute === slot.minute);
            
            let cls = 'slot';
            if (slot.isWeekend) cls += ' weekend';
            else if (slot.isBlocked) cls += ' blocked';
            else if (isBooked) cls += ' booked';
            else cls += ' available';

            return (
              <div 
                key={idx} 
                className={cls}
                onClick={() => {
                  if (!slot.isBlocked && !slot.isWeekend && !isBooked) {
                    onSlotSelect(currentViewDate, slot.hour, slot.minute);
                  }
                }}
              >
                <div className="slot-time">{formatTime(slot.hour, slot.minute)}</div>
                <div className="slot-status">
                  {slot.isWeekend ? 'Weekend' :
                   slot.isBlocked ? slot.blockedReason :
                   isBooked ? (
                    <div className="booked-info">
                      <strong>{booking.name}</strong>
                      <span>{booking.purpose}</span>
                    </div>
                   ) : 'Available'}
                </div>
                {!slot.isBlocked && !slot.isWeekend && !isBooked && <div className="slot-action">+ Book</div>}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderWeekView = () => {
    const weekDays = getWeekDays(currentViewDate);
    const hours = Array.from({ length: 10 }, (_, i) => i + 9); // 9 to 18

    return (
      <div className="week-view">
        <div className="week-header-row">
          <div className="time-col"></div>
          {weekDays.map((d, i) => {
            const isToday = formatDateKey(d) === formatDateKey(new Date());
            return (
              <div key={i} className={`day-col-header ${isToday ? 'today' : ''}`}>
                <span className="dow">{d.toLocaleDateString('en-US', { weekday: 'short' })}</span>
                <span className={`dom ${isToday ? 'today-circle' : ''}`}>{d.getDate()}</span>
              </div>
            );
          })}
        </div>
        <div className="week-body">
          {hours.map(h => (
            <div key={h} className="week-hour-row">
              <div className="time-col">{formatTime(h, 0)}</div>
              {weekDays.map((d, di) => {
                const dateKey = formatDateKey(d);
                const bookedForHour = appointments.filter(a => a.dateKey === dateKey && a.hour === h);
                const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                return (
                  <div key={di} className={`week-cell ${isWeekend ? 'weekend' : ''}`}>
                    {bookedForHour.map(b => (
                      <div key={b.id} className="week-booking" title={`${b.name} - ${b.purpose}`}>
                        {b.name.split(' ')[0]} - {b.purpose.slice(0,10)}
                      </div>
                    ))}
                    {!isWeekend && bookedForHour.length === 0 && (
                      <div className="week-free" onClick={() => onSlotSelect(d, h, 0)}>Free</div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderMonthView = () => {
    const monthDays = getMonthDays(currentViewDate);
    const weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    
    return (
      <div className="month-view">
        <div className="month-weekday-row">
          {weekdays.map(wd => <div key={wd} className="weekday-cell">{wd}</div>)}
        </div>
        <div className="month-grid">
          {monthDays.map((d, i) => {
            const dateKey = formatDateKey(d);
            const isCurrentMonth = d.getMonth() === currentViewDate.getMonth();
            const isToday = dateKey === formatDateKey(new Date());
            const bookedCount = appointments.filter(a => a.dateKey === dateKey).length;
            const isWeekend = d.getDay() === 0 || d.getDay() === 6;
            
            return (
              <div 
                key={i} 
                className={`month-cell ${!isCurrentMonth ? 'other-month' : ''} ${isToday ? 'today' : ''} ${isWeekend ? 'weekend' : ''}`}
                onClick={() => {
                  setCurrentViewDate(d);
                  setView('day');
                }}
              >
                <div className="month-day-number">
                  {d.getDate()}
                  {isToday && <span className="today-dot"></span>}
                </div>
                {bookedCount > 0 && <div className="booking-count">{bookedCount} bookings</div>}
                <div className="month-bookings-preview">
                  {appointments.filter(a => a.dateKey === dateKey).slice(0,2).map(b => (
                    <div key={b.id} className="mini-booking">{formatTime(b.hour,b.minute)} {b.name.split(' ')[0]}</div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="calendar-container">
      <div className="calendar-toolbar">
        <div className="view-switcher">
          <button className={view === 'day' ? 'active' : ''} onClick={() => setView('day')}>Day</button>
          <button className={view === 'week' ? 'active' : ''} onClick={() => setView('week')}>Week</button>
          <button className={view === 'month' ? 'active' : ''} onClick={() => setView('month')}>Month</button>
        </div>
        
        <div className="date-nav">
          <button onClick={() => handleDateNav(-1)}>‹</button>
          <span className="current-date-label">
            {view === 'month' ? currentViewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 
             formatDisplayDate(currentViewDate)}
          </span>
          <button onClick={() => handleDateNav(1)}>›</button>
          <button className="today-btn" onClick={() => setCurrentViewDate(new Date())}>Today</button>
        </div>

        <div className="legend">
          <span><i className="dot avail"></i> Available</span>
          <span><i className="dot booked"></i> Booked</span>
          <span><i className="dot blocked"></i> Blocked</span>
        </div>
      </div>

      <div className="calendar-content">
        {view === 'day' && renderDayView()}
        {view === 'week' && renderWeekView()}
        {view === 'month' && renderMonthView()}
      </div>
    </div>
  );
}
