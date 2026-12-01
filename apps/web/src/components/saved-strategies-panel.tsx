import { SavedStrategy } from './workspace-types';

export function SavedStrategiesPanel({
  strategies,
  onSelect,
  loading,
}: {
  strategies: SavedStrategy[];
  onSelect: (strategy: SavedStrategy) => void;
  loading: boolean;
}) {
  return (
    <section className="panel saved-panel" id="saved">
      <div className="section-heading">
        <div className="step-number">03</div>
        <div>
          <h3>Saved strategies</h3>
          <p>Your strategy definitions, ready to review.</p>
        </div>
        <span className="section-kicker">{strategies.length} SAVED</span>
      </div>
      {strategies.length ? (
        <div className="saved-list">
          {strategies.map((item) => (
            <button
              className="saved-strategy-button"
              key={item.id}
              type="button"
              disabled={loading}
              onClick={() => onSelect(item)}
            >
              <span className="saved-icon">⌁</span>
              <div>
                <b>{item.name}</b>
                <small>{item.legs.map((leg) => `${leg.side} ${leg.strike} ${leg.type}`).join(' · ')}</small>
              </div>
              <span>{loading ? 'Loading…' : `${item.legs.length} legs · Load`}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="empty-inline">
          <span>▤</span>
          <p>Save a strategy to keep its legs in your workspace.</p>
        </div>
      )}
    </section>
  );
}
