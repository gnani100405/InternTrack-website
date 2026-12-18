import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { STATUSES, toInputDate } from '../utils.js';

const EMPTY = {
  company: '',
  role: '',
  status: 'Applied',
  location: '',
  jobUrl: '',
  appliedDate: new Date().toISOString().slice(0, 10),
  deadline: '',
  interviewDate: '',
  followUpDate: '',
  reminderDate: '',
  notes: '',
  prepTasks: [],
  contacts: [],
  documents: [],
};

function validate(f) {
  const errors = {};
  if (!f.company.trim()) errors.company = 'Enter the company name';
  if (!f.role.trim()) errors.role = 'Enter the role';
  if (f.jobUrl && !/^https?:\/\/\S+$/i.test(f.jobUrl.trim())) errors.jobUrl = 'Link must start with http:// or https://';
  if (f.contacts.some((contact) => !contact.name.trim())) errors.contacts = 'Add a name or remove each incomplete contact.';
  if (f.documents.some((document) => {
    if (!document.name.trim() || !document.url.trim()) return true;
    try {
      return !['http:', 'https:'].includes(new URL(document.url).protocol);
    } catch {
      return true;
    }
  })) errors.documents = 'Each document needs a name and a valid http:// or https:// link.';
  return errors;
}

export default function ApplicationForm({ initial, prefill, onSave, onClose }) {
  const isEdit = Boolean(initial);
  const [form, setForm] = useState(() =>
    initial ? {
          ...EMPTY,
          ...initial,
          appliedDate: toInputDate(initial.appliedDate),
          deadline: toInputDate(initial.deadline),
          interviewDate: toInputDate(initial.interviewDate),
          followUpDate: toInputDate(initial.followUpDate),
          reminderDate: toInputDate(initial.reminderDate),
          prepTasks: (initial.prepTasks || []).map(({ title, done }) => ({ title, done: Boolean(done) })),
          contacts: (initial.contacts || []).map((contact) => ({
            ...contact,
            lastContacted: toInputDate(contact.lastContacted),
            nextFollowUp: toInputDate(contact.nextFollowUp),
          })),
          documents: (initial.documents || []).map((document) => ({
            ...document,
            submitted: Boolean(document.submitted),
            submittedAt: toInputDate(document.submittedAt),
          })),
        } : {
          ...EMPTY,
          role: prefill?.role || '',
          jobUrl: prefill?.jobUrl || '',
        }
  );
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [importUrl, setImportUrl] = useState(prefill?.jobUrl || '');
  const [importError, setImportError] = useState('');
  const [importMessage, setImportMessage] = useState('');
  const [importing, setImporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const firstField = useRef(null);

  useEffect(() => {
    firstField.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  function updatePrepTask(index, changes) {
    setForm((f) => ({
      ...f,
      prepTasks: f.prepTasks.map((task, i) => i === index ? { ...task, ...changes } : task),
    }));
  }

  function removePrepTask(index) {
    setForm((f) => ({ ...f, prepTasks: f.prepTasks.filter((_, i) => i !== index) }));
  }

  function updateRecord(key, index, changes) {
    setForm((f) => ({
      ...f,
      [key]: f[key].map((record, i) => i === index ? { ...record, ...changes } : record),
    }));
  }

  function removeRecord(key, index) {
    setForm((f) => ({ ...f, [key]: f[key].filter((_, i) => i !== index) }));
  }

  async function importFromLink() {
    setImportError('');
    setImportMessage('');
    setImporting(true);
    try {
      const { suggestion } = await api.importJobPage(importUrl.trim());
      setForm((f) => ({
        ...f,
        company: suggestion.company || f.company,
        role: suggestion.role || f.role,
        location: suggestion.location || f.location,
        jobUrl: importUrl.trim(),
      }));
      setImportMessage('Suggestions added. Review the details before saving.');
    } catch (err) {
      setImportError(err.message);
    } finally {
      setImporting(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    setServerError('');
    try {
      await onSave({
        company: form.company,
        role: form.role,
        status: form.status,
        location: form.location,
        jobUrl: form.jobUrl.trim(),
        appliedDate: form.appliedDate,
        deadline: form.deadline,
        interviewDate: form.interviewDate,
        followUpDate: form.followUpDate,
        reminderDate: form.reminderDate,
        notes: form.notes,
        prepTasks: form.prepTasks
          .filter((task) => task.title.trim())
          .map(({ title, done }) => ({ title: title.trim(), done })),
        contacts: form.contacts,
        documents: form.documents,
      });
    } catch (err) {
      setServerError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="form-title" onSubmit={submit} noValidate>
        <h2 id="form-title">{isEdit ? 'Edit application' : 'Add application'}</h2>

        {!isEdit && (
          <div className="import-box">
            <label htmlFor="import-job-url">Import from job link</label>
            <div className="import-row">
              <input
                id="import-job-url"
                type="url"
                value={importUrl}
                onChange={(e) => setImportUrl(e.target.value)}
                placeholder="https://company.com/jobs/…"
                maxLength={2048}
              />
              <button type="button" className="btn" onClick={importFromLink} disabled={importing || !importUrl.trim()}>
                {importing ? 'Reading…' : 'Suggest details'}
              </button>
            </div>
            {importError && <p className="field-error" role="alert">{importError}</p>}
            {importMessage && <p className="import-success" role="status">{importMessage}</p>}
          </div>
        )}

        <div className="grid2">
          <label>
            Company
            <input ref={firstField} value={form.company} onChange={set('company')} aria-invalid={!!errors.company} />
            {errors.company && <small className="field-error">{errors.company}</small>}
          </label>
          <label>
            Role
            <input value={form.role} onChange={set('role')} aria-invalid={!!errors.role} />
            {errors.role && <small className="field-error">{errors.role}</small>}
          </label>
          <label>
            Stage
            <select value={form.status} onChange={set('status')}>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Location
            <input value={form.location} onChange={set('location')} placeholder="Remote, Hyderabad…" />
          </label>
          <label>
            Applied on
            <input type="date" value={form.appliedDate} onChange={set('appliedDate')} />
          </label>
          <label>
            Deadline
            <input type="date" value={form.deadline} onChange={set('deadline')} />
          </label>
          <label>
            Interview date
            <input type="date" value={form.interviewDate} onChange={set('interviewDate')} />
          </label>
          <label>
            Follow-up date
            <input type="date" value={form.followUpDate} onChange={set('followUpDate')} />
          </label>
          <label>
            Reminder date
            <input type="date" value={form.reminderDate} onChange={set('reminderDate')} />
          </label>
        </div>

        <label>
          Job link
          <input value={form.jobUrl} onChange={set('jobUrl')} placeholder="https://…" aria-invalid={!!errors.jobUrl} />
          {errors.jobUrl && <small className="field-error">{errors.jobUrl}</small>}
        </label>
        <label>
          Notes
          <textarea rows="3" value={form.notes} onChange={set('notes')} maxLength={2000} />
        </label>

        <section className="record-editor" aria-labelledby="contacts-title">
          <div className="record-heading">
            <div>
              <h3 id="contacts-title">Recruiters and referrals</h3>
              <p>Keep contact details and follow-up dates with this application.</p>
            </div>
            <button
              type="button"
              className="btn small"
              disabled={form.contacts.length >= 20}
              onClick={() => setForm((f) => ({
                ...f,
                contacts: [...f.contacts, { name: '', kind: 'recruiter', title: '', organization: '', email: '', profileUrl: '', lastContacted: '', nextFollowUp: '', notes: '' }],
              }))}
            >
              Add contact
            </button>
          </div>
          {errors.contacts && <p className="field-error" role="alert">{errors.contacts}</p>}
          {form.contacts.map((contact, index) => (
            <fieldset className="record-card" key={contact._id || index}>
              <legend>Contact {index + 1}</legend>
              <div className="record-fields">
                <label>Name
                  <input value={contact.name} maxLength={100} onChange={(e) => updateRecord('contacts', index, { name: e.target.value })} />
                </label>
                <label>Relationship
                  <select value={contact.kind} onChange={(e) => updateRecord('contacts', index, { kind: e.target.value })}>
                    <option value="recruiter">Recruiter</option>
                    <option value="referral">Referral</option>
                    <option value="hiring_manager">Hiring manager</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label>Job title
                  <input value={contact.title} maxLength={100} onChange={(e) => updateRecord('contacts', index, { title: e.target.value })} />
                </label>
                <label>Organization
                  <input value={contact.organization} maxLength={100} onChange={(e) => updateRecord('contacts', index, { organization: e.target.value })} />
                </label>
                <label>Email
                  <input type="email" value={contact.email} maxLength={254} onChange={(e) => updateRecord('contacts', index, { email: e.target.value })} />
                </label>
                <label>Profile link
                  <input type="url" value={contact.profileUrl} maxLength={500} placeholder="https://…" onChange={(e) => updateRecord('contacts', index, { profileUrl: e.target.value })} />
                </label>
                <label>Last contacted
                  <input type="date" value={contact.lastContacted} onChange={(e) => updateRecord('contacts', index, { lastContacted: e.target.value })} />
                </label>
                <label>Next follow-up
                  <input type="date" value={contact.nextFollowUp} onChange={(e) => updateRecord('contacts', index, { nextFollowUp: e.target.value })} />
                </label>
              </div>
              <label>Contact notes
                <textarea rows="2" value={contact.notes} maxLength={500} onChange={(e) => updateRecord('contacts', index, { notes: e.target.value })} />
              </label>
              <button type="button" className="btn small ghost" onClick={() => removeRecord('contacts', index)}>Remove contact</button>
            </fieldset>
          ))}
          {form.contacts.length === 0 && <p className="prep-empty">No contacts added.</p>}
        </section>

        <section className="record-editor" aria-labelledby="documents-title">
          <div className="record-heading">
            <div>
              <h3 id="documents-title">Resume and cover letter</h3>
              <p>Track document versions with a private file link; files stay in your own storage.</p>
            </div>
            <button
              type="button"
              className="btn small"
              disabled={form.documents.length >= 20}
              onClick={() => setForm((f) => ({
                ...f,
                documents: [...f.documents, { type: 'resume', name: '', version: '', url: '', submitted: false, submittedAt: '', notes: '' }],
              }))}
            >
              Add document
            </button>
          </div>
          {errors.documents && <p className="field-error" role="alert">{errors.documents}</p>}
          {form.documents.map((document, index) => (
            <fieldset className="record-card" key={document._id || index}>
              <legend>Document {index + 1}</legend>
              <div className="record-fields">
                <label>Type
                  <select value={document.type} onChange={(e) => updateRecord('documents', index, { type: e.target.value })}>
                    <option value="resume">Resume</option>
                    <option value="cover-letter">Cover letter</option>
                    <option value="portfolio">Portfolio</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label>Name
                  <input value={document.name} maxLength={120} placeholder="Backend internship resume" onChange={(e) => updateRecord('documents', index, { name: e.target.value })} />
                </label>
                <label>Version
                  <input value={document.version} maxLength={60} placeholder="v2 — backend focused" onChange={(e) => updateRecord('documents', index, { version: e.target.value })} />
                </label>
                <label>File link
                  <input type="url" required value={document.url} maxLength={1000} placeholder="https://…" onChange={(e) => updateRecord('documents', index, { url: e.target.value })} />
                </label>
                <label className="record-check">
                  <input
                    type="checkbox"
                    checked={document.submitted}
                    onChange={(e) => updateRecord('documents', index, {
                      submitted: e.target.checked,
                      submittedAt: e.target.checked ? (document.submittedAt || new Date().toISOString().slice(0, 10)) : '',
                    })}
                  />
                  Submitted
                </label>
                <label>Submitted date
                  <input type="date" value={document.submittedAt} onChange={(e) => updateRecord('documents', index, { submittedAt: e.target.value })} disabled={!document.submitted} />
                </label>
              </div>
              <label>Document notes
                <textarea rows="2" value={document.notes} maxLength={500} onChange={(e) => updateRecord('documents', index, { notes: e.target.value })} />
              </label>
              <button type="button" className="btn small ghost" onClick={() => removeRecord('documents', index)}>Remove document</button>
            </fieldset>
          ))}
          {form.documents.length === 0 && <p className="prep-empty">No resume or cover-letter versions tracked.</p>}
        </section>

        <section className="prep-editor" aria-labelledby="prep-title">
          <div className="prep-heading">
            <div>
              <h3 id="prep-title">Interview preparation</h3>
              <p>Add a short checklist for this application.</p>
            </div>
            <button
              type="button"
              className="btn small"
              disabled={form.prepTasks.length >= 20}
              onClick={() => setForm((f) => ({ ...f, prepTasks: [...f.prepTasks, { title: '', done: false }] }))}
            >
              Add task
            </button>
          </div>
          {form.prepTasks.map((task, index) => (
            <div className="prep-edit-row" key={task._id || index}>
              <input
                type="checkbox"
                checked={task.done}
                onChange={(e) => updatePrepTask(index, { done: e.target.checked })}
                aria-label={`Mark ${task.title || 'task'} complete`}
              />
              <input
                value={task.title}
                onChange={(e) => updatePrepTask(index, { title: e.target.value })}
                maxLength={120}
                placeholder="Review role requirements"
                aria-label={`Interview prep task ${index + 1}`}
              />
              <button type="button" className="btn small ghost" onClick={() => removePrepTask(index)}>Remove</button>
            </div>
          ))}
          {form.prepTasks.length === 0 && <p className="prep-empty">No preparation tasks yet.</p>}
        </section>

        {serverError && <p className="banner error" role="alert">{serverError}</p>}

        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Add application'}
          </button>
        </div>
      </form>
    </div>
  );
}
