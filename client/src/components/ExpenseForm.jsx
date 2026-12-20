import { useMemo, useState } from 'react';
import { errMsg } from '../services/api';
import { fmt, toPaise } from '../utils/money';

export default function ExpenseForm({ members, currentUserId, initial, onSubmit, onClose }) {
  const [description, setDescription] = useState(initial?.description || '');
  const [amount, setAmount] = useState(initial ? String(initial.amount / 100) : '');
  const [paidBy, setPaidBy] = useState(initial?.paidBy?._id || currentUserId);
  const [splitType, setSplitType] = useState(initial?.splitType || 'equal');
  const [selected, setSelected] = useState(() => new Set(initial ? initial.splits.map((s) => s.user) : members.map((m) => m._id)));
  const [shares, setShares] = useState(() =>
    Object.fromEntries((initial?.splitType === 'custom' ? initial.splits : []).map((s) => [s.user, String(s.share / 100)]))
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const total = toPaise(amount) || 0;
  const customTotal = useMemo(() => members.reduce((sum, m) => sum + (toPaise(shares[m._id]) || 0), 0), [shares, members]);
  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!description.trim()) return setError('Add a description, e.g. "Dinner"');
    if (!(total > 0)) return setError('Enter an amount greater than 0');
    const payload = { description: description.trim(), amount: total, paidBy, splitType };
    if (splitType === 'equal') {
      if (!selected.size) return setError('Select at least one person to split with');
      payload.participants = [...selected];
    } else {
      const splits = members.map((m) => ({ user: m._id, share: toPaise(shares[m._id]) || 0 })).filter((s) => s.share > 0);
      if (!splits.length) return setError('Enter at least one share');
      if (customTotal !== total) return setError(`Shares must add up to ${fmt(total)}`);
      payload.splits = splits;
    }
    setBusy(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="stack">
      <label>What was it for?<input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={100} autoFocus /></label>
      <div className="row2">
        <label>Amount (₹)<input type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label>Paid by
          <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
            {members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
          </select>
        </label>
      </div>

      <div className="seg" role="tablist" aria-label="How to split">
        <button type="button" className={splitType === 'equal' ? 'on' : ''} onClick={() => setSplitType('equal')}>Split equally</button>
        <button type="button" className={splitType === 'custom' ? 'on' : ''} onClick={() => setSplitType('custom')}>Exact amounts</button>
      </div>

      {splitType === 'equal' ? (
        <div className="split-list">
          {members.map((m) => (
            <label key={m._id} className="check">
              <input type="checkbox" checked={selected.has(m._id)} onChange={() => toggle(m._id)} />
              <span>{m.name}</span>
              {selected.has(m._id) && total > 0 && <em>≈ {fmt(Math.floor(total / selected.size))}</em>}
            </label>
          ))}
        </div>
      ) : (
        <div className="split-list">
          {members.map((m) => (
            <label key={m._id} className="check">
              <span>{m.name}</span>
              <input className="share" type="number" min="0" step="0.01" placeholder="0" value={shares[m._id] ?? ''} onChange={(e) => setShares({ ...shares, [m._id]: e.target.value })} />
            </label>
          ))}
          <p className={`remaining ${total > 0 && customTotal === total ? 'ok' : ''}`}>
            {total > 0 ? (customTotal === total ? 'Shares add up' : `${fmt(Math.abs(total - customTotal))} ${customTotal > total ? 'over' : 'left to assign'}`) : 'Enter the amount first'}
          </p>
        </div>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Add expense'}</button>
      </div>
    </form>
  );
}
