import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GAME_CHANGER_GROUPS, countPermanentFastMana } from './commander-game-changers';
import { cx } from './ui/cx';

type CardImages = { image_uris?: { small?: string } };
type ScryfallCard = CardImages & { name: string; card_faces?: CardImages[] };

const cardNames = GAME_CHANGER_GROUPS.flatMap((group) => [...group.cards]);

export function GameChangerGallery({
  selected,
  onToggle,
  disabled,
}: {
  selected: ReadonlySet<string>;
  onToggle: (name: string) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [images, setImages] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState('');
  const query = filter.trim().toLowerCase();

  useEffect(() => {
    const controller = new AbortController();
    async function loadImages() {
      try {
        const response = await fetch('https://api.scryfall.com/cards/collection', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            identifiers: cardNames.map((name) => ({
              name: name === 'Tergrid, God of Fright'
                ? "Tergrid, God of Fright // Tergrid's Lantern"
                : name,
            })),
          }),
          signal: controller.signal,
        });
        if (!response.ok) return;
        const { data }: { data: ScryfallCard[] } = await response.json();
        const artwork: Record<string, string> = {};
        for (const card of data) {
          const image = card.image_uris?.small ?? card.card_faces?.[0]?.image_uris?.small;
          if (image) artwork[card.name.split(' // ')[0]!] = image;
        }
        if (!controller.signal.aborted) setImages(artwork);
      } catch {
        // The published checklist remains usable if card images are unavailable.
      }
    }
    void loadImages();
    return () => controller.abort();
  }, []);

  const groups = GAME_CHANGER_GROUPS
    .map(({ id, cards }) => ({
      id,
      cards: cards.filter((name) => name.toLowerCase().includes(query)),
    }))
    .filter(({ cards }) => cards.length);

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted" aria-live="polite">
        {t('bracketPicker.cardCount', {
          total: selected.size,
          fast: countPermanentFastMana(selected),
        })}
      </p>
      <input
        type="search"
        className="h-10 w-full rounded-lg border border-muted/30 bg-void/70 px-3 text-sm"
        aria-label={t('bracketPicker.searchCards')}
        placeholder={t('bracketPicker.searchCards')}
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      <div className="max-h-80 space-y-3 overflow-y-auto pe-1">
        {groups.length === 0 ? (
          <p className="text-xs text-muted">{t('bracketPicker.noCards')}</p>
        ) : null}
        {groups.map(({ id, cards }) => (
          <section key={id} aria-label={t(`bracketPicker.categories.${id}`)}>
            <p className="mb-1 text-xs font-semibold">{t(`bracketPicker.categories.${id}`)}</p>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-5">
              {cards.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={selected.has(name)}
                  disabled={disabled}
                  className={cx(
                    'flex min-h-11 flex-col items-center gap-1 rounded-lg border p-1 text-center text-xs',
                    selected.has(name)
                      ? 'border-neon bg-neon/15 text-neon'
                      : 'border-muted/20 text-ink hover:border-muted/50',
                  )}
                  onClick={() => onToggle(name)}
                >
                  {images[name] ? (
                    <img
                      alt=""
                      src={images[name]}
                      width={146}
                      height={204}
                      loading="lazy"
                      className="h-auto w-full max-w-[5rem] rounded"
                      onError={(event) => { event.currentTarget.hidden = true; }}
                    />
                  ) : null}
                  <span>{name}{selected.has(name) ? ' ✓' : ''}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
