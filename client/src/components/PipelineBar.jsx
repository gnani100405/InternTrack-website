import { STATUSES } from '../utils.js';

// The stage counts double as the filter: click a stage to show only those applications.
export default function PipelineBar({ stats, active, onSelect }) {
  return (
    <div className="pipeline" role="group" aria-label="Filter by stage">
      {STATUSES.map((s) => {
        const count = stats?.counts?.[s] ?? 0;
        const isActive = active === s;
        return (
          <button
            key={s}
            type="button"
            data-status={s}
            className={`stage${isActive ? ' active' : ''}`}
            style={{ flexGrow: Math.max(count, 0.6) }}
            aria-pressed={isActive}
            onClick={() => onSelect(isActive ? '' : s)}
          >
            <span className="stage-bar" />
            <span className="stage-count">{count}</span>
            <span className="stage-name">{s}</span>
          </button>
        );
      })}
    </div>
  );
}
