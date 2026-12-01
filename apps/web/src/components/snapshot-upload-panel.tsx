'use client';

import { FormEvent } from 'react';
import { Chain } from './workspace-types';

type SnapshotUploadPanelProps = {
  chain: Chain | null;
  symbol: string;
  spot: string;
  lotSize: string;
  snapshotTime: string;
  file: File | null;
  busy: boolean;
  loadingSample: boolean;
  onSymbolChange: (value: string) => void;
  onSpotChange: (value: string) => void;
  onLotSizeChange: (value: string) => void;
  onSnapshotTimeChange: (value: string) => void;
  onFileChange: (file: File | null) => void;
  onLoadSample: () => void;
  onSubmit: (event: FormEvent) => void;
};

export function SnapshotUploadPanel(props: SnapshotUploadPanelProps) {
  const {
    chain,
    symbol,
    spot,
    lotSize,
    snapshotTime,
    file,
    busy,
    loadingSample,
    onSymbolChange,
    onSpotChange,
    onLotSizeChange,
    onSnapshotTimeChange,
    onFileChange,
    onLoadSample,
    onSubmit,
  } = props;
  return (
    <section className="panel upload-panel">
      <div className="section-heading">
        <div className="step-number">01</div>
        <div>
          <h3>Market snapshot</h3>
          <p>Upload a CSV option chain and set its market context.</p>
        </div>
        <span className="section-kicker">
          {chain ? `${chain.rows.length} CONTRACTS` : 'CSV · UP TO 5 MB'}
        </span>
      </div>
      <form onSubmit={onSubmit}>
        <div className="upload-grid">
          <label>
            Underlying
            <input
              value={symbol}
              onChange={(event) => onSymbolChange(event.target.value.toUpperCase())}
              required
              placeholder="NIFTY"
            />
          </label>
          <label>
            Spot price (₹)
            <input
              type="number"
              step="0.05"
              min="0.05"
              value={spot}
              onChange={(event) => onSpotChange(event.target.value)}
              required
            />
          </label>
          <label>
            Lot size
            <input
              type="number"
              step="1"
              min="1"
              value={lotSize}
              onChange={(event) => onLotSizeChange(event.target.value)}
              required
            />
          </label>
          <label>
            Snapshot time (IST)
            <input
              type="datetime-local"
              value={snapshotTime}
              onChange={(event) => onSnapshotTimeChange(event.target.value)}
              required
            />
          </label>
        </div>
        <div className="upload-actions">
          <label className="file-pick">
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => onFileChange(event.target.files?.[0] ?? null)}
            />
            <span className="file-icon">↑</span>
            <span>
              <b>{file?.name ?? 'Choose an option chain CSV'}</b>
              <small>
                {file
                  ? `${(file.size / 1024).toFixed(0)} KB selected`
                  : 'symbol, expiry, strike, type, ltp, bid, ask, oi'}
              </small>
            </span>
            <span className="browse">Browse</span>
          </label>
          <button
            className="button secondary sample-load-button"
            type="button"
            onClick={onLoadSample}
            disabled={busy || loadingSample}
          >
            {loadingSample ? 'Loading sample…' : 'Load sample CSV'}
          </button>
          <button className="button primary" disabled={busy || !file}>
            {busy ? 'Validating…' : chain ? 'Load new snapshot' : 'Upload snapshot'} <span>→</span>
          </button>
        </div>
      </form>
    </section>
  );
}
