import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';

export default function Dashboard() {
  const [groups, setGroups] = useState(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const toast = useToast();

  useEffect(() => {
    api.get('/groups').then((r) => setGroups(r.data)).catch((e) => { setError(errMsg(e)); toast(errMsg(e), 'error'); setGroups([]); });
  }, [toast]);

  async function create(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      const msg = 'Enter a group name first';
      setError(msg);
      toast(msg, 'error');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/groups', { name: trimmed });
      setGroups((g) => [data, ...(g || [])]);
      setName('');
      toast('Group created');
    } catch (err) {
      console.error(err);
      setError(errMsg(err));
      toast(errMsg(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <h1 className="page-title">Your groups</h1>
      <form className="inline-form" onSubmit={create}>
        <input
          placeholder="New group, e.g. Goa trip"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError('');
          }}
          maxLength={60}
          aria-label="Group name"
          required
        />
        <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create group'}</button>
      </form>
      {error && <p className="form-error" role="alert">{error}</p>}

      {groups === null && <div className="center-screen"><div className="spinner" /></div>}
      {groups && groups.length === 0 && (
        <div className="empty">
          <h3>No groups yet</h3>
          <p>Create a group above, then add friends by their email to start tracking shared costs.</p>
        </div>
      )}
      <div className="group-grid">
        {groups?.map((g) => (
          <Link key={g._id} to={`/groups/${g._id}`} className="group-card">
            <h3>{g.name}</h3>
            <div className="avatars">
              {g.members.slice(0, 5).map((m) => <Avatar key={m._id} name={m.name} size={30} />)}
              {g.members.length > 5 && <span className="more">+{g.members.length - 5}</span>}
            </div>
            <span className="muted">{g.members.length} member{g.members.length > 1 ? 's' : ''}</span>
          </Link>
        ))}
      </div>
    </main>
  );
}