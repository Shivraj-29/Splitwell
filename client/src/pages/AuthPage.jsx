import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { errMsg } from '../services/api';
import GoogleSignInButton from '../components/GoogleSignInButton';

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const { login, register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (mode === 'register' && form.name.trim().length < 2) return toast('Name must be at least 2 characters', 'error');
    if (form.password.length < 6) return toast('Password must be at least 6 characters', 'error');
    setBusy(true);
    try {
      if (mode === 'login') await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
      navigate('/');
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  const handleGoogle = useCallback(async (credential) => {
    setBusy(true);
    try {
      await loginWithGoogle(credential);
      navigate('/');
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setBusy(false);
    }
  }, [loginWithGoogle, navigate, toast]);

  return (
    <main className="auth">
      <section className="auth-pitch">
        <h1>Splitwell</h1>
        <p className="pitch-lead">Shared costs, settled in the fewest payments.</p>
        <div className="ledger-demo" aria-hidden="true">
          <div className="ld-row"><span>Hotel</span><b>₹6,000</b></div>
          <div className="ld-row"><span>Cab</span><b>₹1,200</b></div>
          <div className="ld-tide"><i className="neg" style={{ width: '34%' }} /><i className="pos" style={{ width: '58%' }} /></div>
          <div className="ld-foot">Ravi pays Asha ₹1,800. Done.</div>
        </div>
      </section>
      <section className="auth-card">
        <h2>{mode === 'login' ? 'Log in' : 'Create your account'}</h2>
        <form onSubmit={submit} className="stack">
          {mode === 'register' && (
            <label>Name<input value={form.name} onChange={set('name')} autoComplete="name" required /></label>
          )}
          <label>Email<input type="email" value={form.email} onChange={set('email')} autoComplete="email" required /></label>
          <label>Password<input type="password" value={form.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /></label>
          <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Sign up'}</button>
        </form>
        <div className="divider" role="separator"><span>or</span></div>
        <GoogleSignInButton onCredential={handleGoogle} disabled={busy} />
        <p className="muted switch">
          {mode === 'login' ? 'New here?' : 'Already have an account?'}{' '}
          <button className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
            {mode === 'login' ? 'Create an account' : 'Log in'}
          </button>
        </p>
      </section>
    </main>
  );
}
