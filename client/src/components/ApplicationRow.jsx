import { useState } from 'react';
import { STATUSES, deadlineInfo, formatDate } from '../utils.js';

export default function ApplicationRow({ app, onStatusChange, onEdit, onDelete }) {
  const [confirming, setConfirming] = useState(false);
  const deadline = deadlineInfo(app.deadline, app.status);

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
    </li>
  );
}
