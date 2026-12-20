import { useEffect, useRef, useState } from 'react';
import api from '../services/api';

const envClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export default function GoogleSignInButton({ onCredential, disabled }) {
  const btnRef = useRef(null);
  const onCredentialRef = useRef(onCredential);
  const [clientId, setClientId] = useState(envClientId);
  const [checkedServer, setCheckedServer] = useState(Boolean(envClientId));
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    onCredentialRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (envClientId) return undefined;
    let cancelled = false;
    api.get('/auth/config')
      .then((res) => {
        if (!cancelled && res.data?.googleClientId) setClientId(res.data.googleClientId);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCheckedServer(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!clientId) return undefined;

    let timer;
    let attempts = 0;

    const renderGoogleButton = () => {
      const gis = window.google?.accounts?.id;
      if (!gis || !btnRef.current) return false;

      const isDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      const width = Math.min(400, Math.max(200, Math.floor(btnRef.current.parentElement?.offsetWidth || 320)));

      gis.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response?.credential) onCredentialRef.current(response.credential);
        },
      });
      btnRef.current.innerHTML = '';
      gis.renderButton(btnRef.current, {
        type: 'standard',
        theme: isDark ? 'filled_black' : 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width,
      });
      return true;
    };

    if (!renderGoogleButton()) {
      timer = setInterval(() => {
        attempts += 1;
        if (renderGoogleButton()) clearInterval(timer);
        else if (attempts >= 50) {
          clearInterval(timer);
          setLoadFailed(true);
        }
      }, 100);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [clientId]);

  if (!checkedServer) return null;

  if (!clientId) {
    return (
      <p className="muted google-note">
        Google sign-in is not configured yet. Add <code>GOOGLE_CLIENT_ID</code> to the server env (or <code>VITE_GOOGLE_CLIENT_ID</code> to <code>client/.env</code>).
      </p>
    );
  }

  if (loadFailed) {
    return <p className="muted google-note">Could not load Google sign-in. Check your internet connection or ad blocker.</p>;
  }

  return (
    <div
      className={`google-btn-wrap${disabled ? ' is-disabled' : ''}`}
      aria-disabled={disabled || undefined}
    >
      <div ref={btnRef} />
    </div>
  );
}
