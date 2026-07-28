import React, { useState, useRef, useEffect } from 'react';
import { useBookings } from '../context/BookingContext';
import { generateAIResponse, parseDateFromText, parseTimeFromText, extractEmail, extractName } from '../utils/nlpParser';
import { formatDateKey, formatTime } from '../utils/dateHelpers';
import { getAvailableSlots, suggestAlternatives, checkConflict, validateBooking } from '../utils/bookingLogic';

export default function ChatAssistant({ onBookingComplete }) {
  const { appointments, addAppointment } = useBookings();
  const [messages, setMessages] = useState([
    {
      id: 'init',
      role: 'ai',
      text: "Hi! I'm your AI Booking Assistant 🤖 I can help you schedule appointments naturally. Try saying things like:\n\n• \"Book a meeting tomorrow at 3pm\"\n• \"Check availability next Monday\"\n• \"Schedule consultation on Friday afternoon\"\n\nHow can I help you today?",
      timestamp: new Date(),
      suggestions: ["Book tomorrow at 10am", "Check availability this week", "Schedule for Monday 2pm"]
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [draft, setDraft] = useState({
    date: null,
    dateKey: null,
    hour: null,
    minute: null,
    name: null,
    email: null,
    purpose: null,
    step: 'idle' // idle, need_datetime, need_details, need_confirmation, conflict
  });
  const [alternatives, setAlternatives] = useState([]);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => { scrollToBottom(); }, [messages, isTyping]);

  const addMessage = (role, text, extra = {}) => {
    setMessages(prev => [...prev, {
      id: Date.now().toString() + Math.random(),
      role,
      text,
      timestamp: new Date(),
      ...extra
    }]);
  };

  const simulateAIResponse = (responseText, delay = 800, extra = {}) => {
    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      addMessage('ai', responseText, extra);
    }, delay);
  };

  const handleSlotFromCalendar = (date, hour, minute) => {
    // When user clicks calendar slot, prefill chat
    setDraft({
      date,
      dateKey: formatDateKey(date),
      hour,
      minute,
      name: draft.name,
      email: draft.email,
      purpose: draft.purpose,
      step: draft.name && draft.email ? 'need_confirmation' : 'need_details'
    });
    
    if (draft.name && draft.email) {
      simulateAIResponse(`Perfect! You selected ${date.toLocaleDateString()} at ${formatTime(hour, minute)}.\n\nI have your details:\n• Name: ${draft.name}\n• Email: ${draft.email}\n\nWhat's the purpose of this appointment? Then I'll confirm the booking.`);
    } else {
      simulateAIResponse(`Great choice! 📅 ${date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })} at ${formatTime(hour, minute)}\n\nNow I need a few details to complete booking:\n1. Your full name\n2. Email address\n3. Purpose of appointment`);
    }
    setDraft(prev => ({ ...prev, step: prev.name && prev.email ? 'need_confirmation' : 'need_details' }));
  };

  // Expose to parent for calendar clicks
  useEffect(() => {
    if (onBookingComplete) {
      onBookingComplete.current = handleSlotFromCalendar;
    }
  }, [draft]);

  const processUserInput = (text) => {
    if (!text.trim()) return;
    addMessage('user', text);
    setInput('');

    const parsed = generateAIResponse(text, { draft, appointments });
    const { intent, entities } = parsed;

    // Try to extract entities continuously
    let updatedDraft = { ...draft };

    // Date extraction
    if (entities.date) {
      updatedDraft.date = entities.date;
      updatedDraft.dateKey = formatDateKey(entities.date);
    }
    // Time extraction
    if (entities.time && !entities.time.vague) {
      updatedDraft.hour = entities.time.hour;
      updatedDraft.minute = entities.time.minute;
    } else if (entities.time && entities.time.vague && !updatedDraft.hour) {
      // vague time: use as hint but ask concretely
    }

    // Email
    const emailFound = extractEmail(text);
    if (emailFound) updatedDraft.email = emailFound;
    
    // Name (only if in details step)
    if (draft.step === 'need_details' || draft.step === 'need_name' || !draft.name) {
      const nameFound = extractName(text);
      // Avoid misclassifying purpose as name
      if (nameFound && nameFound.length >= 2 && !text.includes('@') && text.length < 35) {
        // If intent not booking and text short, likely name
        if (draft.step === 'need_details' || intent === 'provide_name' || (text.split(' ').length <= 3)) {
          updatedDraft.name = nameFound;
        }
      }
    }

    // Purpose detection when in details step
    if (draft.step === 'need_details' || draft.step === 'need_confirmation') {
      if (text.length > 3 && !emailFound && draft.name && !updatedDraft.purpose) {
        // Check if not actually name/email
        if (!/(my name is|i am|@)/i.test(text) && text.length > 4) {
          // If purpose not already set, and user provided some text after name/email, treat as purpose
          if (updatedDraft.name && updatedDraft.email) {
            updatedDraft.purpose = text.slice(0,100);
          } else if (draft.step === 'need_details' && updatedDraft.name && !updatedDraft.email && !emailFound) {
            // Might be purpose after name? Keep as potential
          }
        }
      }
    }

    // Special handling: if text is like "consultation" and we have date/time and name/email, it's purpose
    if (updatedDraft.date && updatedDraft.hour !== null && updatedDraft.name && updatedDraft.email && !updatedDraft.purpose) {
      if (text.length > 2 && text.length < 100 && !emailFound) {
        updatedDraft.purpose = text;
      }
    }

    setDraft(updatedDraft);

    // Intent handling
    setTimeout(() => handleIntentLogic(intent, text, updatedDraft), 100);
  };

  const handleIntentLogic = (intent, text, currentDraft) => {
    const { date, hour, email, name } = currentDraft;

    if (intent === 'greeting') {
      simulateAIResponse("Hello! 👋 I'm here to help you book appointments smartly. You can tell me when you want to meet, and I'll handle the rest. Try a natural request like 'Book for tomorrow at 11am'.");
      return;
    }

    if (intent === 'check_availability') {
      let targetDate = currentDraft.date || parseDateFromText(text) || new Date();
      if (!currentDraft.date) {
        targetDate = parseDateFromText(text) || new Date();
      }
      const available = getAvailableSlots(appointments, targetDate);
      if (available.length === 0) {
        simulateAIResponse(`No available slots on ${targetDate.toLocaleDateString()} (maybe it's a weekend or fully booked). Let me find alternatives...`);
        setTimeout(() => {
          const alts = suggestAlternatives(appointments, targetDate, 10, 0, 3);
          if (alts.length > 0) {
            simulateAIResponse(`Here are next available slots:\n${alts.map((a, i) => `${i+1}. ${a.display}`).join('\n')}\n\nJust say "Book option 1" or tell me a time you prefer!`, 500, { alternatives: alts });
            setAlternatives(alts);
          }
        }, 1000);
      } else {
        const slotsText = available.slice(0, 6).map(s => `${formatTime(s.hour, s.minute)}`).join(', ');
        simulateAIResponse(`✅ Available on ${targetDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}:\n${slotsText}${available.length > 6 ? ` +${available.length-6} more` : ''}\n\nTell me which time you'd like to book, e.g., "Book at 10:30am"`, 600);
      }
      return;
    }

    if (intent === 'book_appointment' || currentDraft.step !== 'idle') {
      // Step 1: Check datetime
      if (!currentDraft.date || currentDraft.hour === null) {
        let response = "";
        const parsedDate = parseDateFromText(text);
        const parsedTime = parseTimeFromText(text);

        if (!parsedDate && !currentDraft.date) {
          response = "Got it! When would you like to schedule? You can say:\n• 'Tomorrow at 3pm'\n• 'Next Monday morning'\n• 'Aug 5th at 10:30'";
          simulateAIResponse(response);
          setDraft(prev => ({ ...prev, step: 'need_datetime' }));
          return;
        }
        if (parsedDate) {
          currentDraft.date = parsedDate;
          currentDraft.dateKey = formatDateKey(parsedDate);
        }
        if (parsedTime && !parsedTime.vague) {
          currentDraft.hour = parsedTime.hour;
          currentDraft.minute = parsedTime.minute;
        }

        if (!currentDraft.date) {
          simulateAIResponse("I need a date — when should I book it? For example: 'tomorrow' or 'Monday'");
          return;
        }
        if (currentDraft.hour === null) {
          const avail = getAvailableSlots(appointments, currentDraft.date);
          simulateAIResponse(`Great, ${currentDraft.date.toLocaleDateString()} works! What time? Available: ${avail.slice(0,5).map(s=>formatTime(s.hour,s.minute)).join(', ')}\n\nJust say a time like "3pm" or "10:30am"`);
          setDraft({ ...currentDraft, step: 'need_datetime' });
          return;
        }

        // Has both date & time now
        setDraft(currentDraft);
      }

      // Step 2: Conflict check
      if (currentDraft.dateKey && currentDraft.hour !== null) {
        const hasConflict = checkConflict(appointments, currentDraft.dateKey, currentDraft.hour, currentDraft.minute);
        if (hasConflict) {
          setDraft(prev => ({ ...prev, step: 'conflict' }));
          const alts = suggestAlternatives(appointments, currentDraft.date, currentDraft.hour, currentDraft.minute, 3);
          setAlternatives(alts);
          simulateAIResponse(
            `⚠️ Oops! ${currentDraft.date.toLocaleDateString()} at ${formatTime(currentDraft.hour, currentDraft.minute)} is already booked.\n\nBut I found these alternatives for you:`,
            600,
            { alternatives: alts }
          );
          return;
        }
      }

      // Step 3: Need details?
      if (!currentDraft.name || !currentDraft.email) {
        let ask = "";
        if (!currentDraft.name && !currentDraft.email) {
          ask = `Perfect! I've reserved ${currentDraft.date.toLocaleDateString()} at ${formatTime(currentDraft.hour, currentDraft.minute)} tentatively.\n\nTo confirm, I need:\n1. Your full name\n2. Email address\n3. Purpose of appointment\n\nYou can say: "I'm John Doe, john@example.com, for product demo"`;
        } else if (!currentDraft.name) {
          ask = "Thanks! What's your full name?";
        } else if (!currentDraft.email) {
          ask = `Thanks ${currentDraft.name}! What's your email address for confirmation?`;
        }
        simulateAIResponse(ask);
        setDraft(prev => ({ ...prev, step: 'need_details' }));
        return;
      }

      if (!currentDraft.purpose) {
        simulateAIResponse(`Almost done, ${currentDraft.name}! What's the purpose of this appointment? (e.g., consultation, demo, interview)`);
        setDraft(prev => ({ ...prev, step: 'need_details' }));
        return;
      }

      // Step 4: Confirmation
      const bookingData = {
        date: currentDraft.date,
        dateKey: currentDraft.dateKey,
        hour: currentDraft.hour,
        minute: currentDraft.minute,
        duration: 30,
        name: currentDraft.name,
        email: currentDraft.email,
        purpose: currentDraft.purpose || "General Meeting"
      };

      const validation = validateBooking(bookingData);
      if (!validation.isValid) {
        simulateAIResponse(`Please fix: ${Object.values(validation.errors).join(', ')}`);
        return;
      }

      simulateAIResponse(
        `Please confirm your booking:\n\n📅 Date: ${currentDraft.date.toLocaleDateString('en-US', { weekday: 'long', year:'numeric', month:'long', day:'numeric' })}\n⏰ Time: ${formatTime(currentDraft.hour, currentDraft.minute)}\n👤 Name: ${currentDraft.name}\n📧 Email: ${currentDraft.email}\n📝 Purpose: ${currentDraft.purpose}\n\nType "confirm" to book or "cancel" to start over.`,
        800,
        { showConfirm: true, bookingData }
      );
      setDraft(prev => ({ ...prev, step: 'need_confirmation', pendingBooking: bookingData }));
      return;
    }

    // Fallback
    if (text.toLowerCase().includes('confirm') && draft.pendingBooking) {
      const result = addAppointment(draft.pendingBooking);
      if (result.success) {
        simulateAIResponse(`🎉 Booked successfully!\n\nYour appointment is confirmed for ${draft.date.toLocaleDateString()} at ${formatTime(draft.hour, draft.minute)}.\nConfirmation sent to ${draft.email}.\n\nYou can see it instantly updated on the calendar! Need anything else?`, 600);
        setDraft({ date: null, dateKey: null, hour: null, minute: null, name: draft.name, email: draft.email, purpose: null, step: 'idle' });
        setAlternatives([]);
      } else {
        simulateAIResponse(`❌ ${result.error} Let's try another slot.`);
      }
      return;
    }

    if (text.toLowerCase().includes('cancel') || text.toLowerCase().includes('start over')) {
      setDraft({ date: null, dateKey: null, hour: null, minute: null, name: null, email: null, purpose: null, step: 'idle' });
      simulateAIResponse("No problem! I've cleared the previous booking. Let's start fresh — when would you like to schedule?");
      return;
    }

    // Handle alternative selection like "option 1" or "book 1"
    const altMatch = text.match(/(?:option|book|select)?\s*([1-3])/i);
    if (altMatch && alternatives.length > 0) {
      const idx = parseInt(altMatch[1]) - 1;
      if (alternatives[idx]) {
        const alt = alternatives[idx];
        const newDraft = {
          ...draft,
          date: alt.date,
          dateKey: alt.dateKey,
          hour: alt.hour,
          minute: alt.minute,
          step: draft.name ? 'need_confirmation' : 'need_details'
        };
        setDraft(newDraft);
        handleIntentLogic('book_appointment', '', newDraft);
        return;
      }
    }

    // Handle flow continuation with just purpose/name/email provided mid-flow
    if (draft.step === 'need_details' || draft.step === 'need_confirmation') {
      // Re-run logic with updated draft to progress
      if (currentDraft.name && currentDraft.email && currentDraft.purpose) {
        handleIntentLogic('book_appointment', '', currentDraft);
      } else if (currentDraft.name && currentDraft.email && !currentDraft.purpose) {
        if (text.length > 2) {
          currentDraft.purpose = text;
          setDraft(currentDraft);
          handleIntentLogic('book_appointment', '', currentDraft);
        }
      }
      return;
    }

    simulateAIResponse("I didn't quite catch that. I can:\n• Book appointments (e.g., 'Book tomorrow 3pm')\n• Check availability (e.g., 'What's free on Friday?')\n• Handle rescheduling\n\nWhat would you like to do?");
  };

  const handleSuggestionClick = (suggestion) => {
    processUserInput(suggestion);
  };

  const handleConfirmBooking = (bookingData) => {
    const result = addAppointment(bookingData);
    if (result.success) {
      simulateAIResponse(`✅ Done! Appointment confirmed for ${bookingData.date.toLocaleDateString()} at ${formatTime(bookingData.hour, bookingData.minute)}.\n\nCalendar updated instantly! 📅`, 300);
      setDraft({ date: null, dateKey: null, hour: null, minute: null, name: bookingData.name, email: bookingData.email, purpose: null, step: 'idle', pendingBooking: null });
      setAlternatives([]);
    } else {
      simulateAIResponse(`❌ Conflict: ${result.error}`);
    }
  };

  return (
    <div className="chat-container">
      <div className="chat-header">
        <div className="ai-avatar">🤖</div>
        <div>
          <h3>AI Booking Assistant</h3>
          <p className="ai-status"><span className="online-dot"></span> Online • Understands natural language</p>
        </div>
        <button className="clear-btn" onClick={() => {
          setMessages([messages[0]]);
          setDraft({ date: null, dateKey: null, hour: null, minute: null, name: null, email: null, purpose: null, step: 'idle' });
        }}>Clear</button>
      </div>

      <div className="messages-area">
        {messages.map(msg => (
          <div key={msg.id} className={`message ${msg.role}`}>
            <div className="msg-avatar">{msg.role === 'ai' ? '🤖' : '👤'}</div>
            <div className="msg-content">
              <div className="msg-bubble">
                {msg.text.split('\n').map((line, i) => <div key={i}>{line || <br/>}</div>)}
              </div>
              {msg.suggestions && (
                <div className="suggestions">
                  {msg.suggestions.map((s, i) => (
                    <button key={i} onClick={() => handleSuggestionClick(s)}>{s}</button>
                  ))}
                </div>
              )}
              {msg.alternatives && (
                <div className="alternatives-list">
                  {msg.alternatives.map((alt, i) => (
                    <button key={i} className="alt-btn" onClick={() => handleSuggestionClick(`Book option ${i+1}`)}>
                      <span className="alt-num">{i+1}</span>
                      <span className="alt-text">{alt.display}</span>
                    </button>
                  ))}
                </div>
              )}
              {msg.showConfirm && msg.bookingData && (
                <div className="confirm-actions">
                  <button className="confirm-yes" onClick={() => handleConfirmBooking(msg.bookingData)}>✓ Confirm Booking</button>
                  <button className="confirm-no" onClick={() => addMessage('ai', 'Booking cancelled. Let me know if you want to try another time!')}>Cancel</button>
                </div>
              )}
              <span className="msg-time">{msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="message ai typing">
            <div className="msg-avatar">🤖</div>
            <div className="msg-content">
              <div className="msg-bubble typing-bubble">
                <span></span><span></span><span></span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Booking progress */}
      {draft.date && (
        <div className="booking-progress">
          <div className="progress-step done">📅 {draft.date.toLocaleDateString()} {draft.hour !== null ? `at ${formatTime(draft.hour, draft.minute)}` : ''}</div>
          {draft.name && <div className="progress-step done">👤 {draft.name}</div>}
          {draft.email && <div className="progress-step done">📧 {draft.email}</div>}
          {draft.purpose && <div className="progress-step done">📝 {draft.purpose}</div>}
        </div>
      )}

      <div className="chat-input-area">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && processUserInput(input)}
          placeholder="Type naturally: 'Book tomorrow 3pm for consultation'..."
        />
        <button onClick={() => processUserInput(input)} className="send-btn">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
        </button>
      </div>
      <div className="nlp-indicators">
        <span>🧠 NLP: Intent Detection</span>
        <span>⏱️ Real-time Availability</span>
        <span>🔒 Conflict Prevention</span>
      </div>
    </div>
  );
}
