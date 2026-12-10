import { useState } from 'react';

// One thumbnail in the grid: a picture, or a glyph tinted with the effect's colours.
export interface Card {
  id: string | number;
  name: string;
  image?: string;
  symbol?: string;
  colors?: readonly string[];
}

export interface CardGroup<T extends Card> {
  key: string;
  name: string;
  cards: T[];
  // Shown instead of the grid while the group has no cards; without it an empty group is left out.
  placeholder?: string;
}

interface CollectionsProps<T extends Card> {
  label: string;
  groups: CardGroup<T>[];
  query: string;
  selectedId: string | number | undefined;
  noneLabel: string;
  emptyText: string;
  ready: boolean;
  disabled: boolean;
  onSelect: (card: T) => void;
  onSelectNone: () => void;
}

function glyphStyle(colors: readonly string[] | undefined) {
  if (!colors?.length) return undefined;
  return { backgroundImage: `linear-gradient(135deg, ${colors[0]}, ${colors[colors.length - 1]})` };
}

// The list under the tabs. Cursors, trails and click effects all use it, so
// the three tabs look and behave the same.
export default function Collections<T extends Card>({
  label, groups, query, selectedId, noneLabel, emptyText, ready, disabled, onSelect, onSelectNone,
}: CollectionsProps<T>) {
  const [collapsed, setCollapsed] = useState(new Set<string>());
  const search = query.trim().toLowerCase();
  const visible = groups.map(group => ({
    ...group,
    cards: group.cards.filter(card => (card.name + ' ' + group.name).toLowerCase().includes(search)),
  })).filter(group => group.cards.length || (group.placeholder && ready && !search));
  const noneSelected = selectedId === undefined;

  function toggle(key: string) {
    setCollapsed(previous => {
      const next = new Set(previous);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  return (
    <section className="collections" aria-label={label} aria-busy={!ready}>
      {!search && <button type="button" className={'none-button' + (noneSelected ? ' selected' : '')}
        aria-pressed={noneSelected} disabled={disabled} onClick={onSelectNone}>{noneLabel}</button>}
      {!visible.length && <p className="empty">{ready ? emptyText : 'Loading…'}</p>}
      {visible.map(group => {
        // A search shows every match, also in a group that was folded away.
        const open = Boolean(search) || !collapsed.has(group.key);
        return <section className="collection-section" key={group.key}>
          <h2 className="collection-title">
            <button type="button" className="collection-toggle" aria-expanded={open} onClick={() => toggle(group.key)}>
              <span>{group.name}</span>
              <svg className="collection-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
            </button>
          </h2>
          {open && !group.cards.length && <p className="collection-empty">{group.placeholder}</p>}
          {open && group.cards.length > 0 && <div className="cursor-grid">
            {group.cards.map(card => {
              const selected = selectedId === card.id;
              return <button type="button" key={card.id} title={card.name} aria-label={card.name} aria-pressed={selected}
                className={'cursor-card' + (selected ? ' selected' : '')} disabled={disabled} onClick={() => onSelect(card)}>
                {card.image
                  ? <img src={card.image} alt="" loading="lazy" />
                  : <span className="card-glyph" style={glyphStyle(card.colors)} aria-hidden="true">{card.symbol}</span>}
              </button>;
            })}
          </div>}
        </section>;
      })}
    </section>
  );
}
