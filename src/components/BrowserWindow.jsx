import { useEffect, useRef, useState } from 'react';
import { BrowserIcon } from './icons.jsx';

const RULE34_URL = 'https://rule34.xxx/index.php?page=account&s=login';

const FAVORITES = [
  { label: 'Google', url: 'https://www.google.com/' },
  { label: 'YouTube', url: 'https://www.youtube.com/' },
  { label: 'GitHub', url: 'https://github.com/' },
  { label: 'Umbra Browser', url: 'https://umbra-browser.org/' },
  { label: 'wyind', url: 'https://wyind.dev/' },
];

const NAV_TABS = ['My Account', 'Posts', 'Comments', 'Wiki', 'Aliases', 'Tags', 'Help'];

function playFailTone(attempt) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = attempt >= 3 ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(attempt >= 3 ? 130 : 195, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.16);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);

    osc.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {}
}

function makeRayId() {
  let out = '8f';
  for (let i = 0; i < 14; i += 1) {
    out += Math.floor(Math.random() * 16).toString(16);
  }
  return out;
}

export default function BrowserWindow({
  isOpen,
  isMinimized,
  isMaximized,
  isActive,
  isGlitching,
  confirmed,
  pos,
  windowRef,
  muted,
  glitchEnabled,
  onFocus,
  onDragStart,
  onMinimize,
  onToggleMax,
  onClose,
}) {
  const [addressInput, setAddressInput] = useState('about:blank');
  const [isLoading, setIsLoading] = useState(false);
  const [statusText, setStatusText] = useState('Waiting for confirmation...');
  const [openMenu, setOpenMenu] = useState(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [captchaState, setCaptchaState] = useState('idle');
  const [rayId, setRayId] = useState('');
  const [pageNotice, setPageNotice] = useState('');
  const [shaking, setShaking] = useState(false);

  const timersRef = useRef([]);
  const verifyTimerRef = useRef(null);
  const retryTimerRef = useRef(null);
  const shakeTimerRef = useRef(null);
  const manualFailRef = useRef(0);
  const captchaStateRef = useRef('idle');
  captchaStateRef.current = captchaState;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const glitchEnabledRef = useRef(glitchEnabled);
  glitchEnabledRef.current = glitchEnabled;
  const addressInputRef = useRef(null);
  const viewportRef = useRef(null);

  function clearAllTimers() {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
    if (verifyTimerRef.current) {
      clearTimeout(verifyTimerRef.current);
      verifyTimerRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    if (shakeTimerRef.current) {
      clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
  }

  useEffect(() => clearAllTimers, []);

  useEffect(() => {
    if (!openMenu) return undefined;
    function onDown(e) {
      if (e.target.closest('.browser-menubar')) return;
      setOpenMenu(null);
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpenMenu(null);
    }
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  useEffect(() => {
    if (!isOpen) {
      clearAllTimers();
      setAddressInput('about:blank');
      setIsLoading(false);
      setStatusText('Waiting for confirmation...');
      setOpenMenu(null);
      setUsername('');
      setPassword('');
      setRememberMe(false);
      setCaptchaState('idle');
      manualFailRef.current = 0;
      setRayId('');
      setPageNotice('');
      setShaking(false);
      return;
    }

    if (!confirmed) {
      setAddressInput('about:blank');
      setIsLoading(false);
      setStatusText('Waiting for confirmation...');
      return;
    }

    navigateToRule34(RULE34_URL);
  }, [isOpen, confirmed]);

  useEffect(() => {
    if (isOpen && !isMinimized && confirmed) {
      setAddressInput(RULE34_URL);
    }
  }, [isOpen, isMinimized, confirmed]);

  function triggerShake() {
    if (!glitchEnabledRef.current) return;
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    setShaking(false);
    requestAnimationFrame(() => {
      setShaking(true);
      shakeTimerRef.current = setTimeout(() => {
        setShaking(false);
        shakeTimerRef.current = null;
      }, 340);
    });
  }

  function navigateToRule34(attemptedTarget, customNotice) {
    if (!confirmed) return;
    setOpenMenu(null);
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];

    const cleaned = (attemptedTarget || '').trim();
    const isDifferentTarget = cleaned && cleaned !== RULE34_URL;

    setIsLoading(true);
    setStatusText(isDifferentTarget ? `Connecting to ${cleaned}...` : `Opening page ${RULE34_URL}...`);

    if (verifyTimerRef.current) {
      clearTimeout(verifyTimerRef.current);
      verifyTimerRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setCaptchaState('idle');

    const t1 = setTimeout(() => {
      if (isDifferentTarget) {
        setStatusText(`Opening page ${RULE34_URL}...`);
      }
    }, 150);

    const t2 = setTimeout(() => {
      setAddressInput(RULE34_URL);
      setIsLoading(false);
      setStatusText('Waiting for challenges.cloudflare.com...');
      setPageNotice(customNotice || '');
      if (viewportRef.current) viewportRef.current.scrollTop = 0;
      startVerification(false);
    }, 340);

    timersRef.current.push(t1, t2);
  }

  function startVerification(userInitiated = false) {
    if (captchaStateRef.current === 'verifying') {
      setStatusText('Waiting for challenges.cloudflare.com...');
      return;
    }

    if (verifyTimerRef.current) {
      clearTimeout(verifyTimerRef.current);
      verifyTimerRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }

    setCaptchaState('verifying');
    setStatusText('Waiting for challenges.cloudflare.com...');
    if (userInitiated) {
      setPageNotice('');
    }

    const delay = 1050 + Math.floor(Math.random() * 450);
    verifyTimerRef.current = setTimeout(() => {
      verifyTimerRef.current = null;
      setCaptchaState('failed');
      setRayId(makeRayId());
      setStatusText('Verification failed. Please try again.');
      if (userInitiated) {
        const next = manualFailRef.current + 1;
        manualFailRef.current = next;
        setPageNotice('ERROR: CAPTCHA verification failed. Please try again.');
        if (!mutedRef.current) playFailTone(next);
        if (next >= 2) triggerShake();
      }
      retryTimerRef.current = setTimeout(() => {
        retryTimerRef.current = null;
        startVerification(false);
      }, 2200);
    }, delay);
  }

  function handleAddressSubmit(e) {
    e.preventDefault();
    navigateToRule34(addressInput);
  }

  function handleLoginSubmit(e) {
    e.preventDefault();
    if (captchaStateRef.current === 'verifying') {
      setPageNotice('ERROR: Please wait for the Cloudflare security check to complete.');
      return;
    }
    startVerification(true);
  }

  function handleProtectedLink(e, label) {
    e.preventDefault();
    navigateToRule34('', `You must verify you are human and log in before viewing ${label}.`);
  }

  if (!isOpen) return null;

  return (
    <div
      ref={windowRef}
      className={
        'window browser-window' +
        (isMaximized ? ' is-max' : '') +
        (isActive ? ' is-active' : '') +
        (isGlitching && glitchEnabled ? ' is-glitch' : '') +
        (shaking ? ' is-shake' : '')
      }
      hidden={isMinimized}
      role="dialog"
      aria-modal="false"
      aria-label="Rule 34 - Login - Web Browser"
      tabIndex={-1}
      style={
        !isMaximized && pos
          ? { left: `${pos.x}px`, top: `${pos.y}px`, right: 'auto', marginInline: 0 }
          : undefined
      }
      onPointerDown={onFocus}
    >
      <div
        className="title-bar active"
        onDoubleClick={onToggleMax}
        onPointerDown={(e) => {
          onFocus();
          onDragStart(e);
        }}
      >
        <span className="title-bar-text">
          {!confirmed
            ? 'Web Browser'
            : isLoading
              ? 'Loading... - Web Browser'
              : 'Rule 34 / Account Login - Web Browser'}
        </span>
        <div className="title-bar-controls">
          <button type="button" aria-label="Minimize" onClick={onMinimize} />
          <button
            type="button"
            aria-label={isMaximized ? 'Restore' : 'Maximize'}
            onClick={onToggleMax}
          />
          <button type="button" aria-label="Close" onClick={onClose} />
        </div>
      </div>

      <div className="browser-menubar" role="menubar">
        <div className="browser-menu-item">
          <button
            type="button"
            className={openMenu === 'file' ? 'is-open' : ''}
            onClick={() => setOpenMenu((m) => (m === 'file' ? null : 'file'))}
          >
            File
          </button>
          {openMenu === 'file' && (
            <div className="browser-dropdown" role="menu">
              <button type="button" role="menuitem" onClick={() => navigateToRule34(RULE34_URL)}>
                Open Rule 34
              </button>
              <button type="button" role="menuitem" onClick={() => navigateToRule34('')}>
                Reload Page
              </button>
              <div className="start-sep" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onClose();
                }}
              >
                Close
              </button>
            </div>
          )}
        </div>

        <div className="browser-menu-item">
          <button
            type="button"
            className={openMenu === 'edit' ? 'is-open' : ''}
            onClick={() => setOpenMenu((m) => (m === 'edit' ? null : 'edit'))}
          >
            Edit
          </button>
          {openMenu === 'edit' && (
            <div className="browser-dropdown" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  setUsername('');
                  setPassword('');
                  setRememberMe(false);
                }}
              >
                Clear Form Fields
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  if (addressInputRef.current) {
                    addressInputRef.current.focus();
                    addressInputRef.current.select();
                  }
                }}
              >
                Select Address
              </button>
            </div>
          )}
        </div>

        <div className="browser-menu-item">
          <button
            type="button"
            className={openMenu === 'view' ? 'is-open' : ''}
            onClick={() => setOpenMenu((m) => (m === 'view' ? null : 'view'))}
          >
            View
          </button>
          {openMenu === 'view' && (
            <div className="browser-dropdown" role="menu">
              <button type="button" role="menuitem" onClick={() => navigateToRule34('')}>
                Refresh (F5)
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  setIsLoading(false);
                  setStatusText('Done');
                }}
              >
                Stop
              </button>
            </div>
          )}
        </div>

        <div className="browser-menu-item">
          <button
            type="button"
            className={openMenu === 'favorites' ? 'is-open' : ''}
            onClick={() => setOpenMenu((m) => (m === 'favorites' ? null : 'favorites'))}
          >
            Favorites
          </button>
          {openMenu === 'favorites' && (
            <div className="browser-dropdown" role="menu">
              {FAVORITES.map((fav) => (
                <button
                  key={fav.label}
                  type="button"
                  role="menuitem"
                  onClick={() => navigateToRule34(fav.url)}
                >
                  {fav.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="browser-menu-item">
          <button
            type="button"
            className={openMenu === 'help' ? 'is-open' : ''}
            onClick={() => setOpenMenu((m) => (m === 'help' ? null : 'help'))}
          >
            Help
          </button>
          {openMenu === 'help' && (
            <div className="browser-dropdown" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  setStatusText('Web Browser 98 — Version 4.0');
                }}
              >
                About Web Browser
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="browser-toolbar">
        <div className="browser-nav-buttons">
          <button type="button" onClick={() => navigateToRule34('Previous Page')} title="Back">
            &#9664; Back
          </button>
          <button type="button" onClick={() => navigateToRule34('Next Page')} title="Forward">
            Forward &#9654;
          </button>
          <button
            type="button"
            onClick={() => {
              setIsLoading(false);
              setStatusText('Stopped');
            }}
            title="Stop"
          >
            &#10005; Stop
          </button>
          <button type="button" onClick={() => navigateToRule34('')} title="Refresh">
            &#8635; Refresh
          </button>
          <button type="button" onClick={() => navigateToRule34(RULE34_URL)} title="Home">
            Home
          </button>
        </div>

        <form className="browser-address-row" onSubmit={handleAddressSubmit}>
          <label htmlFor="browser-address-input" className="browser-address-label">
            Address
          </label>
          <div className="browser-address-box">
            <BrowserIcon small />
            <input
              ref={addressInputRef}
              id="browser-address-input"
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              spellCheck={false}
              aria-label="Address"
            />
          </div>
          <button type="submit" className="browser-go-btn">
            Go
          </button>
        </form>
      </div>

      <div ref={viewportRef} className="browser-viewport">
        {!confirmed ? (
          <div className="browser-blank-page">
            <p>Connecting to the World Wide Web...</p>
          </div>
        ) : (
        <div className="r34-page">
          <header className="r34-header">
            <h1 className="r34-brand">
              <a href="#login" onClick={(e) => handleProtectedLink(e, 'the front page')}>
                Rule 34
              </a>
            </h1>
            <nav className="r34-nav" aria-label="Site navigation">
              {NAV_TABS.map((tab) => (
                <a
                  key={tab}
                  href="#login"
                  className={tab === 'My Account' ? 'is-current' : ''}
                  onClick={(e) => handleProtectedLink(e, tab)}
                >
                  {tab}
                </a>
              ))}
            </nav>
            <div className="r34-subnav">
              <a
                href="#login"
                className="is-current"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToRule34('');
                }}
              >
                Login
              </a>
              <a href="#register" onClick={(e) => handleProtectedLink(e, 'registration')}>
                Register
              </a>
              <a href="#reset" onClick={(e) => handleProtectedLink(e, 'password reset')}>
                Reset Password
              </a>
            </div>
          </header>

          <div className="r34-content">
            {pageNotice && (
              <div
                className={
                  'r34-notice' + (captchaState === 'failed' || pageNotice.startsWith('ERROR') ? ' is-error' : '')
                }
                role="status"
              >
                {pageNotice}
              </div>
            )}

            <div className="r34-login-box">
              <h2>Login</h2>
              <p className="r34-login-hint">
                You are not logged in. Please sign in and verify you are human below.
              </p>

              <form onSubmit={handleLoginSubmit} className="r34-form">
                <table className="r34-table">
                  <tbody>
                    <tr>
                      <th>
                        <label htmlFor="r34-user">Username</label>
                      </th>
                      <td>
                        <input
                          id="r34-user"
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          autoComplete="off"
                        />
                      </td>
                    </tr>
                    <tr>
                      <th>
                        <label htmlFor="r34-pass">Password</label>
                      </th>
                      <td>
                        <input
                          id="r34-pass"
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete="off"
                        />
                      </td>
                    </tr>
                    <tr>
                      <th>Remember</th>
                      <td>
                        <label className="r34-remember-label" htmlFor="r34-remember">
                          <input
                            id="r34-remember"
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                          />
                          <span>Keep me logged in</span>
                        </label>
                      </td>
                    </tr>
                    <tr>
                      <th>Security</th>
                      <td>
                        <div className={'cf-turnstile' + (captchaState === 'failed' ? ' is-failed' : '')}>
                          <button
                            type="button"
                            className="cf-action"
                            onClick={() => startVerification(true)}
                            aria-live="polite"
                          >
                            <span className="cf-indicator" aria-hidden="true">
                              {captchaState === 'idle' && <span className="cf-checkbox" />}
                              {captchaState === 'verifying' && <span className="cf-spinner" />}
                              {captchaState === 'failed' && (
                                <svg className="cf-fail-icon" viewBox="0 0 28 28">
                                  <circle cx="14" cy="14" r="12" fill="#de350b" />
                                  <path
                                    d="M9.5 9.5 L18.5 18.5 M18.5 9.5 L9.5 18.5"
                                    stroke="#ffffff"
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                  />
                                </svg>
                              )}
                            </span>
                            <span className="cf-copy">
                              {captchaState === 'idle' && (
                                <span className="cf-label">Verify you are human</span>
                              )}
                              {captchaState === 'verifying' && (
                                <span className="cf-label">Verifying...</span>
                              )}
                              {captchaState === 'failed' && (
                                <>
                                  <span className="cf-fail-title">Failure!</span>
                                  <span className="cf-retry-text">Having trouble? Click to retry</span>
                                </>
                              )}
                            </span>
                          </button>

                          <div className="cf-brand">
                            <svg className="cf-logo" viewBox="4 0 50 24" aria-hidden="true">
                              <path
                                d="M44.5 22.8H14.2c-3.9 0-7-3.1-7-7 0-3.5 2.5-6.4 5.9-6.9.7-4.5 4.6-7.9 9.3-7.9 4.3 0 8 2.9 9.1 6.9.9-.5 1.9-.8 3-.8 3.2 0 5.8 2.4 6.2 5.5 3.6.3 6.5 3.3 6.5 7 0 1.8-.9 3.2-2.7 3.2z"
                                fill="#f38020"
                              />
                              <path
                                d="M46.4 13.7c-.2 0-.5 0-.7.1-.3-2.5-2.4-4.5-5-4.5-.8 0-1.6.2-2.2.5-.9-3.2-3.8-5.5-7.3-5.5-4.2 0-7.6 3.4-7.6 7.6 0 .4 0 .8.1 1.2-2.8.3-5 2.7-5 5.6 0 2.2 1.2 4.1 3.1 4.1h24.6c2.5 0 4.5-2 4.5-4.5s-2-4.6-4.5-4.6z"
                                fill="#faad3f"
                              />
                            </svg>
                            <span className="cf-wordmark">CLOUDFLARE</span>
                            <span className="cf-links">
                              <a
                                href="#privacy"
                                onClick={(e) => {
                                  e.preventDefault();
                                  setPageNotice('Cloudflare Privacy: Please complete the security check first.');
                                }}
                              >
                                Privacy
                              </a>
                              <span> &middot; </span>
                              <a
                                href="#terms"
                                onClick={(e) => {
                                  e.preventDefault();
                                  setPageNotice('Cloudflare Terms: Verification failed. Please try again.');
                                }}
                              >
                                Terms
                              </a>
                            </span>
                          </div>
                        </div>
                        {rayId && (
                          <div className="r34-fail-meta">
                            Ray ID: {rayId}
                          </div>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={2} className="r34-submit-cell">
                        <button type="submit" className="r34-submit-btn">
                          Log in
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </form>
            </div>
          </div>
        </div>
        )}
      </div>

      <div className="status-bar browser-statusbar">
        <div className="status-bar-field browser-status-main">
          <span>{statusText}</span>
        </div>
        {isLoading && (
          <div className="status-bar-field browser-status-progress">
            <span className="browser-loading-bar" />
          </div>
        )}
        <div className="status-bar-field browser-status-zone">
          <span>Internet zone</span>
        </div>
      </div>
    </div>
  );
}
