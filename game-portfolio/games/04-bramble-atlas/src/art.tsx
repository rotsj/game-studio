import type { Card } from './rules';
export type Glyph =
  Card['kind'] | 'heart' | 'light' | 'guard' | 'strike' | 'bloom' | 'moon' | 'pause' | 'sound';
export function Icon({ name, className = '' }: { name: Glyph; className?: string }) {
  const paths: Record<Glyph, string> = {
    trail: 'M6 21C6 13 19 15 16 6M16 6l-4 2m4-2 2 4M4 5l2-2 2 2-2 2Z',
    thorn: 'M5 21 18 3l-2 9-5-1 1 5Z',
    seed: 'M12 22V10M12 15C1 15 3 4 3 4c10 0 9 11 9 11Zm0-4s0-9 10-9c0 0 0 10-10 9Z',
    heart: 'M12 21S1 15 2 7c1-6 8-5 10 0 2-5 9-6 10 0 1 8-10 14-10 14Z',
    light: 'm12 1 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z',
    guard: 'M3 4 12 1l9 3v8c0 6-9 11-9 11S3 18 3 12ZM8 11l3 3 6-7',
    strike: 'm5 21 3-7L20 2l2 2-12 12-5 5ZM4 12l8 8M2 22l4-4',
    bloom: 'M12 12C-1 10 5-2 12 7c7-9 13 3 0 5Zm0 0c13-2 13 12 3 7-1 11-14 4-6-4-10 6-14-7 3-3Z',
    moon: 'M20 17A10 10 0 0 1 7 3c-1 9 4 14 13 14Z',
    pause: 'M8 5v14M16 5v14',
    sound: 'M3 9h4l6-5v16l-6-5H3ZM17 8q5 4 0 8M20 4q8 8 0 16',
  };
  return (
    <svg
      className={'icon ' + className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
