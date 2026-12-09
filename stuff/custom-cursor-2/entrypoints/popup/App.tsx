import { browser } from 'wxt/browser';
import { useState } from 'react';
import WorkspaceHeader from './WorkspaceHeader.tsx';
import type { WorkspaceTab } from './WorkspaceHeader.tsx';
import ClickLibrary from './ClickLibrary.tsx';
import EffectInspector from './EffectInspector.tsx';
import EffectLibrary from './EffectLibrary.tsx';
import EffectSettings from './EffectSettings.tsx';
import CursorLibrary from './CursorLibrary.tsx';
import CursorSettings from './CursorSettings.tsx';
import { useCursorWorkspace } from './useCursorWorkspace.ts';
import './style.css';

export default function App({ expanded = false }) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() => {
    const view = new URLSearchParams(location.search).get('view');
    if (expanded && view === 'clicks') return 'clicks';
    return expanded && (view === 'trails' || view === 'effects') ? 'trails' : 'cursors';
  });
  const [effectQuery, setEffectQuery] = useState('');
  const {
    collections, selected, size, enabled, powerChanging, effects, opacity, effectSize, clickOpacity, clickSize, selectedClickEffect, selectedEffect, selectedMotion, ready, status, sliders,
    selectCursor, selectClickEffect, selectEffect, selectMotion, resetTrail, resetClickEffect, resetCursor, toggleEnabled, showError,
  } = useCursorWorkspace();

  const expandWorkspace = () => {
    const url = new URL(browser.runtime.getURL('/options.html'));
    if (activeTab !== 'cursors') url.searchParams.set('view', activeTab);
    browser.tabs.create({ url: url.href }).catch(showError);
  };
  const canCustomize = ready && enabled && !powerChanging;

  return <main className={expanded ? 'popup expanded' : 'popup'}>
    <WorkspaceHeader activeTab={activeTab} onTabChange={setActiveTab} enabled={enabled} ready={ready && !powerChanging} onToggleEnabled={toggleEnabled} />
    <div className="workspace">
      <CursorLibrary collections={collections} hidden={activeTab !== 'cursors'} selected={selected} ready={ready} disabled={!canCustomize} onSelect={selectCursor} />
      {activeTab === 'trails' && <EffectLibrary selectedEffect={selectedEffect} ready={ready} disabled={!canCustomize} query={effectQuery} onQueryChange={setEffectQuery} onSelect={selectEffect} />}
      {activeTab === 'clicks' && (
        <ClickLibrary choice={selectedClickEffect} enabled={enabled && effects} disabled={!canCustomize} onSelect={selectClickEffect} onReset={resetClickEffect}>
          <EffectSettings name="click" title="Adjust click effect" opacity={clickOpacity} effectSize={clickSize}
            disabled={!canCustomize || !effects} opacitySlider={sliders.clickOpacity} effectSizeSlider={sliders.clickSize} />
        </ClickLibrary>
      )}
      {activeTab === 'trails' && (
        <EffectInspector selectedEffect={selectedEffect} selectedMotion={selectedMotion} ready={ready} disabled={!canCustomize} query={effectQuery}
          onReset={resetTrail} onSelect={selectEffect} onSelectMotion={selectMotion}>
          <EffectSettings name="trail" title="Adjust trail" opacity={opacity} effectSize={effectSize}
            disabled={!canCustomize || !effects} opacitySlider={sliders.opacity} effectSizeSlider={sliders.effectSize} />
        </EffectInspector>
      )}
      {activeTab === 'cursors' && (
        <CursorSettings selected={selected} size={size} disabled={!canCustomize} sizeSlider={sliders.size}
          onReset={resetCursor} />
      )}
    </div>

    <footer className="popup-footer">
      <p className="status" role="status" data-state={status.type}>{status.text}</p>
      <div className="footer-actions">
        <a className="rate-link" href={`https://chromewebstore.google.com/detail/${browser.runtime.id}/reviews`} target="_blank" rel="noopener noreferrer">Rate us</a>
        {!expanded && <button type="button" className="workspace-button" onClick={expandWorkspace}>Open workspace <span aria-hidden="true">&#8599;</span></button>}
        <button className="create-button" type="button" onClick={() => browser.tabs.create({ url: browser.runtime.getURL('/create.html') }).catch(showError)}>
        <span aria-hidden="true">+</span> Create cursor
        </button>
      </div>
    </footer>
  </main>;
}
