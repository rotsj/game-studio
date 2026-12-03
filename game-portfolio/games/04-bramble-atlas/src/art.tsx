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
export function Plant({ kind, variant = 0 }: { kind: Card['kind']; variant?: number }) {
  return (
    <svg className={'plant-art ' + kind} viewBox="0 0 120 130" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <path d="M59 122Q70 80 54 18M56 96 32 77M62 73 87 49M58 48 34 29" />
        {kind === 'trail' ? (
          Array.from({ length: 7 }, (_, i) => (
            <g
              key={i}
              transform={`translate(${57 + i * 0.7} ${26 + i * 12}) rotate(${-10 + i * 3})`}
            >
              <path
                d={`M0 0Q-24 -20 -27 -6Q-12 6 0 0M0 3Q24 -17 28 -3Q13 10 0 3`}
                fill="currentColor"
                fillOpacity=".23"
              />
              <path d="m0 0-23-8m23 11 24-8" />
            </g>
          ))
        ) : kind === 'thorn' ? (
          <>
            <path
              d="m60 90-12-5 10-6m4-13 12-6-13-3M35 78Q12 60 22 48q25 4 13 30M84 53q-7-28 15-30 5 23-15 30"
              fill="currentColor"
              fillOpacity=".3"
            />
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse
                key={a}
                cx="54"
                cy="16"
                rx="8"
                ry="15"
                transform={`rotate(${a} 54 29)`}
                fill="#b45b3e"
                stroke="#713b2d"
              />
            ))}
            <circle cx="54" cy="29" r="8" fill="#dab574" />
            <path d="m51 29 6 0m-3-3v6" />
          </>
        ) : (
          <>
            <path
              d="M58 102Q22 106 21 77q32-3 37 25ZM62 78Q100 77 99 50q-31 2-37 28M56 53Q22 53 24 28q29 1 32 25M54 26Q42 3 61 4q12 13-7 22"
              fill="currentColor"
              fillOpacity=".33"
            />
            <path d="m28 83 29 18m37-43-31 19M30 34l25 18" />
          </>
        )}
        <path d={`M50 124h21m-17-4 12 8M${25 + (variant % 5)} 115h10`} opacity=".55" />
      </g>
    </svg>
  );
}
export function Woodland({
  variant = 0,
  cover = false,
  biome = 0,
}: {
  variant?: number;
  cover?: boolean;
  biome?: number;
}) {
  const stag = variant % 4 === 1,
    bird = variant % 4 === 3;
  return (
    <svg
      className={'woodland biome-' + biome + (cover ? ' cover-art' : '')}
      viewBox="0 0 440 340"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={cover ? 'cover-glow' : 'scene-glow'}>
          <stop stopColor="#b8bb8d" />
          <stop offset="1" stopColor="#496c57" />
        </radialGradient>
        <pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse">
          <path d="m0 7 7-7" stroke="#0d2b24" strokeWidth=".6" opacity=".2" />
        </pattern>
      </defs>
      <path
        d="M30 300V148a190 190 0 0 1 380 0v152Z"
        fill={`url(#${cover ? 'cover-glow' : 'scene-glow'})`}
      />
      <circle cx="249" cy="98" r="48" fill="#dfd8ad" opacity=".85" />
      <circle cx="249" cy="98" r="58" fill="none" stroke="#dfd8ad" opacity=".3" />
      <g fill="#294d3f">
        <path d="M44 300 65 27h13l9 162L101 61h10l4 239ZM319 300l10-269h11l15 154 12-118h10l14 233Z" />
        <path d="m67 137-29-39 3-6 28 24m12 60 40-45 3 7-40 61M334 119l-37-41-4 5 41 59M372 165l34-42 5 6-37 56" />
      </g>
      <path d="M20 293Q121 217 217 259T423 260v75H20Z" fill="#31513d" />
      <path
        d="M173 340Q130 300 209 274q54-25 34-51 49 37 2 64-35 22 50 53"
        fill="#c5ba89"
        opacity=".6"
      />
      <g fill="#112f27" stroke="#d7c89b" strokeWidth="1.3" strokeLinejoin="round">
        {stag ? (
          <>
            <path d="m159 253 13-68 23-25 47 7 39 61-16 29-20-43-3 56h-16l-5-62-25 14-19 41Z" />
            <path d="m195 169-10-44 22-18 25 6 9 45-22 26Z" fill="#8b9b76" />
            <path
              d="m207 118-24-38 4-36m-1 39-27-15-6-21m79 71 27-43 1-33m-8 47 31-20 8-23"
              strokeWidth="5"
            />
            <path d="m204 145 6 2m13-2 6-2" stroke="#f7e6ac" strokeWidth="3" />
          </>
        ) : bird ? (
          <>
            <path d="M159 268q-15-102 75-122l-9-67 15-21 20 20-10 83q57 52-3 99l-20-72-9 67Z" />
            <path d="m252 78 47 10-48 8M192 254l-15 53m56-50 13 50" />
            <path d="M171 243q52-63 66-70-1 68-51 84" fill="#73856a" />
            <circle cx="245" cy="80" r="3" fill="#edd898" />
          </>
        ) : (
          <>
            <path
              d="m133 271 18-56-8-56 26-40 16 8 11-29 31 5 16 30 25-8 23 43-14 61 26 41-53-11-31 19-30-13Z"
              fill={variant % 4 === 2 ? '#536646' : '#40573e'}
            />
            <path
              d="m179 143-24-55 11-38 13 41 27 31m28 10 30-58-5-33-14 39-29 30M157 191l36-22 25 12 27-15 31 29-35 34-43 3Z"
              fill="#1d392c"
            />
            <path d="m174 183 22 7m39 0 22-9" stroke="#f0d17e" strokeWidth="4" />
            <path d="m204 208 11 6 12-8M159 245l33-13m50 0 31 14m-76-96 7 21m25-21-5 19" />
            <path
              d="M152 159q-41-25-38 10 26 19 38-10M264 139q9-33 34-22-3 27-34 22"
              fill="#8c9a62"
            />
          </>
        )}
      </g>
      <g fill="#102f27">
        <path d="M0 340V23l22-10 9 191 20 136M440 340V0l-24 13-9 198-23 129Z" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <g
            key={i}
            transform={`translate(${i % 2 ? 404 : 34} ${190 + i * 23}) scale(${i % 2 ? -1 : 1} 1)`}
          >
            <path d="M0 42Q37-14 66 8 46 28 0 42M0 42Q9-6-9-15-23 17 0 42" />
            <path d="M0 42 57 13" stroke="#5d7852" strokeWidth="1" />
          </g>
        ))}
      </g>
      <g fill="#dccb8c">
        {[
          [102, 132],
          [315, 206],
          [134, 232],
          [294, 134],
          [332, 90],
        ].map(([x, y], i) => (
          <circle
            className="firefly"
            key={x}
            cx={x}
            cy={y}
            r={i % 2 ? 1.5 : 2.5}
            style={{ animationDelay: `${i * 0.6}s` }}
          />
        ))}
      </g>
      <path d="M0 331Q110 307 220 335t220-9v14H0Z" fill="#102f27" />
      <path
        d="M31 292V148a189 189 0 0 1 378 0v144"
        fill="none"
        stroke="#bca979"
        strokeWidth="1"
        opacity=".6"
      />
    </svg>
  );
}
