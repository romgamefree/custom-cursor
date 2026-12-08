import { browser } from 'wxt/browser';
import { useState } from 'react';
import WorkspaceHeader from './WorkspaceHeader.tsx';
import type { WorkspaceTab } from './WorkspaceHeader.tsx';
import EffectInspector from './EffectInspector.tsx';
import EffectLibrary from './EffectLibrary.tsx';
import EffectSettings from './EffectSettings.tsx';
import CursorLibrary from './CursorLibrary.tsx';
import CursorSettings from './CursorSettings.tsx';
import { useCursorWorkspace } from './useCursorWorkspace.ts';
import './style.css';

export default function App({ expanded = false }) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() => expanded && new URLSearchParams(location.search).get('view') === 'effects' ? 'effects' : 'cursors');
  const [effectQuery, setEffectQuery] = useState('');
  const {
    collections, selected, size, effects, opacity, effectSize, clickBurst, selectedEffect, selectedMotion, ready, status, sliders,
    selectCursor, selectEffect, selectMotion, resetEffectSettings, resetCursor, toggleEffects, toggleClickBurst, showError,
  } = useCursorWorkspace();

  const expandWorkspace = () => {
    const url = new URL(browser.runtime.getURL('/options.html'));
    if (activeTab === 'effects') url.searchParams.set('view', 'effects');
    browser.tabs.create({ url: url.href }).catch(showError);
  };
  const effectSettings = <EffectSettings opacity={opacity} effectSize={effectSize} clickBurst={clickBurst}
    disabled={!ready || !effects} opacitySlider={sliders.opacity} effectSizeSlider={sliders.effectSize}
    onToggleClickBurst={toggleClickBurst} />;

  return <main className={expanded ? 'popup expanded' : 'popup'}>
    <WorkspaceHeader activeTab={activeTab} onTabChange={setActiveTab} effects={effects} ready={ready} onToggleEffects={toggleEffects} />
    <div className="workspace">
      <CursorLibrary collections={collections} hidden={activeTab !== 'cursors'} selected={selected} ready={ready} onSelect={selectCursor} />
      {activeTab === 'effects' && <EffectLibrary selectedEffect={selectedEffect} ready={ready} query={effectQuery} onQueryChange={setEffectQuery} onSelect={selectEffect} />}
      {activeTab === 'effects' ? (
        <EffectInspector selectedEffect={selectedEffect} selectedMotion={selectedMotion} ready={ready} query={effectQuery} expanded={expanded}
          onExpand={expandWorkspace} onReset={resetEffectSettings} onSelect={selectEffect} onSelectMotion={selectMotion}>
          {effectSettings}
        </EffectInspector>
      ) : (
        <CursorSettings expanded={expanded} selected={selected} size={size} ready={ready} sizeSlider={sliders.size}
          effectSettings={effectSettings} onExpand={expandWorkspace} onReset={resetCursor} />
      )}
    </div>

    <footer className="popup-footer">
      <p className="status" role="status" data-state={status.type}>{status.text}</p>
      <button className="create-button" type="button" onClick={() => browser.tabs.create({ url: browser.runtime.getURL('/create.html') }).catch(showError)}>
        <span aria-hidden="true">+</span> Create cursor
      </button>
    </footer>
  </main>;
}
