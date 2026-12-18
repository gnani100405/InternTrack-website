import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import PipelineBar from '../components/PipelineBar.jsx';
import ApplicationRow from '../components/ApplicationRow.jsx';
import ApplicationForm from '../components/ApplicationForm.jsx';
import ApplicationCalendar from '../components/ApplicationCalendar.jsx';
import ReminderCenter from '../components/ReminderCenter.jsx';
import InsightsPanel from '../components/InsightsPanel.jsx';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [applications, setApplications] = useState([]);
  const [stats, setStats] = useState(null);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('recent');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | application object
  const [prefill, setPrefill] = useState(null);
  const [view, setView] = useState('applications');
  const [exporting, setExporting] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    if (searchParams.get('add') !== '1') return;
    let jobUrl = searchParams.get('url') || '';
    const encodedUrl = searchParams.get('url64');
    if (encodedUrl) {
      try {
        const base64 = encodedUrl.replace(/-/g, '+').replace(/_/g, '/');
        jobUrl = atob(base64.padEnd(base64.length + ((4 - base64.length % 4) % 4), '='));
      } catch {
        setError('Could not read the bookmarklet link. Enter the job URL manually.');
      }
    }
    setPrefill({
      jobUrl,
      role: searchParams.get('title') || '',
    });
    setEditing('new');
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  // Wait for a pause in typing before hitting the API
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadStats = useCallback(() => api.stats().then(setStats).catch((e) => setError(e.message)), []);

  const loadList = useCallback(async () => {
    try {
      const res = await api.listApplications({ status, q, sort });
      setApplications(res.applications);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [status, q, sort]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const refresh = () => Promise.all([loadList(), loadStats()]);

  async function save(data) {
    if (editing === 'new') await api.createApplication(data);
    else await api.updateApplication(editing._id, data);
    setEditing(null);
    await refresh();
  }

  async function changeStatus(app, next) {
    try {
      await api.updateApplication(app._id, { status: next });
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  }

  async function remove(app) {
    try {
      await api.deleteApplication(app._id);
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  }

  async function addActivity(app, text) {
    try {
      await api.addApplicationActivity(app._id, text);
      await refresh();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }

  async function togglePrepTask(app, index, done) {
    try {
      const prepTasks = (app.prepTasks || []).map((task, i) => ({
        title: task.title,
        done: i === index ? done : task.done,
      }));
      await api.updateApplication(app._id, { prepTasks });
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  }

  async function handleReminderAction(event, action) {
    try {
      await api.updateReminderAction(event.applicationId, {
        field: event.field,
        contactId: event.contactId,
        date: event.date,
        action,
      });
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  }

  async function downloadBackup(format) {
    setError('');
    setExporting(format);
    try {
      const blob = await api.exportApplications(format);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = format === 'csv' ? 'interntrack-applications.csv' : 'interntrack-backup.json';
      link.hidden = true;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e.message);
    } finally {
      setExporting('');
    }
  }

  const filtering = Boolean(status || q);
  const summary = stats
    ? `${stats.total} tracked${stats.dueSoon ? `, ${stats.dueSoon} with a deadline in the next 7 days` : ''}.`
    : '';

  return (
    <div className="shell">
      <header className="topbar">
        <span className="wordmark">InternTrack</span>
        <div className="who">
          <span>{user.name}</span>
          <button className="btn small ghost" onClick={logout}>Sign out</button>
        </div>
      </header>

      <main>
        <section className="intro">
          <div>
            <h1>{view === 'calendar' ? 'Application calendar' : 'Your applications'}</h1>
            <p className="summary" aria-live="polite">{summary}</p>
          </div>
          <div className="intro-actions">
            <div className="view-switch" role="group" aria-label="Dashboard view">
              <button className={`btn small${view === 'applications' ? ' active' : ''}`} aria-pressed={view === 'applications'} onClick={() => setView('applications')}>Applications</button>
              <button className={`btn small${view === 'calendar' ? ' active' : ''}`} aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>Calendar</button>
            </div>
            <Link className="btn small" to="/connectors">Connectors</Link>
            <button className="btn primary" onClick={() => { setPrefill(null); setEditing('new'); }}>Add application</button>
          </div>
        </section>

        {error && <p className="banner error" role="alert">{error}</p>}

        <div className="dashboard-extras">
          <InsightsPanel stats={stats} exporting={exporting} onExport={downloadBackup} />
          <ReminderCenter
            agenda={stats?.agenda || []}
            userId={user.id}
            onReminderAction={handleReminderAction}
          />
        </div>

        {view === 'calendar' ? (
          <ApplicationCalendar applications={applications} />
        ) : (
          <>
            <PipelineBar stats={stats} active={status} onSelect={setStatus} />

            <div className="toolbar">
              <label className="search">
                <span className="sr-only">Search applications</span>
                <input
                  type="search"
                  placeholder="Search company, role or location"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <label className="sort">
                Sort by
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="recent">Recently updated</option>
                  <option value="deadline">Nearest deadline</option>
                  <option value="applied">Applied date</option>
                  <option value="company">Company A–Z</option>
                </select>
              </label>
              {filtering && (
                <button
                  className="btn small ghost"
                  onClick={() => {
                    setStatus('');
                    setSearch('');
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>

            {loading ? (
              <div className="loading-list" aria-label="Loading applications">
                <div className="loading-row" /><div className="loading-row" /><div className="loading-row" />
              </div>
            ) : applications.length === 0 ? (
              <div className="empty">
                {filtering ? (
                  <p>No applications match these filters.</p>
                ) : (
                  <>
                    <p>No applications yet. Add the first role you are applying to and it will show up in your pipeline.</p>
                    <button className="btn primary" onClick={() => setEditing('new')}>Add application</button>
                  </>
                )}
              </div>
            ) : (
              <ul className="rows">
                {applications.map((app) => (
                  <ApplicationRow
                    key={app._id}
                    app={app}
                    onStatusChange={changeStatus}
                    onEdit={setEditing}
                    onDelete={remove}
                    onAddActivity={addActivity}
                    onTogglePrepTask={togglePrepTask}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </main>

      {editing && (
        <ApplicationForm
          initial={editing === 'new' ? null : editing}
          prefill={editing === 'new' ? prefill : null}
          onSave={save}
          onClose={() => { setEditing(null); setPrefill(null); }}
        />
      )}
    </div>
  );
}
