import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { authRequest, saveSession } from '../data/auth';
import { Avatar, Button, Icon, Wordmark } from '../components/ui';

export function AuthPage() {
  const { mode = 'signin' } = useParams(),
    navigate = useNavigate();
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [sent, setSent] = useState(false),
    [configured, setConfigured] = useState<boolean | null>(null);
  const [recoveryToken, setRecoveryToken] = useState('');
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const [callback] = useState(() => sessionStorage.getItem('hisaab-auth-callback'));
  useEffect(() => {
    let active = true;
    fetch('/api/config')
      .then((r) => r.json())
      .then((d) => {
        if (active) setConfigured(d.configured === true);
      })
      .catch(() => {
        if (active) setConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    setError('');
    setSent(false);
    setPassword('');
    setPasswordUpdated(false);
    emailInput.current?.focus();
  }, [mode]);
  useEffect(() => {
    if (mode !== 'callback') return;
    const raw = callback;
    sessionStorage.removeItem('hisaab-auth-callback');
    if (!raw) {
      setError('Yeh link purana ho gaya ya adhoora hai. Naya link mangwao.');
      return;
    }
    const params = new URLSearchParams(raw),
      token = params.get('access_token') || '';
    if (params.get('error_description')) {
      setError(params.get('error_description')!);
      return;
    }
    setBusy(true);
    let active = true;
    authRequest('user', { accessToken: token })
      .then((user) => {
        if (!active) return;
        if (params.get('type') === 'recovery') {
          setRecoveryToken(token);
        } else {
          saveSession({
            access_token: token,
            refresh_token: params.get('refresh_token') || '',
            user,
          });
          setSent(true);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [mode, callback]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (mode === 'forgot') {
        await authRequest('resetPassword', { email: email.trim() });
        setSent(true);
      } else if (recoveryToken) {
        await authRequest('updatePassword', { accessToken: recoveryToken, password });
        try {
          await authRequest('signout', { accessToken: recoveryToken });
        } catch {
          setError('Password badal gaya. Purane sign in band hona pakka nahi ho saka.');
        }
        setRecoveryToken('');
        setPasswordUpdated(true);
        setSent(true);
      } else {
        const result = await authRequest(mode === 'signup' ? 'signup' : 'signin', {
          email: email.trim(),
          password,
        });
        if (result.access_token) {
          saveSession(result);
          navigate('/app/settings');
        } else setSent(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Aage nahi barh saka.');
    } finally {
      setBusy(false);
    }
  };
  const title = passwordUpdated
    ? 'Password badal gaya'
    : sent
      ? mode === 'callback'
        ? 'Sab tayyar hai'
        : 'Apni email dekho'
      : recoveryToken
        ? 'Naya password'
        : mode === 'signup'
          ? 'Khush aamdeed'
          : mode === 'forgot'
            ? 'Password wapas lete hain'
            : mode === 'callback'
              ? 'Aap ka link khul raha hai'
              : 'Phir se khush aamdeed';
  return (
    <div className="auth-page">
      <header className="public-header">
        <Wordmark />
        <Link to="/app">
          Baghair account chalao
          <Icon name="arrow" size={17} />
        </Link>
      </header>
      <main className="auth-layout">
        <div className="auth-art" aria-hidden="true">
          <div className="auth-friends">
            <Avatar seed={11} size={150} happy={sent} />
            <Avatar seed={63} size={180} happy={sent} />
            <Avatar seed={29} size={140} happy={sent} />
          </div>
          <span className="auth-art-line" />
          <span className="auth-pivot" />
        </div>
        <section className="auth-form-panel">
          <Avatar seed={63} size={64} happy={sent} />
          <h1>{title}</h1>
          {sent ? (
            <>
              <p>
                {passwordUpdated
                  ? 'Naye password se sign in karo.'
                  : mode === 'callback'
                    ? 'Aap ka account ban gaya.'
                    : 'Email mein aaya link kholo. Na mile to spam bhi dekho.'}
              </p>
              <Link
                className="review-btn"
                to={mode === 'callback' && !passwordUpdated ? '/app/settings' : '/auth/signin'}
              >
                {mode === 'callback' && !passwordUpdated ? 'Aage' : 'Sign in par wapas'}
              </Link>
              {error && (
                <p className="review-form-error" role="alert">
                  {error}
                </p>
              )}
            </>
          ) : mode === 'callback' && !recoveryToken ? (
            <>
              {busy && <p role="status">Link dekh rahe hain…</p>}
              {error && (
                <p role="alert" className="review-form-error">
                  {error}
                </p>
              )}
              <Link to="/auth/forgot">Naya link mangwao</Link>
            </>
          ) : (
            <form className="record-form" onSubmit={submit}>
              {mode === 'signup' && <p>Ek account, taake hisaab cloud par mehfooz rahe.</p>}
              {!recoveryToken && (
                <label className="review-field">
                  Email
                  <input
                    required
                    type="email"
                    ref={emailInput}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoFocus
                  />
                </label>
              )}
              {(mode !== 'forgot' || recoveryToken) && (
                <label className="review-field">
                  Password
                  <div className="password-field">
                    <input
                      aria-label="Password"
                      autoFocus={!!recoveryToken}
                      required
                      type={show ? 'text' : 'password'}
                      minLength={8}
                      autoComplete={
                        mode === 'signup' || recoveryToken ? 'new-password' : 'current-password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShow(!show)}
                      aria-label={show ? 'Password chhupao' : 'Password dikhao'}
                    >
                      {show ? 'Chhupao' : 'Dikhao'}
                    </button>
                  </div>
                  {(mode === 'signup' || recoveryToken) && (
                    <small>Kam az kam 8 harf ya number</small>
                  )}
                </label>
              )}
              {error && (
                <p className="review-form-error" role="alert">
                  {error}
                </p>
              )}
              {configured === false && (
                <p className="auth-config-note">
                  Yahan cloud sign in abhi chalu nahi. Hisaab is phone par chalao.
                </p>
              )}
              <Button type="submit" disabled={busy || configured !== true}>
                {busy
                  ? 'Zara ruko…'
                  : recoveryToken
                    ? 'Password save karo'
                    : mode === 'signup'
                      ? 'Account banao'
                      : mode === 'forgot'
                        ? 'Link bhejo'
                        : 'Sign in'}
              </Button>
              {mode === 'signin' && (
                <Link className="auth-secondary" to="/auth/forgot">
                  Password bhool gaye?
                </Link>
              )}
              {!recoveryToken && (
                <p className="auth-switch">
                  {mode === 'signup'
                    ? 'Account pehle se hai?'
                    : mode === 'signin'
                      ? 'Pehli dafa aaye ho?'
                      : 'Password yaad aa gaya?'}{' '}
                  <Link to={mode === 'signin' ? '/auth/signup' : '/auth/signin'}>
                    {mode === 'signin' ? 'Account banao' : 'Sign in'}
                  </Link>
                </p>
              )}
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
