import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { DEV_LOGIN, GOOGLE_CLIENT_ID, loginWithIdToken } from '../api/auth';
import { loadGis } from '../api/gdrive';

/**
 * Sign-in screen — shown instead of the app until a session exists.
 *
 * Every user signs in with their own Google account; the server then scopes
 * ALL data to that account's workspace, and auto-backup writes to that
 * account's own Drive.
 */
export function AuthPage() {
  const buttonRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [gisReady, setGisReady] = useState(false);
  // The dashboard is the app's landing page — after signing in (from any URL
  // the session expired on) always continue to Home.
  const navigate = useNavigate();

  // Official Google button (rendered by GIS into our div).
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;
    loadGis()
      .then((google) => {
        if (cancelled || !buttonRef.current) return;
        google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: async (resp: { credential?: string }) => {
            if (!resp.credential) return;
            setBusy(true);
            try {
              await loginWithIdToken(resp.credential);
              navigate('/', { replace: true });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : 'Sign-in failed');
            } finally {
              setBusy(false);
            }
          },
        });
        google.accounts.id.renderButton(buttonRef.current, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          width: 300,
        });
        setGisReady(true);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Could not load Google sign-in'));
    return () => {
      cancelled = true;
    };
  }, []);

  const devLogin = async () => {
    setBusy(true);
    try {
      await loginWithIdToken('dev-mock-login');
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-screen">
      <motion.div
        className="auth-card"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="auth-brand">
          <span className="auth-emoji">🌿</span>
          <div>
            <div className="auth-title">Rhythm &amp; Reflection</div>
            <div className="auth-tagline">Plan. Reflect. Repeat.</div>
          </div>
        </div>

        <p className="auth-lead">
          Sign in to keep your days, habits and reflections <strong>in your own account</strong> — your data saves
          automatically to <strong>your</strong> Google Drive, and only you can see it.
        </p>

        <div className="auth-actions">
          {GOOGLE_CLIENT_ID ? (
            <>
              <div ref={buttonRef} className="auth-google-btn" />
              {!gisReady && !busy && <div className="auth-loading">Loading Google sign-in…</div>}
              {busy && <div className="auth-loading">Signing you in…</div>}
            </>
          ) : DEV_LOGIN ? (
            <button className="btn btn-primary auth-dev-btn" onClick={devLogin} disabled={busy}>
              {busy ? 'Signing in…' : '▶️ Continue with dev login'}
            </button>
          ) : (
            <div className="drive-setup">
              <strong>⚙️ One-time setup needed (free, ~3 minutes):</strong>
              <ol>
                <li>
                  Open <a href="https://console.cloud.google.com/" target="_blank" rel="noreferrer">console.cloud.google.com</a>{' '}
                  → <em>New Project</em> (e.g. “R&amp;R”).
                </li>
                <li>
                  <em>APIs &amp; Services → Library</em> → enable <strong>Google Drive API</strong>.
                </li>
                <li>
                  <em>APIs &amp; Services → OAuth consent screen</em> → External → app name + your email → add your Gmail
                  under <em>Test users</em>.
                </li>
                <li>
                  <em>APIs &amp; Services → Credentials → Create Credentials → OAuth client ID</em> → type{' '}
                  <strong>Web application</strong> → add <code>http://localhost:5174</code> under{' '}
                  <em>Authorized JavaScript origins</em> → Create.
                </li>
                <li>
                  Paste the Client ID into <code>client/.env</code> (<code>VITE_GOOGLE_CLIENT_ID</code>) and{' '}
                  <code>server/.env</code> (<code>GOOGLE_CLIENT_ID</code>), then restart both dev servers.
                </li>
              </ol>
            </div>
          )}
        </div>

        <div className="auth-footnotes">
          <div>🔒 Sign-in uses Google only to verify it’s you — the app stores your name and email, nothing else.</div>
          <div>☁️ Auto-backup can access <em>only files this app creates</em> in your Drive (the “drive.file” scope).</div>
        </div>
      </motion.div>
    </div>
  );
}
