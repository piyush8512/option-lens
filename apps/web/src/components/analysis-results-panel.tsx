'use client';

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Link from 'next/link';
import { Analysis } from './workspace-types';

type AnalysisResultsPanelProps = {
  analysis: Analysis | null;
  symbol?: string;
  expiry?: string;
  spot?: number;
  busy: string;
  explanation: string;
  onExplain: () => void;
};

function money(value: number | string): string {
  return typeof value === 'number' ? `₹${Math.round(value).toLocaleString('en-IN')}` : value;
}

function number(value: number | null | undefined, digits = 3): string {
  return value === null || value === undefined ? '—' : value.toFixed(digits);
}

function expiryPnl(points: Array<{ spot: number; pnl: number }>, spot: number): number {
  if (points.length < 2) return points[0]?.pnl ?? 0;
  for (let index = 0; index < points.length - 1; index += 1) {
    const left = points[index];
    const right = points[index + 1];
    if (spot <= right.spot) {
      const ratio = (spot - left.spot) / (right.spot - left.spot);
      return left.pnl + (right.pnl - left.pnl) * ratio;
    }
  }
  const last = points[points.length - 1];
  const previous = points[points.length - 2];
  const slope = (last.pnl - previous.pnl) / (last.spot - previous.spot);
  return last.pnl + slope * (spot - last.spot);
}

export function AnalysisResultsPanel({
  analysis,
  symbol,
  expiry,
  spot,
  busy,
  explanation,
  onExplain,
}: AnalysisResultsPanelProps) {
  if (!analysis) return null;
  const hasTodayCurve = analysis.todayCurveStatus === 'available' && analysis.todayCurve.length > 0;
  const chartSpots = hasTodayCurve
    ? analysis.todayCurve.map((point) => point.spot)
    : spot
      ? Array.from({ length: 61 }, (_, index) =>
          Math.max(0.01, spot * 0.7 + ((spot * 0.6) / 60) * index),
        )
      : analysis.payoff.points.map((point) => point.spot);
  const chartData = chartSpots.map((chartSpot, index) => ({
    spot: chartSpot,
    expiry: expiryPnl(analysis.payoff.points, chartSpot),
    ...(hasTodayCurve ? { today: analysis.todayCurve[index].pnl } : {}),
  }));
  return (
    <section className="results" id="results">
      <div className="results-title">
        <div>
          <span className="eyebrow">
            ANALYSIS · {symbol} {expiry}
          </span>
          <h2>Risk, made visible.</h2>
          <p>Black–Scholes theoretical value at snapshot time and exact expiry payoff.</p>
        </div>
        <div className="results-actions">
          <Link className="button secondary" href={`/analysis/${analysis.id}`}>
            Open saved result ↗
          </Link>
          <button
            className="button secondary explain-button"
            onClick={onExplain}
            disabled={busy === 'explain'}
          >
            {busy === 'explain' ? 'Thinking…' : '✳ Explain this strategy'}
          </button>
        </div>
      </div>
      <div className="metric-grid">
        <article className="metric-card profit">
          <span>MAXIMUM PROFIT</span>
          <b>{money(analysis.payoff.maxProfit)}</b>
          <small>At expiration</small>
        </article>
        <article className="metric-card loss">
          <span>MAXIMUM LOSS</span>
          <b>
            {typeof analysis.payoff.maxLoss === 'string'
              ? analysis.payoff.maxLoss
              : `−${money(Math.abs(analysis.payoff.maxLoss))}`}
          </b>
          <small>At expiration</small>
        </article>
        <article className="metric-card">
          <span>BREAKEVEN{analysis.payoff.breakevens.length === 1 ? '' : 'S'}</span>
          <b className="metric-compact">
            {analysis.payoff.breakevens.length
              ? analysis.payoff.breakevens
                  .map((value) => Math.round(value).toLocaleString('en-IN'))
                  .join(' · ')
              : '—'}
          </b>
          <small>Underlying at expiry</small>
        </article>
        <article className="metric-card">
          <span>TIME TO EXPIRY</span>
          <b>
            {(analysis.timeToExpiryYears * 365).toFixed(1)} <em>days</em>
          </b>
          <small>Calendar days · 365-day year</small>
        </article>
      </div>
      <div className="panel chart-panel">
        <div className="chart-header">
          <div>
            <h3>Payoff profile</h3>
            <p>
              {hasTodayCurve
                ? 'Today’s theoretical P&L against the result at expiry.'
                : 'Exact strategy payoff at expiry.'}
            </p>
          </div>
          <div className="chart-unit">P&amp;L · ₹</div>
        </div>
        {!hasTodayCurve && (
          <p className="chart-note">
            Today’s curve is unavailable because one or more legs do not have a solvable implied
            volatility. Check that the spot and snapshot time match the uploaded chain. The exact
            expiry payoff is shown below.
          </p>
        )}
        <div className="chart-area">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 12, right: 14, left: 8, bottom: 4 }}>
              <CartesianGrid stroke="#39322b" strokeDasharray="4 5" vertical={false} />
              <XAxis
                dataKey="spot"
                tickFormatter={(value: number) => `${(value / 1000).toFixed(1)}k`}
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#8a94a6', fontSize: 11 }}
                minTickGap={24}
              />
              <YAxis
                tickFormatter={(value: number) => `${Math.round(value / 1000)}k`}
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#8a94a6', fontSize: 11 }}
                width={46}
              />
              <Tooltip
                formatter={(value: number | string) => money(Number(value))}
                labelFormatter={(value) => `Underlying ${Number(value).toLocaleString('en-IN')}`}
                contentStyle={{
                  background: '#211c17',
                  border: '1px solid #3b342e',
                  color: '#f4eee8',
                  borderRadius: 9,
                  fontSize: 12,
                }}
              />
              <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: '#d4cbc1' }} />
              {hasTodayCurve && (
                <Line
                  name="P&L today"
                  dataKey="today"
                  type="monotone"
                  stroke="#f47a20"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              )}
              <Line
                name="P&L at expiry"
                dataKey="expiry"
                type="linear"
                stroke="#b7aaa0"
                strokeWidth={2}
                strokeDasharray="6 4"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="chart-foot">
          {hasTodayCurve && (
            <span>
              <i className="line-key today-key" />
              Theoretical value using each leg’s solved IV
            </span>
          )}
          <span>
            <i className="line-key expiry-key" />
            Intrinsic value at expiry
          </span>
        </div>
      </div>
      <div className="greeks-grid">
        <div className="panel greeks-panel">
          <div className="chart-header">
            <div>
              <h3>Position Greeks</h3>
              <p>Signed totals, scaled by lots × lot size.</p>
            </div>
            <span className="section-kicker">NET POSITION</span>
          </div>
          <div className="greek-cards">
            {(
              [
                ['DELTA', analysis.netGreeks?.delta, 'per ₹1 move'],
                ['GAMMA', analysis.netGreeks?.gamma, 'delta change / ₹1'],
                ['THETA', analysis.netGreeks?.theta, 'per calendar day'],
                ['VEGA', analysis.netGreeks?.vega, 'per 1 IV point'],
              ] as const
            ).map(([label, value, hint]) => (
              <div className="greek-card" key={label}>
                <span>{label}</span>
                <b>{number(value, 2)}</b>
                <small>{hint}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="panel leg-results">
          <div className="chart-header">
            <div>
              <h3>Leg breakdown</h3>
              <p>IV is solved independently from each LTP.</p>
            </div>
          </div>
          <div className="results-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>LEG</th>
                  <th>IV</th>
                  <th>DELTA</th>
                  <th>GAMMA</th>
                  <th>THETA / DAY</th>
                  <th>VEGA / IV PT</th>
                </tr>
              </thead>
              <tbody>
                {analysis.legs.map((leg, index) => (
                  <tr key={index}>
                    <td>
                      <span className={`leg-badge ${leg.side.toLowerCase()}`}>{leg.side}</span>{' '}
                      {leg.strike.toLocaleString('en-IN')} {leg.type}
                      <small>
                        {leg.lots} lot · {money(leg.premium)}
                      </small>
                    </td>
                    <td>
                      {leg.iv === null ? (
                        <span title={leg.ivStatus}>
                          {leg.ivStatus === 'below-intrinsic' ? 'Below intrinsic' : 'No IV solution'}
                        </span>
                      ) : (
                        `${(leg.iv * 100).toFixed(2)}%`
                      )}
                    </td>
                    <td>{number(leg.greeks?.delta, 2)}</td>
                    <td>{number(leg.greeks?.gamma, 4)}</td>
                    <td>{number(leg.greeks?.theta, 2)}</td>
                    <td>{number(leg.greeks?.vega, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {explanation && (
        <div className="panel explanation">
          <span className="explain-star">✳</span>
          <div>
            <span className="eyebrow">STRATEGY EXPLAINED</span>
            <p>{explanation}</p>
          </div>
        </div>
      )}
    </section>
  );
}
