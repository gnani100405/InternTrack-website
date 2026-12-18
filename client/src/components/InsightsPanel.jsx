const METRICS = [
  ['responseRate', 'Response rate', 'Stages moved beyond Applied'],
  ['interviewRate', 'Interview rate', 'Applications at Interview or Offer'],
  ['offerRate', 'Offer rate', 'Applications currently at Offer'],
];

export default function InsightsPanel({ stats, exporting, onExport }) {
  return (
    <section className="insights-panel" aria-labelledby="insights-title">
      <div className="panel-heading">
        <div>
          <h2 id="insights-title">Application insights</h2>
          <p>Based on your current pipeline stages.</p>
        </div>
        <span className="insight-total">{stats?.total || 0} tracked</span>
      </div>
      <div className="metrics-grid">
        {METRICS.map(([key, title, description]) => {
          const value = stats?.[key] || 0;
          return (
            <div className="metric-card" key={key}>
              <strong>{stats ? `${value}%` : '—'}</strong>
              <span>{title}</span>
              <small>{description}</small>
              <progress max="100" value={value} aria-label={`${title}: ${value}%`} />
            </div>
          );
        })}
      </div>
      <div className="backup-actions">
        <span>Back up your application data</span>
        <button type="button" className="btn small" disabled={exporting} onClick={() => onExport('json')}>
          {exporting === 'json' ? 'Preparing…' : 'Download JSON'}
        </button>
        <button type="button" className="btn small" disabled={exporting} onClick={() => onExport('csv')}>
          {exporting === 'csv' ? 'Preparing…' : 'Download CSV'}
        </button>
      </div>
    </section>
  );
}
