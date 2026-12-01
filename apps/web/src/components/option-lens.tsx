'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { currentIndiaDateTimeLocal, localDateTimeToIndiaIso } from '@/lib/india-time';
import { AnalysisResultsPanel } from './analysis-results-panel';
import { AuthScreen } from './auth-screen';
import { SavedStrategiesPanel } from './saved-strategies-panel';
import { SnapshotUploadPanel } from './snapshot-upload-panel';
import { StrategyBuilderPanel } from './strategy-builder-panel';
import { Analysis, Chain, Leg, SavedStrategy, UserSession } from './workspace-types';

const defaultLeg = (): Leg => ({ side: 'BUY', type: 'CE', strike: 24000, lots: 1 });

function money(value: number | string): string {
  return typeof value === 'number' ? `₹${Math.round(value).toLocaleString('en-IN')}` : value;
}

export function OptionLens() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [chain, setChain] = useState<Chain | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [symbol, setSymbol] = useState('NIFTY');
  const [spot, setSpot] = useState('24000');
  const [lotSize, setLotSize] = useState('50');
  const [snapshotTime, setSnapshotTime] = useState(currentIndiaDateTimeLocal());
  const [legs, setLegs] = useState<Leg[]>([defaultLeg()]);
  const [strategyName, setStrategyName] = useState('My strategy');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [explanation, setExplanation] = useState('');
  const [savedStrategies, setSavedStrategies] = useState<SavedStrategy[]>([]);
  const [loadingSample, setLoadingSample] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const loadChain = useCallback(
    async (id: string, token = session?.token) => {
      if (!token) return null;
      const loaded = await apiRequest<Chain>(`/chains/${id}`, token);
      setChain(loaded);
      setSpot(String(loaded.spot));
      setLotSize(String(loaded.lotSize));
      setSymbol(loaded.symbol);
      setLegs([{ ...defaultLeg(), strike: loaded.rows[0]?.strike ?? loaded.spot }]);
      return loaded;
    },
    [session?.token],
  );

  useEffect(() => {
    const saved = localStorage.getItem('optionlens-session');
    if (saved) setSession(JSON.parse(saved) as UserSession);
  }, []);

  useEffect(() => {
    if (!session) return;
    const remembered = localStorage.getItem('optionlens-chain-id');
    if (remembered) void loadChain(remembered, session.token);
    void apiRequest<typeof savedStrategies>('/strategies', session.token)
      .then(setSavedStrategies)
      .catch(() => undefined);
  }, [session, loadChain]);

  const strikeOptions = useMemo(
    () =>
      chain?.rows
        .map((row) => row.strike)
        .filter((strike, index, all) => all.indexOf(strike) === index)
        .sort((a, b) => a - b) ?? [],
    [chain],
  );

  async function authenticate(
    mode: 'login' | 'signup' | 'demo',
    loginEmail = email,
    loginPassword = password,
  ) {
    setError('');
    setBusy('auth');
    try {
      const result = await apiRequest<{ accessToken: string; user: { id: string; email: string } }>(
        mode === 'demo' ? '/auth/demo' : `/auth/${mode}`,
        null,
        {
          method: 'POST',
          ...(mode === 'demo'
            ? {}
            : { body: JSON.stringify({ email: loginEmail, password: loginPassword }) }),
        },
      );
      const next = { ...result.user, token: result.accessToken };
      localStorage.setItem('optionlens-session', JSON.stringify(next));
      setSession(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not sign in');
    } finally {
      setBusy('');
    }
  }

  async function submitAuth(event: FormEvent) {
    event.preventDefault();
    await authenticate(authMode, email, password);
  }

  async function useDemoAccount() {
    await authenticate('demo');
  }

  async function uploadSnapshot(
    snapshotFile: File,
    metadata: { symbol: string; spot: string; lotSize: string; snapshotTime: string },
  ) {
    if (!session) return;
    setError('');
    setBusy('upload');
    const form = new FormData();
    form.set('file', snapshotFile);
    form.set('symbol', metadata.symbol);
    form.set('spot', metadata.spot);
    form.set('lotSize', metadata.lotSize);
    try {
      form.set('snapshotTime', localDateTimeToIndiaIso(metadata.snapshotTime));
      const uploaded = await apiRequest<{ id: string }>('/chains', session.token, {
        method: 'POST',
        body: form,
      });
      await loadChain(uploaded.id);
      localStorage.setItem('optionlens-chain-id', uploaded.id);
      setAnalysis(null);
      setExplanation('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Upload failed');
    } finally {
      setBusy('');
    }
  }

  async function uploadChain(event: FormEvent) {
    event.preventDefault();
    if (!file || !session) return;
    await uploadSnapshot(file, { symbol, spot, lotSize, snapshotTime });
  }

  async function loadSampleCsv() {
    setError('');
    setLoadingSample(true);
    try {
      const response = await fetch('/sample-option-chain.csv');
      if (!response.ok) throw new Error('Could not load the sample CSV.');
      const sample = await response.blob();
      const sampleFile = new File([sample], 'sample-option-chain.csv', { type: 'text/csv' });
      setFile(sampleFile);
      setSymbol('NIFTY');
      setSpot('24000');
      setLotSize('50');
      setSnapshotTime('2026-12-01T12:34');
      await uploadSnapshot(sampleFile, {
        symbol: 'NIFTY',
        spot: '24000',
        lotSize: '50',
        snapshotTime: '2026-12-01T12:34',
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the sample CSV.');
    } finally {
      setLoadingSample(false);
    }
  }

  function addLeg() {
    if (legs.length >= 4) return;
    setLegs([...legs, { ...defaultLeg(), strike: strikeOptions[0] ?? Number(spot) }]);
  }

  function applyPreset(preset: 'straddle' | 'spread' | 'condor') {
    if (!chain || !strikeOptions.length) return;
    const atm = strikeOptions.reduce(
      (nearest, strike) =>
        Math.abs(strike - chain.spot) < Math.abs(nearest - chain.spot) ? strike : nearest,
      strikeOptions[0],
    );
    const above = strikeOptions.find((strike) => strike > atm) ?? atm;
    const below = [...strikeOptions].reverse().find((strike) => strike < atm) ?? atm;
    if (preset === 'straddle')
      setLegs([
        { side: 'BUY', type: 'CE', strike: atm, lots: 1 },
        { side: 'BUY', type: 'PE', strike: atm, lots: 1 },
      ]);
    if (preset === 'spread')
      setLegs([
        { side: 'BUY', type: 'CE', strike: atm, lots: 1 },
        { side: 'SELL', type: 'CE', strike: above, lots: 1 },
      ]);
    if (preset === 'condor') {
      const lowerWing = [...strikeOptions].reverse().find((strike) => strike < below) ?? below;
      const upperWing = strikeOptions.find((strike) => strike > above) ?? above;
      setLegs([
        { side: 'BUY', type: 'PE', strike: lowerWing, lots: 1 },
        { side: 'SELL', type: 'PE', strike: below, lots: 1 },
        { side: 'SELL', type: 'CE', strike: above, lots: 1 },
        { side: 'BUY', type: 'CE', strike: upperWing, lots: 1 },
      ]);
    }
  }

  async function runAnalysis(event: FormEvent) {
    event.preventDefault();
    if (!session || !chain) return;
    setError('');
    setBusy('analyze');
    setExplanation('');
    try {
      const result = await apiRequest<Analysis>('/analysis', session.token, {
        method: 'POST',
        body: JSON.stringify({ chainId: chain.id, legs }),
      });
      setAnalysis(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Analysis failed');
    } finally {
      setBusy('');
    }
  }

  async function saveStrategy() {
    if (!session || !chain) return;
    setBusy('save');
    setError('');
    try {
      await apiRequest('/strategies', session.token, {
        method: 'POST',
        body: JSON.stringify({ name: strategyName, chainId: chain.id, legs }),
      });
      setSavedStrategies(await apiRequest<typeof savedStrategies>('/strategies', session.token));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save strategy');
    } finally {
      setBusy('');
    }
  }

  function viewSavedStrategies() {
    document.getElementById('saved')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function loadSavedStrategy(strategy: SavedStrategy) {
    if (!session) return;
    setBusy('load-strategy');
    setError('');
    try {
      const sourceChain = strategy.chainId
        ? await loadChain(strategy.chainId, session.token)
        : chain;
      if (!sourceChain) {
        throw new Error('Upload an option-chain snapshot before loading this older saved strategy.');
      }

      const mismatchedExpiry = strategy.legs.find(
        (leg) => leg.expiry && leg.expiry !== sourceChain.expiry,
      );
      if (mismatchedExpiry) {
        throw new Error(
          `This strategy uses expiry ${mismatchedExpiry.expiry}, which does not match its saved option chain.`,
        );
      }

      const missingLeg = strategy.legs.find(
        (leg) => !sourceChain.rows.some((row) => row.strike === leg.strike && row.type === leg.type),
      );
      if (missingLeg) {
        throw new Error(`The saved option chain does not contain ${missingLeg.strike} ${missingLeg.type}.`);
      }

      setStrategyName(strategy.name);
      setLegs(
        strategy.legs.map(({ side, type, strike, lots }) => ({ side, type, strike, lots })),
      );
      setAnalysis(null);
      setExplanation('');
      document.getElementById('builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load this saved strategy.');
    } finally {
      setBusy('');
    }
  }

  async function explainStrategy() {
    if (!session || !analysis) return;
    setBusy('explain');
    setError('');
    try {
      const result = await apiRequest<{ explanation: string }>('/explain', session.token, {
        method: 'POST',
        body: JSON.stringify({ id: analysis.id }),
      });
      setExplanation(result.explanation);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not explain this strategy');
    } finally {
      setBusy('');
    }
  }

  function signOut() {
    localStorage.removeItem('optionlens-session');
    setSession(null);
    setChain(null);
    setAnalysis(null);
    setSavedStrategies([]);
  }

  if (!session) {
    return (
      <AuthScreen
        authMode={authMode}
        email={email}
        password={password}
        busy={busy === 'auth'}
        error={error}
        onEmailChange={setEmail}
        onPasswordChange={setPassword}
        onSubmit={submitAuth}
        onUseDemoAccount={useDemoAccount}
        onToggleMode={() => {
          setAuthMode(authMode === 'login' ? 'signup' : 'login');
          setError('');
        }}
      />
    );
  }

  return (
    <main className="app-shell">
      <section className="main-area" id="top">
        <header className="topbar">
          <a className="brand" href="#top">
            <span className="brand-mark">O</span>
            <span>OptionLens</span>
          </a>
          <div className="topbar-right">
            <span className="top-date">
              {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date())}
            </span>
            <button className="profile-menu" onClick={signOut} aria-label={`Sign out ${session.email}`}>
              <span className="avatar">{session.email[0].toUpperCase()}</span>
              <span className="profile-copy">
                <b>{session.email}</b>
                <small>Sign out</small>
              </span>
            </button>
          </div>
        </header>
        <div className="content">
          <div className="welcome-row">
            <div>
              <span className="eyebrow">OPTIONS WORKSPACE</span>
              <h2>Build with a clearer view.</h2>
              <p>Load a market snapshot, shape your position and inspect the payoff from every angle.</p>
            </div>
            {chain && (
              <div className="snapshot-pill">
                <span className="snapshot-icon">⌖</span>
                <span>
                  <b>{chain.symbol}</b>
                  <small>
                    {chain.expiry} · Spot {money(chain.spot)}
                  </small>
                </span>
                <i />{' '}
              </div>
            )}
          </div>
          {error && (
            <div className="notice error global-error">
              <span>!</span>
              <pre>{error}</pre>
              <button onClick={() => setError('')}>×</button>
            </div>
          )}

          <SnapshotUploadPanel
            chain={chain}
            symbol={symbol}
            spot={spot}
            lotSize={lotSize}
            snapshotTime={snapshotTime}
            file={file}
            busy={busy === 'upload'}
            loadingSample={loadingSample}
            onSymbolChange={setSymbol}
            onSpotChange={setSpot}
            onLotSizeChange={setLotSize}
            onSnapshotTimeChange={setSnapshotTime}
            onFileChange={setFile}
            onLoadSample={loadSampleCsv}
            onSubmit={uploadChain}
          />

          <StrategyBuilderPanel
            chain={chain}
            legs={legs}
            strikeOptions={strikeOptions}
            strategyName={strategyName}
            savedCount={savedStrategies.length}
            busy={busy}
            onLegsChange={setLegs}
            onPreset={applyPreset}
            onAddLeg={addLeg}
            onNameChange={setStrategyName}
            onSave={saveStrategy}
            onViewSaved={viewSavedStrategies}
            onAnalyze={runAnalysis}
          />

          <AnalysisResultsPanel
            analysis={analysis}
            symbol={chain?.symbol}
            expiry={chain?.expiry}
            spot={chain?.spot}
            lotSize={chain?.lotSize ?? 50}
            busy={busy}
            explanation={explanation}
            onExplain={explainStrategy}
          />

          <SavedStrategiesPanel
            strategies={savedStrategies}
            onSelect={loadSavedStrategy}
            loading={busy === 'load-strategy'}
          />
        </div>
      </section>
    </main>
  );
}
