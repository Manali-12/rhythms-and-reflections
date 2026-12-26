import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { InfoTooltip } from '../../components/InfoTooltip';
import { MEDIA_PALETTE, mediaPaletteColors } from '../../api/settings';
import { useMediaShelves } from '../media/useMediaShelves';

/** Dashboard cards for shelves / today’s picks that are pinned. */
export function PinnedMediaCards() {
  const { shelves } = useMediaShelves();
  const pinnedShelves = shelves.filter((s) => s.pinned);
  const picks = shelves.filter((s) => s.pinTodayPick && s.todayPickId);

  if (pinnedShelves.length === 0 && picks.length === 0) return null;

  return (
    <div className="pinned-media-wrap">
      {pinnedShelves.map((shelf) => (
        <section key={`shelf-${shelf.id}`} className="bento-card pinned-media-card">
          <div className="bento-head">
            <h2 className="bento-title">
              <span className="emoji">{shelf.emoji}</span>
              {shelf.title}
              <InfoTooltip content="Pinned media shelf — open Playlist to manage items." />
            </h2>
            <Link className="bento-link" to={`/media?shelf=${shelf.kind === 'custom' ? shelf.id : shelf.kind}`}>
              Open <Icon name="chevron-right" size={13} strokeWidth={2.4} />
            </Link>
          </div>
          {shelf.items.length === 0 ? (
            <div className="empty-note">No items yet.</div>
          ) : (
            <ul className="pinned-media-list">
              {shelf.items.slice(0, 5).map((it) => {
                const c = mediaPaletteColors(it.color);
                return (
                  <li key={it.id} className="pinned-media-row" style={{ background: c.bg, color: c.fg }}>
                    <span className="pinned-media-title">{it.title}</span>
                    {it.subtitle ? <span className="pinned-media-sub">{it.subtitle}</span> : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ))}

      {picks.map((shelf) => {
        const item = shelf.items.find((it) => it.id === shelf.todayPickId);
        if (!item) return null;
        const c = mediaPaletteColors(item.color);
        const swatch = MEDIA_PALETTE.find((p) => p.id === item.color);
        return (
          <section key={`pick-${shelf.id}`} className="bento-card pinned-media-card">
            <div className="bento-head">
              <h2 className="bento-title">
                <span className="emoji">{shelf.emoji}</span>
                Today’s pick
                <InfoTooltip content={`From ${shelf.title} — pin or change the pick on the Playlist page.`} />
              </h2>
              <Link className="bento-link" to={`/media?shelf=${shelf.kind === 'custom' ? shelf.id : shelf.kind}`}>
                Shelf <Icon name="chevron-right" size={13} strokeWidth={2.4} />
              </Link>
            </div>
            <div className="pinned-pick" style={{ background: c.bg, color: c.fg }}>
              <strong>{item.title}</strong>
              {item.subtitle ? <span>{item.subtitle}</span> : null}
              {item.url ? (
                <a href={item.url} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>
                  Open link →
                </a>
              ) : null}
              {swatch ? <span className="muted" style={{ opacity: 0.75 }}>{swatch.label}</span> : null}
            </div>
          </section>
        );
      })}
    </div>
  );
}
