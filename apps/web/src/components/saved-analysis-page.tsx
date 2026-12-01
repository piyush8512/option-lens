'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { AnalysisResultsPanel } from './analysis-results-panel';
import { Analysis, Chain, UserSession } from './workspace-types';

type StoredAnalysis = {
  _id: string;
  chainId: string;
  input: { spot: number; lotSize: number };
  result: Omit<Analysis, 'id'>;
};

export function SavedAnalysisPage({ analysisId }: { analysisId: string }) {
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [chain, setChain] = useState<Pick<Chain, 'symbol' | 'expiry' | 'spot' | 'lotSize'> | null>(null);
  const [marketContext, setMarketContext] = useState<{ spot: number; lotSize: number } | null>(null);
  const [busy, setBusy] = useState('load');
  const [explanation, setExplanation] = useState('');
  const [error, setError] = useState('');
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('optionlens-session');
    if (!saved) {
      setError('Sign in from the workspace to view this saved analysis.');
      setBusy('');
      return;
    }
    try {
      const session = JSON.parse(saved) as UserSession;
      setToken(session.token);
      void apiRequest<StoredAnalysis>(`/analysis/${analysisId}`, session.token)
        .then(async (stored) => {
          setAnalysis({ ...stored.result, id: stored._id });
          setMarketContext(stored.input);
          const uploadedChain = await apiRequest<Chain>(`/chains/${stored.chainId}`, session.token).catch(
            () => null,
          );
          if (uploadedChain) setChain(uploadedChain);
        })
        .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load this analysis'))
        .finally(() => setBusy(''));
    } catch {
      setError('Your saved sign-in session is invalid. Return to the workspace and sign in again.');
      setBusy('');
    }
  }, [analysisId]);

  async function explain() {
    if (!token || !analysis) return;
    setBusy('explain');
    setError('');
    try {
      const result = await apiRequest<{ explanation: string }>('/explain', token, {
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

  return (
    <main className="app-shell analysis-page-shell">
      <section className="main-area analysis-page-area">
        <div className="content">
          <Link className="button secondary" href="/">
            ← Back to workspace
          </Link>
          <div className="welcome-row">
            <div>
              <span className="eyebrow">SAVED ANALYSIS</span>
              <h1>Analysis result</h1>
              <p>This result is loaded from your saved snapshot.</p>
            </div>
            {chain && (
              <div className="snapshot-pill">
                <b>{chain.symbol}</b>
                <small>{chain.expiry}</small>
              </div>
            )}
          </div>
          {busy === 'load' && <p className="muted">Loading saved analysis…</p>}
          {error && (
            <div className="notice error">
              <pre>{error}</pre>
            </div>
          )}
          <AnalysisResultsPanel
            analysis={analysis}
            symbol={chain?.symbol}
            expiry={chain?.expiry}
            spot={chain?.spot ?? marketContext?.spot}
            lotSize={chain?.lotSize ?? marketContext?.lotSize ?? 50}
            busy={busy}
            explanation={explanation}
            onExplain={explain}
          />
        </div>
      </section>
    </main>
  );
}
