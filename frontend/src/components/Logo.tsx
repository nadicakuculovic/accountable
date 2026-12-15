export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="9" fill="var(--midnight)" />
      <rect x="7" y="16" width="4" height="7" rx="1.5" fill="var(--sea-green)" />
      <rect x="13" y="12" width="4" height="11" rx="1.5" fill="var(--marigold)" />
      <rect x="19" y="7" width="4" height="16" rx="1.5" fill="var(--coral)" />
    </svg>
  );
}
