import { useState, useSyncExternalStore } from 'react';
import { AVATAR_PAIRS, type AvatarId } from '@podyguard/shared';
import { getPortraits, isPortrait, portraits, subscribeToPortraits, type PortraitId } from './portraits';
import { cx } from './cx';
import { avatarArt } from './avatarArt';

function PortraitImage({ avatar }: { avatar: PortraitId }) {
  const artwork = useSyncExternalStore(subscribeToPortraits, getPortraits, getPortraits);
  if (!artwork) return null;
  return (
    <image key={avatar} href={artwork[avatar]} width="100" height="100"
      style={{ clipPath: "polygon(50% 0, 94% 24%, 94% 76%, 50% 100%, 6% 76%, 6% 24%)" }} />
  );
}

export function PlayerAvatar({ name, avatar = 'initial', className }: {
  name: string;
  avatar?: AvatarId;
  className?: string;
}) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() || '?';
  if (isPortrait(avatar)) {
    return (
      <svg role="img" aria-label={name} viewBox="0 0 100 100" className={className}>
        {/* Opaque portraits cover the initial as soon as they paint. Keep it on slow or failed loads. */}
        <path d="M50 1 94 25V75L50 99 6 75V25Z" className="fill-void" />
        <text aria-hidden="true" x="50" y="52" dominantBaseline="central" textAnchor="middle"
          className="fill-neon font-mono font-bold" fontSize="48">{initial}</text>
        <PortraitImage avatar={avatar} />
        <path d="M50 1 94 25V75L50 99 6 75V25Z" fill="none" className="stroke-neon/70" vectorEffect="non-scaling-stroke" />
      </svg>
    );
  }
  return (
    <svg role="img" aria-label={name} viewBox="0 0 48 48" className={cx('text-neon', className)}>
      <path d="M24 2 44 13v22L24 46 4 35V13Z" className="fill-void stroke-current" />
      <path d="M24 6 40 15v18L24 42 8 33V15Z" className="fill-neon/15" />
      <path d="m15 7 9-5 9 5M4 20v8m40-8v8" stroke="currentColor" strokeWidth="2.5"
        fill="none" className="drop-shadow-[0_0_3px_currentColor]" />
      {avatar === 'initial' ? (
        <text x="24" y="25" dominantBaseline="central" textAnchor="middle"
          className="fill-current font-mono font-bold" fontSize="23">{initial}</text>
      ) : avatarArt[avatar]}
    </svg>
  );
}

export function AvatarPicker({ name, value, onChange }: {
  name: string;
  value: AvatarId;
  onChange: (avatar: AvatarId) => void;
}) {
  const [painted, setPainted] = useState(value === 'initial' || isPortrait(value));
  const current = AVATAR_PAIRS.find(([portrait, neon]) => portrait === value || neon === value);
  const options = AVATAR_PAIRS.map(([portrait, neon]) => ({
    id: painted ? portrait : neon, label: portraits[portrait].label,
  }));
  return (
    <fieldset className="my-4 max-w-sm">
      <legend className="text-sm font-medium">Player avatar</legend>
      <div className="my-2 flex items-center gap-3">
        <PlayerAvatar name={name} avatar={value} className="size-20 shrink-0" />
        <div aria-live="polite">
          <p className="font-display font-semibold capitalize">{current ? portraits[current[0]].title : value}</p>
          {value !== 'initial' && (
            <button type="button" className="py-2 text-xs text-neon underline" onClick={() => onChange('initial')}>
              Use my initial
            </button>
          )}
        </div>
      </div>
      <div className="mb-2 flex gap-2">
        {['Painted', 'Neon'].map(collection => {
          const active = painted === (collection === 'Painted');
          return (
            <button key={collection} type="button" aria-pressed={active}
              onClick={() => setPainted(collection === 'Painted')}
              className={cx('flex-1 rounded-lg border py-2 font-mono text-xs',
                active ? 'border-neon bg-neon/15 text-neon' : 'border-muted/25 text-muted')}>
              {collection}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {[...options, { id: 'initial' as const, label: 'Initial' }].map(({ id, label }) => (
          <label key={id} className="min-w-0 cursor-pointer">
            <input type="radio" name="avatar" aria-label={label} value={id} checked={value === id}
              onChange={() => onChange(id)} className="peer sr-only" />
            <span className="flex h-full flex-col items-center rounded-xl border border-muted/25 bg-void/60 py-1 text-center text-[11px] capitalize peer-checked:border-neon peer-checked:bg-neon/10 peer-checked:text-neon peer-focus-visible:outline-2">
              <span aria-hidden className="w-full max-w-16"><PlayerAvatar name={name} avatar={id} className="w-full" /></span>
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
