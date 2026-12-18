import { useMemo, useState } from 'react';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const EVENT_TYPES = [
  ['appliedDate', 'Applied', 'applied'],
  ['deadline', 'Deadline', 'deadline'],
  ['interviewDate', 'Interview', 'interview'],
  ['followUpDate', 'Follow-up', 'follow-up'],
  ['reminderDate', 'Reminder', 'reminder'],
];

function dateKey(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function eventsFor(applications) {
  return applications.flatMap((application) =>
    EVENT_TYPES.flatMap(([field, label, type]) =>
      application[field]
        ? [{
            date: String(application[field]).slice(0, 10),
            label,
            type,
            company: application.company,
            role: application.role,
          }]
        : []
    )
  );
}

function monthDays(month) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - ((first.getDay() + 6) % 7));
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

export default function ApplicationCalendar({ applications }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const events = useMemo(() => eventsFor(applications), [applications]);
  const eventsByDate = useMemo(
    () => events.reduce((grouped, event) => {
      (grouped[event.date] ||= []).push(event);
      return grouped;
    }, {}),
    [events]
  );
  const selectedEvents = eventsByDate[dateKey(selectedDate)] || [];
  const days = monthDays(month);
  const monthLabel = month.toLocaleDateString('en', { month: 'long', year: 'numeric' });

  function moveMonth(amount) {
    const next = new Date(month.getFullYear(), month.getMonth() + amount, 1);
    setMonth(next);
    setSelectedDate(next);
  }

  function goToToday() {
    const today = new Date();
    setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDate(today);
  }

  return (
    <section className="calendar" aria-label="Application calendar">
      <div className="calendar-heading">
        <div>
          <h2>{monthLabel}</h2>
          <p>Application dates, deadlines, interviews and follow-ups</p>
        </div>
        <div className="calendar-nav">
          <button className="btn small" type="button" onClick={goToToday}>Today</button>
          <button className="btn small" type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}>‹</button>
          <button className="btn small" type="button" aria-label="Next month" onClick={() => moveMonth(1)}>›</button>
        </div>
      </div>

      <div className="calendar-grid">
        {WEEKDAYS.map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
        {days.map((day) => {
          const key = dateKey(day);
          const dayEvents = eventsByDate[key] || [];
          const inMonth = day.getMonth() === month.getMonth();
          const isToday = key === dateKey(new Date());
          const isSelected = key === dateKey(selectedDate);
          const types = [...new Set(dayEvents.map((event) => event.type))];
          return (
            <button
              className={`calendar-day${inMonth ? '' : ' outside'}${isToday ? ' today' : ''}${isSelected ? ' selected' : ''}`}
              type="button"
              aria-label={`${day.toLocaleDateString('en', { dateStyle: 'full' })}${dayEvents.length ? `, ${dayEvents.length} event${dayEvents.length === 1 ? '' : 's'}` : ''}`}
              aria-pressed={isSelected}
              aria-current={isToday ? 'date' : undefined}
              key={key}
              onClick={() => setSelectedDate(day)}
            >
              <span>{day.getDate()}</span>
              {types.length > 0 && (
                <span className="calendar-dots" aria-hidden="true">
                  {types.map((type) => <i className={`calendar-dot ${type}`} key={type} />)}
                </span>
              )}
              {dayEvents.length > 0 && <span className="calendar-count">{dayEvents.length}</span>}
            </button>
          );
        })}
      </div>

      <div className="calendar-legend" aria-label="Event types">
        {EVENT_TYPES.map(([, label, type]) => (
          <span key={type}><i className={`calendar-dot ${type}`} />{label}</span>
        ))}
      </div>

      <section className="calendar-agenda" aria-live="polite">
        <h3>{selectedDate.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3>
        {selectedEvents.length ? (
          <ul>
            {selectedEvents.map((event, index) => (
              <li className={`agenda-event ${event.type}`} key={`${event.company}-${event.type}-${index}`}>
                <span className="agenda-type">{event.label}</span>
                <strong>{event.company}</strong>
                <span>{event.role}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="calendar-empty">No application dates on this day.</p>
        )}
      </section>
    </section>
  );
}
