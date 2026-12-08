export type WorkspaceTab = 'cursors' | 'effects';

interface WorkspaceHeaderProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  effects: boolean;
  ready: boolean;
  onToggleEffects: (enabled: boolean) => void;
}

export default function WorkspaceHeader({ activeTab, onTabChange, effects, ready, onToggleEffects }: WorkspaceHeaderProps) {
  return (
    <header className="topbar">
      <h1><span className="brand-mark" aria-hidden="true" />Custom Cursor</h1>
      <div className="filters" role="group" aria-label="Workspace views">
        <button type="button" aria-pressed={activeTab === 'cursors'} onClick={() => onTabChange('cursors')}>Cursors</button>
        <button type="button" aria-pressed={activeTab === 'effects'} onClick={() => onTabChange('effects')}>Effects</button>
      </div>
      <label className="effect-switch">
        <span>Effects <span className="effect-state">{effects ? 'on' : 'off'}</span></span>
        <input id="effects-input" type="checkbox" role="switch" aria-label="Effects and animation" checked={effects} disabled={!ready} onChange={event => onToggleEffects(event.target.checked)} />
        <span className="switch-track" aria-hidden="true" />
      </label>
    </header>
  );
}
