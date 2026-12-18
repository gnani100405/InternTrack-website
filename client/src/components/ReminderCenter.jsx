import { useEffect, useState } from 'react';
import { formatDate } from '../utils.js';

export default function ReminderCenter({ agenda, userId, onReminderAction }) {
  const enabledKey = `interntrack_alerts_${userId}`;
  const sentKey = `interntrack_alerts_sent_${userId}`;
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    try {
      setEnabled(localStorage.getItem(enabledKey) === 'true');
    } catch {
      setMessage('Browser storage is unavailable; alert preferences cannot be saved.');
    }
  }, [enabledKey]);

  useEffect(() => {
    if (!enabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const today = new Date().toISOString().slice(0, 10);
    try {
      const sent = JSON.parse(localStorage.getItem(sentKey) || '[]');
      const dueToday = agenda.filter((event) => event.date === today);
      const newEvents = dueToday.filter((event) => !sent.includes(`${event.applicationId}-${event.kind}-${event.date}-${event.contactId || ''}`));
      for (const event of newEvents) {
        new Notification(`InternTrack: ${event.label}`, {
          body: `${event.company} — ${event.role}`,
          tag: `${event.applicationId}-${event.kind}-${event.date}-${event.contactId || ''}`,
        });
      }
      if (newEvents.length) {
        const keys = newEvents.map((event) => `${event.applicationId}-${event.kind}-${event.date}-${event.contactId || ''}`);
        localStorage.setItem(sentKey, JSON.stringify([...sent, ...keys].slice(-100)));
      }
    } catch {
      setMessage('Browser alerts could not be displayed. Check notification and storage permissions.');
    }
  }, [agenda, enabled, sentKey]);

  async function toggleAlerts() {
    setMessage('');
    if (enabled) {
      try {
        localStorage.removeItem(enabledKey);
        setEnabled(false);
        setMessage('Browser alerts disabled.');
      } catch {
        setMessage('Could not update the browser alert preference.');
      }
      return;
    }
    if (typeof Notification === 'undefined') {
      setMessage('This browser does not support desktop notifications.');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setMessage('Notifications were not allowed. You can still use the reminder list here.');
        return;
      }
      localStorage.setItem(enabledKey, 'true');
      setEnabled(true);
      setMessage('Browser alerts enabled while InternTrack is open.');
    } catch {
      setMessage('Could not enable browser alerts. You can still use the reminder list here.');
    }
  }

  return (
    <section className="reminder-center" aria-labelledby="reminder-title">
      <div className="panel-heading">
        <div>
          <h2 id="reminder-title">Upcoming reminders</h2>
          <p>Next 14 days. Browser alerts only run while InternTrack is open.</p>
        </div>
        <button type="button" className="btn small" onClick={toggleAlerts}>
          {enabled ? 'Disable alerts' : 'Enable browser alerts'}
        </button>
      </div>
      {message && <p className="reminder-message" role="status">{message}</p>}
      {agenda.length ? (
        <ul className="reminder-list">
          {agenda.map((event, index) => (
            <li className={`reminder-item ${event.kind}`} key={`${event.applicationId}-${event.kind}-${event.date}-${event.contactId || index}`}>
              <div>
                <span className="reminder-date">{formatDate(event.date)}</span>
                <strong>{event.label}</strong>
                <span>{event.company} · {event.role}</span>
              </div>
              {event.actionable && (
                <div className="reminder-actions">
                  <button type="button" className="btn small" onClick={() => onReminderAction(event, 'snooze')}>Snooze 1 day</button>
                  <button type="button" className="btn small ghost" onClick={() => onReminderAction(event, 'done')}>Done</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="reminder-empty">Nothing due in the next 14 days. Add dates to an application to see reminders here.</p>
      )}
    </section>
  );
}
