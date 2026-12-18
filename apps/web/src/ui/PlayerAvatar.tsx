import { PLAYER_AVATARS, type AvatarId } from '@podyguard/shared';
import { cx } from './cx';

function Character({ avatar }: { avatar: Exclude<AvatarId, 'initial'> }) {
  switch (avatar) {
    case 'owl':
      return (
        <g strokeLinejoin="round">
          <path d="M10 12 19 16Q24 13 29 16L38 12 36 22Q39 33 24 39 9 33 12 22Z"
            fill="#11234a" stroke="#61ffdf" strokeWidth="1.5" />
          <path d="M11 13 24 20 37 13 32 21 24 25 16 21Z" fill="#33eaca" />
          <path d="M14 29 21 31 24 36 27 31 34 29 24 38Z" fill="#43a7cf" />
          {[18, 30].map(x => (
            <g key={x}>
              <circle cx={x} cy="24" r="5.6" fill="#ffda54" />
              <circle cx={x} cy="24" r="3.3" fill="#081432" />
              <circle cx={x - 1} cy="23" r="1.2" fill="white" />
            </g>
          ))}
          <path d="M21 28 24 26 27 28 24 33Z" fill="#ff982e" />
        </g>
      );
    case 'fox':
      return (
        <g strokeLinejoin="round" strokeWidth="1.5">
          <path d="M12 12 21 18H27L36 12 34 24 37 29 24 38 11 29 14 24Z" fill="#0b1329" stroke="#ff993d" />
          <path d="M13 14 23 22 24 32 20 29 12 28 16 24ZM35 14 25 22 24 32 28 29 36 28 32 24Z" fill="#ff7624" />
          <path d="M14 23 21 25 22 28 17 27ZM34 23 27 25 26 28 31 27Z" fill="#fff" />
          <path d="M13 29 21 30 24 33 27 30 35 29 24 37Z" fill="#ffe4bd" />
          <path d="M21 32H27L24 35Z" fill="#10132b" />
        </g>
      );
    case 'sentinel':
      return (
        <g strokeLinejoin="round">
          <path d="M12 20 17 13 24 10 31 13 36 20 34 32 28 37H20L14 32Z" fill="#123d68" stroke="#59eaff" strokeWidth="1.5" />
          <path d="M18 14 24 11 30 14 27 21H21ZM12 22 20 29 19 35 14 31ZM36 22 28 29 29 35 34 31Z" fill="#6ba6ff" />
          <path d="M11 19 24 22 37 19 34 27 27 29 26 37H22L21 29 14 27Z" fill="#030b22" />
          <path d="M14 22 24 24 34 22 32 25 25 27 24 34 23 27 16 25Z" fill="#3cffff" />
        </g>
      );
    case 'specter':
      return (
        <g strokeLinejoin="round">
          <path d="M9 31 15 17 24 10 33 17 39 31 31 35 24 39 17 35Z" fill="#5228a0" stroke="#dc96ff" strokeWidth="1.5" />
          <path d="M13 31 18 21 24 17 30 21 35 31 24 38Z" fill="#090820" />
          <path d="M12 29 17 19 24 14 31 19 36 29 29 22 24 20 19 22Z" fill="#bc6cff" />
          <path d="M17 25 23 27 22 30 19 29ZM31 25 25 27 26 30 29 29Z" fill="#77ffff" />
        </g>
      );
  }
}

export function PlayerAvatar({ name, avatar = 'initial', className }: {
  name: string;
  avatar?: AvatarId;
  className?: string;
}) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() || '?';
  return (
    <svg role="img" aria-label={name} viewBox="0 0 48 48" className={cx('text-neon', className)}>
      <path d="M24 2 44 13v22L24 46 4 35V13Z" className="fill-void stroke-current" />
      <path d="M24 6 40 15v18L24 42 8 33V15Z" className="fill-neon/15" />
      <path d="m15 7 9-5 9 5M4 20v8m40-8v8" stroke="currentColor" strokeWidth="2.5"
        fill="none" className="drop-shadow-[0_0_3px_currentColor]" />
      {avatar === 'initial' ? (
        <text x="24" y="25" dominantBaseline="central" textAnchor="middle"
          className="fill-current font-mono font-bold" fontSize="23">{initial}</text>
      ) : <Character avatar={avatar} />}
    </svg>
  );
}

export function AvatarPicker({ name, value, onChange }: {
  name: string;
  value: AvatarId;
  onChange: (avatar: AvatarId) => void;
}) {
  return (
    <fieldset className="my-4">
      <legend className="mb-2 text-sm font-medium">Player avatar</legend>
      <div className="grid max-w-sm grid-cols-5 gap-1.5">
        {PLAYER_AVATARS.map(id => (
          <label key={id} className="cursor-pointer">
            <input type="radio" name="avatar" value={id} checked={value === id}
              onChange={() => onChange(id)} className="peer sr-only" />
            <span className="flex flex-col items-center rounded-xl border border-muted/25 bg-void/60 py-2 text-[clamp(9px,2.7vw,11px)] capitalize peer-checked:border-neon peer-checked:bg-neon/10 peer-checked:text-neon peer-focus-visible:outline-2">
              <span aria-hidden className="w-full max-w-14"><PlayerAvatar name={name} avatar={id} className="w-full" /></span>
              {id}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
