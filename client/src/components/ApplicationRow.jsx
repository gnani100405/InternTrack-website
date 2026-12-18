import { useState } from 'react';
import { STATUSES, deadlineInfo, formatDate } from '../utils.js';

export default function ApplicationRow({ app, onStatusChange, onEdit, onDelete, onAddActivity, onTogglePrepTask }) {
  const [confirming, setConfirming] = useState(false);
  const [activityText, setActivityText] = useState('');
  const [updatingTask, setUpdatingTask] = useState(false);
  const deadline = deadlineInfo(app.deadline, app.status);
  const activity = app.activity || [];
  const prepTasks = app.prepTasks || [];
  const contacts = app.contacts || [];
  const documents = app.documents || [];

  async function addActivity(e) {
    e.preventDefault();
    const text = activityText.trim();
    if (text && await onAddActivity(app, text)) setActivityText('');
  }

  async function toggleTask(index, done) {
    setUpdatingTask(true);
    try {
      await onTogglePrepTask(app, index, done);
    } finally {
      setUpdatingTask(false);
    }
  }

  return (
    <li className="row" data-status={app.status}>
      <div className="row-main">
        <h3>
          {app.jobUrl ? (
            <a href={app.jobUrl} target="_blank" rel="noopener noreferrer">{app.company}</a>
          ) : (
            app.company
          )}
        </h3>
        <p>
          {app.role}
          {app.location ? `, ${app.location}` : ''}
        </p>
        {app.notes && <p className="notes">{app.notes}</p>}
      </div>

      <label className="status-pick">
        <span className="sr-only">Stage for {app.company}</span>
        <select value={app.status} data-status={app.status} onChange={(e) => onStatusChange(app, e.target.value)}>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>

      <div className="row-dates">
        {app.appliedDate && <span>Applied {formatDate(app.appliedDate)}</span>}
        {app.interviewDate && <span className="interview-date">Interview {formatDate(app.interviewDate)}</span>}
        {app.followUpDate && <span className="follow-up-date">Follow-up {formatDate(app.followUpDate)}</span>}
        {app.reminderDate && <span className="reminder-date">Reminder {formatDate(app.reminderDate)}</span>}
        {deadline && <span className={`deadline ${deadline.tone}`}>{deadline.text}</span>}
      </div>

      <div className="row-actions">
        {confirming ? (
          <>
            <button className="btn danger small" onClick={() => onDelete(app)}>Delete {app.company}</button>
            <button className="btn small" onClick={() => setConfirming(false)}>Keep</button>
          </>
        ) : (
          <>
            <button className="btn small" onClick={() => onEdit(app)}>Edit</button>
            <button className="btn small ghost" onClick={() => setConfirming(true)}>Delete</button>
          </>
        )}
      </div>

      <details className="row-details">
        <summary>History, contacts, documents and interview prep</summary>
        <div className="row-detail-panels">
          <section>
            <h4>Activity timeline</h4>
            {activity.length ? (
              <ol className="activity-list">
                {[...activity].reverse().map((entry, index) => (
                  <li key={`${entry.createdAt}-${index}`}>
                    <span>{formatDate(entry.createdAt)}</span>
                    <p>{entry.text}</p>
                  </li>
                ))}
              </ol>
            ) : <p className="prep-empty">No activity recorded yet.</p>}
            <form className="activity-form" onSubmit={addActivity}>
              <label className="sr-only" htmlFor={`activity-${app._id}`}>Add an activity note for {app.company}</label>
              <input
                id={`activity-${app._id}`}
                value={activityText}
                onChange={(e) => setActivityText(e.target.value)}
                maxLength={500}
                placeholder="Recruiter conversation or update…"
              />
              <button className="btn small" disabled={!activityText.trim()}>Add note</button>
            </form>
          </section>
          <section>
            <h4>Interview preparation</h4>
            {prepTasks.length ? (
              <ul className="prep-list">
                {prepTasks.map((task, index) => (
                  <li key={task._id || `${task.title}-${index}`}>
                    <label>
                      <input
                        type="checkbox"
                        checked={task.done}
                        disabled={updatingTask}
                        onChange={(e) => toggleTask(index, e.target.checked)}
                      />
                      <span className={task.done ? 'completed' : ''}>{task.title}</span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : <p className="prep-empty">Add prep tasks from Edit application.</p>}
          </section>
          <section>
            <h4>Recruiters and referrals ({contacts.length})</h4>
            {contacts.length ? (
              <ul className="record-list">
                {contacts.map((contact, index) => (
                  <li key={contact._id || index}>
                    <strong>{contact.name}</strong>
                    <span>{[contact.title, contact.organization].filter(Boolean).join(' · ') || contact.kind.replace('_', ' ')}</span>
                    {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
                    {contact.profileUrl && <a href={contact.profileUrl} target="_blank" rel="noopener noreferrer">Profile</a>}
                    {contact.lastContacted && <span>Last contacted {formatDate(contact.lastContacted)}</span>}
                    {contact.nextFollowUp && <span>Follow up {formatDate(contact.nextFollowUp)}</span>}
                    {contact.notes && <p>{contact.notes}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="prep-empty">Add a recruiter or referral from Edit application.</p>}
          </section>
          <section>
            <h4>Resume and cover-letter versions ({documents.length})</h4>
            {documents.length ? (
              <ul className="record-list">
                {documents.map((document, index) => (
                  <li key={document._id || index}>
                    <a href={document.url} target="_blank" rel="noopener noreferrer"><strong>{document.name}</strong></a>
                    <span>{document.type.replace('-', ' ')}{document.version ? ` · ${document.version}` : ''}</span>
                    <span>{document.submitted ? `Submitted${document.submittedAt ? ` ${formatDate(document.submittedAt)}` : ''}` : 'Not submitted'}</span>
                    {document.notes && <p>{document.notes}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="prep-empty">Track a resume or cover-letter link from Edit application.</p>}
          </section>
        </div>
      </details>
    </li>
  );
}
