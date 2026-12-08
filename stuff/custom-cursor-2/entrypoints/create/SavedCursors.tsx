import type { CursorId, CursorPack } from '../../lib/cursor-types.ts';

interface SavedCursorsProps {
  mine: CursorPack[];
  removing: ReadonlySet<CursorId>;
  remove: (pack: CursorPack) => Promise<void>;
}

export default function SavedCursors({ mine, removing, remove }: SavedCursorsProps) {
  return (
    <section className="panel mine" aria-labelledby="mine-title">
      <h2 id="mine-title">My cursors</h2>
      {!mine.length && <p className="hint">Cursors you add appear here and in the extension popup.</p>}
      <ul id="mine-list">{mine.map(pack => <li key={pack.id}>
        <img src={pack.image} alt="" /><span title={pack.name}>{pack.name}</span>
        <button type="button" aria-label={'Remove ' + pack.name} disabled={removing.has(pack.id)} onClick={() => void remove(pack)}>Remove</button>
      </li>)}</ul>
    </section>
  );
}
