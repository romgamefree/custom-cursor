export type WorkspaceTab = 'cursors' | 'trails' | 'clicks';

interface WorkspaceHeaderProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  enabled: boolean;
  ready: boolean;
  onToggleEnabled: (enabled: boolean) => void;
}

export default function WorkspaceHeader({ activeTab, onTabChange, enabled, ready, onToggleEnabled }: WorkspaceHeaderProps) {
  return (
    <header className="topbar">
      <h1><span className="brand-mark" aria-hidden="true" />Custom Cursor</h1>
      <div className="filters" role="group" aria-label="Workspace views">
        <button type="button" aria-pressed={activeTab === 'cursors'} onClick={() => onTabChange('cursors')}>Cursors</button>
        <button type="button" aria-pressed={activeTab === 'trails'} onClick={() => onTabChange('trails')}>Trails</button>
        <button type="button" aria-pressed={activeTab === 'clicks'} onClick={() => onTabChange('clicks')}>Click effects</button>
      </div>
      <label className="effect-switch">
        <span className="effect-state">{enabled ? 'On' : 'Off'}</span>
        <input id="extension-power" type="checkbox" role="switch" aria-label="Enable custom cursors, trails and click effects" checked={enabled} disabled={!ready} onChange={event => onToggleEnabled(event.target.checked)} />
        <span className="switch-track" aria-hidden="true" />
      </label>
    </header>
  );
}
