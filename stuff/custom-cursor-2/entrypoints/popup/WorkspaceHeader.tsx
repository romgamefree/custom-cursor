import SearchField from './SearchField.tsx';

export type WorkspaceTab = 'cursors' | 'trails' | 'clicks';

export const TABS: { id: WorkspaceTab; name: string; search: string }[] = [
  { id: 'cursors', name: 'Cursors', search: 'Search cursors' },
  { id: 'trails', name: 'Trails', search: 'Search trails' },
  { id: 'clicks', name: 'Click effects', search: 'Search click effects' },
];

interface WorkspaceHeaderProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  query: string;
  onQueryChange: (query: string) => void;
  enabled: boolean;
  ready: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  onCreate: () => void;
}

export default function WorkspaceHeader({
  activeTab, onTabChange, query, onQueryChange, enabled, ready, onToggleEnabled, onCreate,
}: WorkspaceHeaderProps) {
  const power = enabled ? 'Turn off and restore defaults' : 'Turn on';
  return (
    <>
      <header className="topbar">
        <SearchField id="search-input" label={TABS.find(tab => tab.id === activeTab)!.search} value={query} onChange={onQueryChange} />
        <button id="create-button" className="icon-button" type="button" title="Create my cursor" aria-label="Create my cursor" onClick={onCreate}>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M8 3v10M3 8h10" />
          </svg>
        </button>
        <button id="extension-power" className="icon-button power-button" type="button" role="switch" aria-checked={enabled}
          title={power} aria-label="Custom cursors, trails and click effects" disabled={!ready} onClick={() => onToggleEnabled(!enabled)}>
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M4.825 1.491a.499.499 0 1 1 .356.934A6.5 6.5 0 0 0 .999 8.5a6.5 6.5 0 1 0 8.827-6.071.5.5 0 1 1 .358-.934 7.5 7.5 0 1 1-5.36-.004z" />
            <path d="M7.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 1 1-1 0v-6a.5.5 0 0 1 .5-.5z" />
          </svg>
        </button>
      </header>
      <div className="tabs" role="group" aria-label="What to choose">
        {TABS.map(tab => <button type="button" key={tab.id} aria-pressed={activeTab === tab.id} onClick={() => onTabChange(tab.id)}>{tab.name}</button>)}
      </div>
    </>
  );
}
