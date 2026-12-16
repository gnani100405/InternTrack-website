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
  notes: '',
};

function validate(f) {
  const errors = {};
  if (!f.company.trim()) errors.company = 'Enter the company name';
  if (!f.role.trim()) errors.role = 'Enter the role';
  if (f.jobUrl && !/^https?:\/\/\S+$/i.test(f.jobUrl.trim())) errors.jobUrl = 'Link must start with http:// or https://';
  return errors;
}

export default function ApplicationForm({ initial, onSave, onClose }) {
  const isEdit = Boolean(initial);
  const [form, setForm] = useState(() =>
    initial
      ? { ...EMPTY, ...initial, appliedDate: toInputDate(initial.appliedDate), deadline: toInputDate(initial.deadline) }
      : EMPTY
  );
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [importUrl, setImportUrl] = useState('');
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
        notes: form.notes,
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
