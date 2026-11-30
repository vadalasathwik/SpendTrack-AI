import React from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { BRAND_NAME } from '../constants/brand.js';
import { SpendTrackLogo } from '../components/TrackPayLogo.js';

interface WelcomePageProps { onSignIn: () => void | Promise<void>; isSigningIn?: boolean; errorMessage?: string | null; }

const GoogleMark = () => <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/></svg>;

export const WelcomePage: React.FC<WelcomePageProps> = ({ onSignIn, isSigningIn = false, errorMessage = null }) => (
  <main className="min-h-[100svh] bg-[var(--bg)] text-[var(--text-primary)] flex flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
    <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-center py-8 sm:py-12">
      <header className="flex flex-col items-center text-center mb-10"><SpendTrackLogo size="lg" className="mb-4" /><p className="text-lg font-black tracking-tight">{BRAND_NAME}</p><p className="text-sm text-[var(--text-secondary)] mt-2">Your money. Your control.</p></header>
      <section className="theme-card border rounded-[28px] p-6 sm:p-8 shadow-2xl">
        <div className="text-center space-y-2 mb-7"><h1 className="text-2xl sm:text-3xl font-black tracking-tight">Welcome back</h1><p className="text-sm text-[var(--text-secondary)] leading-relaxed">Sign in to access your private financial workspace.</p></div>
        {errorMessage && <div role="alert" className="mb-5 rounded-2xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-3 text-xs font-semibold text-rose-200">Unable to sign in. Please try again.</div>}
        <button id="welcome-continue-google-btn" type="button" onClick={onSignIn} disabled={isSigningIn} aria-label="Continue with Google" className="w-full min-h-12 rounded-2xl bg-white text-slate-950 px-4 py-3.5 font-extrabold flex items-center justify-center gap-3 shadow-lg transition-transform active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]">{isSigningIn ? <span className="h-5 w-5 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" aria-hidden="true" /> : <GoogleMark />}<span>{isSigningIn ? 'Signing you in…' : 'Continue with Google'}</span></button>
        <div className="mt-6 pt-5 border-t border-[var(--border)] flex items-start gap-2.5 text-xs text-[var(--text-secondary)] leading-relaxed"><ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" /><span>Your financial records stay on this device and remain protected by your device security.</span></div>
      </section>
    </div>
    <footer className="w-full max-w-md mx-auto pt-5 border-t border-[var(--border)] flex items-center justify-between text-[11px] text-[var(--text-secondary)]"><span className="inline-flex items-center gap-1.5"><Lock className="w-3.5 h-3.5" />{BRAND_NAME}</span><span className="flex gap-3"><a href="/privacy" className="hover:text-[var(--text-primary)]">Privacy</a><a href="/terms" className="hover:text-[var(--text-primary)]">Terms</a></span></footer>
  </main>
);
