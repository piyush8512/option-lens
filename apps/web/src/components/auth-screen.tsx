'use client';

import { FormEvent } from 'react';

type AuthScreenProps = {
  authMode: 'login' | 'signup';
  email: string;
  password: string;
  busy: boolean;
  error: string;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  onUseDemoAccount: () => void;
  onToggleMode: () => void;
};

export function AuthScreen({
  authMode,
  email,
  password,
  busy,
  error,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  onUseDemoAccount,
  onToggleMode,
}: AuthScreenProps) {
  return (
    <main className="auth-shell">
      <a className="brand auth-brand" href="/">
        <span className="brand-mark">O</span>
        <span>OptionLens</span>
      </a>
      <section className="auth-card">
        <span className="eyebrow">OPTIONS WORKSPACE</span>
        <h1>{authMode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p className="auth-description">
          {authMode === 'login'
            ? 'Sign in to continue to your workspace.'
            : 'Save your chains and strategies in one place.'}
        </p>
        <form className="stack-form" onSubmit={onSubmit}>
          <label>
            Email address
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              required
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              minLength={8}
              autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(event) => onPasswordChange(event.target.value)}
              required
              placeholder="Enter your password"
            />
          </label>
          <button className="button primary wide" disabled={busy}>
            {busy ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Create account'} <span>→</span>
          </button>
        </form>
        {error && <p className="notice error auth-error">{error}</p>}
        {authMode === 'login' && (
          <>
            <div className="auth-divider">
              <span>or</span>
            </div>
            <button
              className="button demo-login wide"
              type="button"
              onClick={onUseDemoAccount}
              disabled={busy}
            >
              {busy ? 'Please wait…' : 'Sign in with demo account'}
            </button>
          </>
        )}
        <p className="auth-switch">
          {authMode === 'login' ? 'New to OptionLens?' : 'Already have an account?'}{' '}
          <button type="button" onClick={onToggleMode}>
            {authMode === 'login' ? 'Create an account' : 'Sign in'}
          </button>
        </p>
      </section>
    </main>
  );
}
