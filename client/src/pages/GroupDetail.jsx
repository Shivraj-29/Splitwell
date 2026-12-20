import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fmt } from '../utils/money';
import Avatar from '../components/Avatar';
import Modal from '../components/Modal';
import ExpenseForm from '../components/ExpenseForm';

const TABS = [
  ['expenses', 'Expenses'],
  ['balances', 'Balances'],
  ['settle', 'Settle up'],
  ['members', 'Members'],
];

export default function GroupDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [group, setGroup] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [bal, setBal] = useState({ balances: [], suggestions: [], totalSpent: 0 });
  const [tab, setTab] = useState('expenses');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | an expense being edited
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async (query = '') => {
    try {
      const [g, e, b] = await Promise.all([
        api.get(`/groups/${id}`),
        api.get(`/groups/${id}/expenses`, { params: { q: query || undefined } }),
        api.get(`/groups/${id}/balances`),
      ]);
      setGroup(g.data); setExpenses(e.data); setBal(b.data); setError('');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoaded(true);
    }
  }, [id]);

  // Debounced: reloads when the search text changes (and once on mount).
  useEffect(() => {
    const t = setTimeout(() => load(q), q ? 300 : 0);
    return () => clearTimeout(t);
  }, [q, load]);

  async function saveExpense(payload) {
    if (editing && editing !== 'new') await api.put(`/groups/${id}/expenses/${editing._id}`, payload);
    else await api.post(`/groups/${id}/expenses`, payload);
    toast(editing === 'new' ? 'Expense added' : 'Expense updated');
    setEditing(null);
    load(q);
  }
  async function removeExpense(e) {
    if (!window.confirm(`Delete "${e.description}"?`)) return;
    try { await api.delete(`/groups/${id}/expenses/${e._id}`); toast('Expense deleted'); load(q); }
    catch (err) { toast(errMsg(err), 'error'); }
  }
  async function addMember(e) {
    e.preventDefault();
    try { await api.post(`/groups/${id}/members`, { email }); setEmail(''); toast('Member added'); load(q); }
    catch (err) { toast(errMsg(err), 'error'); }
  }
  async function settle(s) {
    try {
      await api.post(`/groups/${id}/settlements`, { from: s.from._id, to: s.to._id, amount: s.amount });
      toast('Payment recorded'); load(q);
    } catch (err) { toast(errMsg(err), 'error'); }
  }

  if (!loaded) return <div className="center-screen"><div className="spinner" /></div>;
  if (error && !group) return <main className="page"><div className="empty"><h3>Couldn't open this group</h3><p>{error}</p><Link to="/" className="btn primary">Back to groups</Link></div></main>;

  const mine = bal.balances.find((b) => b.user._id === user._id)?.balance || 0;
  const maxAbs = Math.max(1, ...bal.balances.map((b) => Math.abs(b.balance)));

  return (
    <main className="page">
      <Link to="/" className="back">‹ All groups</Link>
      <div className="group-head">
        <div>
          <h1 className="page-title">{group.name}</h1>
          <div className="avatars">{group.members.map((m) => <Avatar key={m._id} name={m.name} size={30} />)}</div>
        </div>
        <button className="btn primary" onClick={() => setEditing('new')}>Add expense</button>
      </div>

      <div className="stats">
        <div className="stat"><span className="muted">Total spent</span><b>{fmt(bal.totalSpent)}</b></div>
        <div className={`stat ${mine > 0 ? 'pos' : mine < 0 ? 'neg' : ''}`}>
          <span className="muted">{mine > 0 ? 'You are owed' : mine < 0 ? 'You owe' : 'Your balance'}</span>
          <b>{mine === 0 ? 'All even' : fmt(Math.abs(mine))}</b>
        </div>
      </div>

      <nav className="tabs">
        {TABS.map(([key, label]) => (
          <button key={key} className={tab === key ? 'on' : ''} onClick={() => setTab(key)}>{label}</button>
        ))}
      </nav>

      {tab === 'expenses' && (
        <section>
          <input className="search" placeholder="Search expenses" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search expenses" />
          {expenses.length === 0 ? (
            <div className="empty"><h3>{q ? 'Nothing matches that search' : 'No expenses yet'}</h3><p>{q ? 'Try a different word.' : 'Add the first one to see who owes whom.'}</p></div>
          ) : (
            <ul className="list">
              {expenses.map((e) => {
                const myShare = e.splits.find((s) => s.user === user._id)?.share;
                const youPaid = e.paidBy._id === user._id;
                return (
                  <li key={e._id} className="expense">
                    <Avatar name={e.paidBy.name} />
                    <div className="grow">
                      <strong>{e.description}</strong>
                      <span className="muted">{youPaid ? 'You' : e.paidBy.name} paid {fmt(e.amount)} on {new Date(e.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                    </div>
                    <div className="amt">
                      {youPaid ? <span className="pos">you lent {fmt(e.amount - (myShare || 0))}</span>
                        : myShare ? <span className="neg">you owe {fmt(myShare)}</span> : <span className="muted">not involved</span>}
                    </div>
                    {e.createdBy === user._id && (
                      <div className="row-actions">
                        <button className="btn ghost sm" onClick={() => setEditing(e)}>Edit</button>
                        <button className="btn ghost sm danger" onClick={() => removeExpense(e)}>Delete</button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {tab === 'balances' && (
        <section className="tide">
          <p className="muted">Bars to the right are owed money. Bars to the left owe money.</p>
          {bal.balances.map(({ user: u, balance }) => (
            <div key={u._id} className="tide-row">
              <div className="tide-name"><Avatar name={u.name} size={28} /><span>{u.name}{u._id === user._id ? ' (you)' : ''}</span></div>
              <div className="tide-track">
                <i className="mid" />
                <i className={balance >= 0 ? 'pos' : 'neg'} style={balance >= 0 ? { left: '50%', width: `${(balance / maxAbs) * 50}%` } : { right: '50%', width: `${(-balance / maxAbs) * 50}%` }} />
              </div>
              <b className={balance > 0 ? 'pos' : balance < 0 ? 'neg' : 'muted'}>{balance === 0 ? 'even' : fmt(Math.abs(balance))}</b>
            </div>
          ))}
        </section>
      )}

      {tab === 'settle' && (
        <section>
          {bal.suggestions.length === 0 ? (
            <div className="empty"><h3>Everyone is settled up</h3><p>New expenses will show suggested payments here.</p></div>
          ) : (
            <>
              <p className="muted">{bal.suggestions.length} payment{bal.suggestions.length > 1 ? 's' : ''} clear every balance.</p>
              <ul className="list">
                {bal.suggestions.map((s, i) => (
                  <li key={i} className="expense">
                    <Avatar name={s.from.name} />
                    <div className="grow"><strong>{s.from._id === user._id ? 'You' : s.from.name} pay{s.from._id === user._id ? '' : 's'} {s.to._id === user._id ? 'you' : s.to.name}</strong></div>
                    <b>{fmt(s.amount)}</b>
                    <button className="btn primary sm" onClick={() => settle(s)}>Mark as paid</button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {tab === 'members' && (
        <section>
          <form className="inline-form" onSubmit={addMember}>
            <input type="email" placeholder="Friend's email (must have an account)" value={email} onChange={(e) => setEmail(e.target.value)} required aria-label="Member email" />
            <button className="btn primary">Add member</button>
          </form>
          <ul className="list">
            {group.members.map((m) => (
              <li key={m._id} className="expense"><Avatar name={m.name} /><div className="grow"><strong>{m.name}</strong><span className="muted">{m.email}</span></div></li>
            ))}
          </ul>
        </section>
      )}

      {editing && (
        <Modal title={editing === 'new' ? 'Add expense' : 'Edit expense'} onClose={() => setEditing(null)}>
          <ExpenseForm members={group.members} currentUserId={user._id} initial={editing === 'new' ? null : editing} onSubmit={saveExpense} onClose={() => setEditing(null)} />
        </Modal>
      )}
    </main>
  );
}
