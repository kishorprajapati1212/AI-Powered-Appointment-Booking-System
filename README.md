# ⚡ SmartBook AI - AI-Powered Appointment Booking System

> A modern, intelligent appointment scheduling platform with conversational AI and real-time calendar sync.

![React](https://img.shields.io/badge/React-18.3-blue) ![Vite](https://img.shields.io/badge/Vite-5.x-purple) ![AI](https://img.shields.io/badge/AI-NLP_Javascript-green) ![License](https://img.shields.io/badge/License-MIT-yellow)

### 🔗 GitHub Repository
**To submit:** Push this project to your GitHub and paste the link.

```bash
# Steps to push
cd smart-appointment-system
git init
git add .
git commit -m "Initial commit - AI Smart Appointment System"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/ai-smart-booking.git
git push -u origin main
```

---

## 🚀 Live Demo Features

### 1. AI-Based Booking Assistant (Core)
- **Natural Language Understanding:** Parses intent (`book`, `check availability`, `cancel`), dates (`tomorrow`, `next Monday`, `Aug 15th`, `15/08`), times (`3pm`, `15:30`, `morning/afternoon`), emails, names, purpose.
- **Contextual Multi-Step Flow:** Idle → Collect DateTime → Collect Details (Name, Email, Purpose) → Conflict Check → Confirm.
- **Conflict Detection:** Prevents double-booking via `timeToMinutes` overlap check.
- **Alternative Suggestions:** If requested slot is booked, finds next 3 closest free slots across 14 days.
- **Smart Entity Extraction:** Regex + heuristic NLP without external API (offline, fast).

**Example Conversations:**
```
User: "Book a meeting tomorrow at 3pm"
AI: "Perfect! I've reserved... Now I need your full name..."

User: "Check availability Friday"
AI: "✅ Available on Friday: 9:00 AM, 10:30 AM..."

User: "I'm John, john@example.com for product demo" -> Auto fills
```

### 2. Interactive Calendar
- **Views:** Day (detailed time-slots), Week (hourly grid), Month (calendar with booking counts)
- **Status Colors:** 🟢 Available, 🔴 Booked, ⚪ Blocked (Lunch 1-2PM, Weekends)
- **Real-time Sync:** Uses React Context + localStorage. Booking from chat → calendar updates instantly (no refresh). Calendar click → pre-fills AI chat.
- **Interaction:** Click free slot to auto-populate AI assistant.

### 3. Booking Logic
- **Prevent Overlap:** `checkConflict()` uses minute-based overlap detection
- **Validation:** Name length, email regex, purpose required
- **Business Rules:** 9AM-6PM, 30min slots, Lunch blocked, Weekends off
- **Persistence:** localStorage + sample data.

---

## 🛠️ Tech Stack

- **Frontend:** React 18 (Hooks, Context API), Vite
- **NLP:** Custom rule-based parser (no external dependency, mimics AI)
  - `nlpParser.js`: Intent, date/time parsing, entity extraction
  - Could be swapped with OpenAI API / Dialogflow easily
- **State:** BookingContext for global real-time sync
- **Styling:** Modern custom CSS (Flexbox, Grid, animations) - no Tailwind needed
- **Logic:** `bookingLogic.js` handles slot generation, conflict, alternatives

---

## 📂 Project Structure

```
src/
├── components/
│   ├── Header.jsx         // Top bar with live sync indicator
│   ├── ChatAssistant.jsx  // Conversational AI (core)
│   └── CalendarView.jsx   // Day/Week/Month with real-time sync
├── context/
│   └── BookingContext.jsx // Global appointments + localStorage sync
├── utils/
│   ├── nlpParser.js       // AI intent & entity parsing
│   ├── bookingLogic.js    // Conflict, availability, suggestions
│   └── dateHelpers.js     // Date formatting & calculations
├── App.jsx
├── main.jsx
└── index.css
```

---

## 💡 My Approach (Brief - for submission)

**1. User-Centric NLP First:**
- Instead of form-based booking, designed chat-first. Wrote lightweight NLP parser that understands natural English dates/times without LLM API costs. Used regex + keyword heuristics for intents. Intent → Entity → Action flow.

**2. Real-Time Sync via Context:**
- Single source of truth: `BookingContext`. Any `addAppointment` mutates central array, auto-saved to localStorage. All consumers (Calendar, Stats) re-render instantly via React reactivity → No page refresh.

**3. Conflict & Alternatives as AI Feature:**
- Conflict check is O(n) minute overlap. If conflict, `suggestAlternatives()` scans next 14 days, sorts by time proximity, returns top 3. Shown as clickable chips in chat – improves UX.

**4. Bi-directional Interaction:**
- Calendar → Chat: Clicking slot calls AI's `handleSlotFromCalendar`, pre-fills draft.
- Chat → Calendar: Booking updates context, calendar re-computes `getAvailableSlots`.
- This creates "intelligent synchronization".

**5. Simple Yet Extensible:**
- No backend to keep demo simple (could add Node/Express + MongoDB easily: replace localStorage with API calls; Context methods would call REST).
- Business rules centralized (hours, blocked) – easy to configure.
- Ready to plug real LLM: swap `generateAIResponse` with OpenAI call, keep same entity schema.

**6. UX Polish:**
- Typing indicator, suggestions, booking progress bar, validation, day/week/month views, today highlight, weekend/blocked styling.

---

## 🏃 How to Run

```bash
npm install
npm run dev
# Open http://localhost:3000
```

**Build:**
```bash
npm run build
npm run preview
```

---

## 🔮 Future Enhancements

- Integrate OpenAI GPT-4 for deeper NLP + voice input (Whisper)
- Backend: Node.js + Express + MongoDB + Socket.io for true multi-user real-time
- Google Calendar / Outlook sync via OAuth
- Email confirmation with nodemailer
- Admin dashboard: block slots, analytics
- Drag & drop rescheduling

---

## 📸 Screenshots (Add after running)

- Day View showing booked vs available
- AI chat handling "Book tomorrow 3pm" → conflict → alternatives → confirm
- Week & Month views

---

**Developed for Project Task 1 – AI-Powered Smart Appointment Booking System**
