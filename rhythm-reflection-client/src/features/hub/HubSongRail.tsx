import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { InfoTooltip } from '../../components/InfoTooltip';
import { Input } from '../../components/ui';
import { useDebounced } from '../../hooks/useDebounced';
import { useMediaShelves } from '../media/useMediaShelves';

function looksLikeUrl(value: string) {
  return /^https?:\/\//i.test(value.trim());
}

/** Right-rail “Today’s song” — title + optional artist/URL, open/preview. */
export function HubSongRail({ dateKey }: { dateKey: string }) {
  const { getSong, setSong } = useMediaShelves();
  const stored = getSong(dateKey);
  const [title, setTitle] = useState(stored.title);
  const [artist, setArtist] = useState(stored.artist ?? '');
  const [url, setUrl] = useState(stored.url ?? '');
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const s = getSong(dateKey);
    setTitle(s.title);
    setArtist(s.artist ?? '');
    setUrl(s.url ?? '');
    // Only re-hydrate when the calendar day changes — not on every settings tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateKey]);

  const persist = useDebounced((next: { title: string; artist: string; url: string }) => {
    setSong(dateKey, next);
  }, 500);

  const update = (patch: Partial<{ title: string; artist: string; url: string }>) => {
    const next = {
      title: patch.title ?? title,
      artist: patch.artist ?? artist,
      url: patch.url ?? url,
    };
    if (patch.title !== undefined) setTitle(patch.title);
    if (patch.artist !== undefined) setArtist(patch.artist);
    if (patch.url !== undefined) setUrl(patch.url);
    persist(next);
  };

  const openHref = url.trim() && looksLikeUrl(url) ? url.trim() : null;

  return (
    <aside className="hub-rail-card hub-song-rail" aria-label="Today’s song">
      <div className="hub-rail-card-head">
        <span className="hub-rail-card-title">
          <Icon name="play" size={14} strokeWidth={2.2} />
          Today’s song
          <InfoTooltip content="Quick capture for a song of the day — name, optional artist or link. Full lists live on Playlist." />
        </span>
        <Link className="hub-rail-card-link" to="/media?shelf=playlist" title="Open Playlist">
          Playlist
        </Link>
      </div>

      <div className="hub-song-fields">
        <Input
          value={title}
          onChange={(e) => update({ title: e.target.value })}
          placeholder="Song name"
          aria-label="Song name"
        />
        {expanded || artist || url ? (
          <>
            <Input
              value={artist}
              onChange={(e) => update({ artist: e.target.value })}
              placeholder="Artist (optional)"
              aria-label="Artist"
            />
            <Input
              value={url}
              onChange={(e) => update({ url: e.target.value })}
              placeholder="Link (optional)"
              aria-label="Song link"
            />
          </>
        ) : (
          <button type="button" className="hub-song-more" onClick={() => setExpanded(true)}>
            + Artist / link
          </button>
        )}
      </div>

      {(title.trim() || openHref) && (
        <div className="hub-song-actions">
          {openHref ? (
            <a className="hub-song-open" href={openHref} target="_blank" rel="noreferrer">
              <Icon name="play" size={13} strokeWidth={2.4} />
              Open / preview
            </a>
          ) : title.trim() ? (
            <span className="hub-song-preview muted">
              {title.trim()}
              {artist.trim() ? ` · ${artist.trim()}` : ''}
            </span>
          ) : null}
        </div>
      )}
    </aside>
  );
}
