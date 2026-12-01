import { getPref, setPref } from './prefs';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('prefs', () => {
  it('round-trips a value', () => {
    setPref('range', '12');
    expect(getPref('range', '24')).toBe('12');
  });

  it('falls back when missing or unreadable', () => {
    expect(getPref('bigThreshold', 500)).toBe(500);
    localStorage.setItem('expenses.bigThreshold', '{bad json');
    expect(getPref('bigThreshold', 500)).toBe(500);
  });

  it('survives a storage that throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => setPref('range', '12')).not.toThrow();
    expect(getPref('range', '24')).toBe('24');
  });
});
