import { useState } from 'react';
import { api, ApiError, json } from '../api/client';
import type { CategoryOut } from '../api/types';

/** Rename a category across all of the user's costs. Renaming into an existing name merges the two. */
export function ManageCategories({ categories, onRenamed }: { categories: CategoryOut[]; onRenamed: (from: string, to: string) => void }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function rename() {
    const target = to.trim();
    const source = categories.find((c) => c.category === from);
    if (!source || !target || target === from) return;
    const n = `${source.count} item${source.count === 1 ? '' : 's'}`;
    const merge = categories.some((c) => c.category === target);
    const question = merge
      ? `"${from}" will merge into "${target}": ${n} move. Continue?`
      : `Rename "${from}" to "${target}"? ${n} change.`;
    if (!window.confirm(question)) return;
    setBusy(true);
    setMsg('');
    try {
      const r = await api<{ moved: number }>('/expenses/categories/rename', json('POST', { from, to: target }));
      setMsg(`Done: ${r.moved} item${r.moved === 1 ? '' : 's'} now in "${target}".`);
      setFrom('');
      setTo('');
      onRenamed(from, target);
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : 'Could not rename. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card manage" aria-label="Manage categories">
      <h2>Rename a category</h2>
      <div className="manage-row">
        <label className="label">
          Category to rename
          <select className="field" value={from} onChange={(e) => setFrom(e.target.value)}>
            <option value="" disabled>
              Pick…
            </option>
            {categories.map((c) => (
              <option key={c.category} value={c.category}>
                {c.category}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          New name
          <input className="field" type="text" maxLength={50} value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button type="button" className="btn" disabled={busy || !from || !to.trim()} onClick={() => void rename()}>
          Rename
        </button>
      </div>
      {msg && (
        <p role="status" className="muted small">
          {msg}
        </p>
      )}
    </section>
  );
}
