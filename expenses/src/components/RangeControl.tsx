import { useState } from 'react';
import type { Range } from '../lib/derive';
import { getPref, setPref } from '../lib/prefs';
import { RangeToggle } from './RangeToggle';

const OPTIONS: { id: Range; label: string }[] = [
  { id: '12', label: '12 m' },
  { id: '24', label: '24 m' },
  { id: 'all', label: 'All' },
];

const valid = (r: unknown): r is Range => r === '12' || r === '24' || r === 'all';

/** The range shared by every tab, remembered on this device. Default 24 months. */
export function useRange(): [Range, (r: Range) => void] {
  const [range, set] = useState<Range>(() => {
    const r = getPref<unknown>('range', '24');
    return valid(r) ? r : '24';
  });
  return [
    range,
    (r: Range) => {
      setPref('range', r);
      set(r);
    },
  ];
}

export function RangeControl({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  return <RangeToggle options={OPTIONS} value={value} onChange={onChange} label="Range" />;
}
