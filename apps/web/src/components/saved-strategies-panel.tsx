import { SavedStrategy } from './workspace-types';

export function SavedStrategiesPanel({ strategies }: { strategies: SavedStrategy[] }) {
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
            <article key={item.id}>
              <span className="saved-icon">⌁</span>
              <div>
                <b>{item.name}</b>
                <small>{item.legs.map((leg) => `${leg.side} ${leg.strike} ${leg.type}`).join(' · ')}</small>
              </div>
              <span>{item.legs.length} legs</span>
            </article>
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
