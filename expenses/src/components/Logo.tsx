/** Wallet mark in the Playtime palette, so the two sites read as one family. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <rect x="1" y="1" width="26" height="26" rx="7" fill="#1C2029" stroke="#5B9BFF" strokeWidth="1.5" />
      <rect x="6" y="9" width="16" height="11" rx="2.5" fill="none" stroke="#E8EAEE" strokeWidth="2" />
      <path d="M6 12h16" stroke="#E8EAEE" strokeWidth="2" />
      <circle cx="18" cy="16" r="1.3" fill="#5B9BFF" />
    </svg>
  );
}
