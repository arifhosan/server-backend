import { useState } from 'react';
import type { CategoryOut } from '../api/types';

const NEW = '__new__';

/** A select of the user's categories (most used first) with "New category…" that swaps to a text field. */
export function CategoryPicker({
  value,
  options,
  onChange,
  label,
  invalid,
  describedBy,
}: {
  value: string;
  options: CategoryOut[];
  onChange: (v: string) => void;
  label: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const names = options.map((o) => o.category);
  const [typing, setTyping] = useState(false);
  const a11y = { 'aria-label': label, 'aria-invalid': invalid, 'aria-describedby': describedBy };

  if (typing)
    return (
      <span className="cat-new">
        <input className="field" type="text" maxLength={50} value={value} placeholder="New category" onChange={(e) => onChange(e.target.value)} {...a11y} />
        <button
          type="button"
          className="btn btn-small"
          aria-label="Pick from list"
          onClick={() => {
            setTyping(false);
            onChange('');
          }}
        >
          List
        </button>
      </span>
    );

  return (
    <select
      className="field"
      value={value}
      onChange={(e) => {
        if (e.target.value === NEW) {
          setTyping(true);
          onChange('');
        } else onChange(e.target.value);
      }}
      {...a11y}
    >
      <option value="" disabled>
        Category…
      </option>
      {value && !names.includes(value) && <option value={value}>{value}</option>}
      {names.map((n) => (
        <option key={n} value={n}>
          {n}
        </option>
      ))}
      <option value={NEW}>New category…</option>
    </select>
  );
}
