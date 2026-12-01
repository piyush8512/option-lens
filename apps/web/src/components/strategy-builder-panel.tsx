'use client';

import { FormEvent } from 'react';
import { Chain, Leg, OptionType, Side } from './workspace-types';

type StrategyBuilderPanelProps = {
  chain: Chain | null;
  legs: Leg[];
  strikeOptions: number[];
  strategyName: string;
  savedCount: number;
  busy: string;
  onLegsChange: (legs: Leg[]) => void;
  onPreset: (preset: 'straddle' | 'spread' | 'condor') => void;
  onAddLeg: () => void;
  onNameChange: (name: string) => void;
  onSave: () => void;
  onViewSaved: () => void;
  onAnalyze: (event: FormEvent) => void;
};

function updateLeg(legs: Leg[], index: number, update: Partial<Leg>): Leg[] {
  return legs.map((leg, legIndex) => (legIndex === index ? { ...leg, ...update } : leg));
}

export function StrategyBuilderPanel(props: StrategyBuilderPanelProps) {
  const {
    chain,
    legs,
    strikeOptions,
    strategyName,
    savedCount,
    busy,
    onLegsChange,
    onPreset,
    onAddLeg,
    onNameChange,
    onSave,
    onViewSaved,
    onAnalyze,
  } = props;
  return (
    <section className={`panel builder-panel ${!chain ? 'panel-muted' : ''}`} id="builder">
      <div className="section-heading">
        <div className="step-number">02</div>
        <div>
          <h3>Strategy builder</h3>
          <p>Combine one to four option legs from your uploaded chain.</p>
        </div>
        <span className="section-kicker">{legs.length} / 4 LEGS</span>
      </div>
      {!chain ? (
        <div className="empty-inline">
          <span>↥</span>
          <p>Upload a chain to start adding strategy legs.</p>
        </div>
      ) : (
        <>
          <div className="presets">
            <span>QUICK START</span>
            <button onClick={() => onPreset('straddle')}>Long straddle</button>
            <button onClick={() => onPreset('spread')}>Bull call spread</button>
            <button onClick={() => onPreset('condor')}>Iron condor</button>
          </div>
          <div className="legs-table-wrap">
            <table className="legs-table">
              <thead>
                <tr>
                  <th>POSITION</th>
                  <th>OPTION</th>
                  <th>STRIKE</th>
                  <th>LOTS</th>
                  <th>CHAIN LTP</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {legs.map((leg, index) => {
                  const quote = chain.rows.find(
                    (row) => row.strike === Number(leg.strike) && row.type === leg.type,
                  );
                  return (
                    <tr key={index}>
                      <td>
                        <select
                          aria-label={`Leg ${index + 1} side`}
                          className={`side-select ${leg.side.toLowerCase()}`}
                          value={leg.side}
                          onChange={(event) =>
                            onLegsChange(updateLeg(legs, index, { side: event.target.value as Side }))
                          }
                        >
                          <option>BUY</option>
                          <option>SELL</option>
                        </select>
                      </td>
                      <td>
                        <select
                          aria-label={`Leg ${index + 1} option type`}
                          value={leg.type}
                          onChange={(event) =>
                            onLegsChange(updateLeg(legs, index, { type: event.target.value as OptionType }))
                          }
                        >
                          <option>CE</option>
                          <option>PE</option>
                        </select>
                      </td>
                      <td>
                        <select
                          aria-label={`Leg ${index + 1} strike`}
                          value={leg.strike}
                          onChange={(event) =>
                            onLegsChange(updateLeg(legs, index, { strike: Number(event.target.value) }))
                          }
                        >
                          {strikeOptions.map((strike) => (
                            <option key={strike} value={strike}>
                              {strike.toLocaleString('en-IN')}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          aria-label={`Leg ${index + 1} lots`}
                          type="number"
                          min="1"
                          max="100"
                          value={leg.lots}
                          onChange={(event) =>
                            onLegsChange(updateLeg(legs, index, { lots: Number(event.target.value) }))
                          }
                        />
                      </td>
                      <td className="ltp-cell">
                        {quote ? `₹${Math.round(quote.ltp).toLocaleString('en-IN')}` : '—'}
                      </td>
                      <td>
                        <button
                          className="remove-leg"
                          aria-label="Remove leg"
                          disabled={legs.length <= 1}
                          onClick={() => onLegsChange(legs.filter((_, legIndex) => legIndex !== index))}
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="builder-footer">
            <button className="add-leg" onClick={onAddLeg} disabled={legs.length >= 4}>
              ＋ Add a leg
            </button>
            <div className="save-controls">
              <input
                aria-label="Strategy name"
                value={strategyName}
                onChange={(event) => onNameChange(event.target.value)}
              />
              <button className="button secondary" onClick={onSave} disabled={busy === 'save'}>
                ▤ Save
              </button>
              <button className="button secondary" type="button" onClick={onViewSaved}>
                View saved ({savedCount})
              </button>
              <button className="button primary" onClick={onAnalyze} disabled={busy === 'analyze'}>
                {busy === 'analyze' ? 'Calculating…' : 'Analyze strategy'} <span>→</span>
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
