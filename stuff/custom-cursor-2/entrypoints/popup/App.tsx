import { browser } from 'wxt/browser';
import { useState } from 'react';
import WorkspaceHeader from './WorkspaceHeader.tsx';
import type { WorkspaceTab } from './WorkspaceHeader.tsx';
import ClickLibrary from './ClickLibrary.tsx';
import CursorLibrary from './CursorLibrary.tsx';
import EffectLibrary from './EffectLibrary.tsx';
import SettingsPanel, { CursorControls, EffectControls, MotionSelect } from './SettingsPanel.tsx';
import { findClickEffect } from '../../lib/click-effects.ts';
import { findEffectPreset } from '../../lib/effect-catalog.ts';
import { useCursorWorkspace } from './useCursorWorkspace.ts';
import './style.css';

export default function App({ expanded = false }) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() => {
    const view = new URLSearchParams(location.search).get('view');
    if (expanded && view === 'clicks') return 'clicks';
    return expanded && (view === 'trails' || view === 'effects') ? 'trails' : 'cursors';
  });
  // Each tab keeps its own search, so switching tabs never hides a list behind another tab's words.
  const [queries, setQueries] = useState<Record<WorkspaceTab, string>>({ cursors: '', trails: '', clicks: '' });
  const {
    collections, selected, size, enabled, powerChanging, effects, opacity, effectSize, clickOpacity, clickSize, selectedClickEffect, selectedEffect, selectedMotion, ready, status, sliders,
    selectCursor, selectClickEffect, selectEffect, selectMotion, resetCursor, toggleEnabled, toggleEffects, showError,
  } = useCursorWorkspace();

  const openTab = (url: string) => browser.tabs.create({ url }).catch(showError);
  const expandWorkspace = () => {
    const url = new URL(browser.runtime.getURL('/options.html'));
    if (activeTab !== 'cursors') url.searchParams.set('view', activeTab);
    openTab(url.href);
  };
  const canCustomize = ready && enabled && !powerChanging;
  const query = queries[activeTab];
  const trail = findEffectPreset(selectedEffect);
  const click = findClickEffect(selectedClickEffect);
  // Opened while switched off, the popup would otherwise be greyed out without a word.
  const message = status.text ?? (ready && !enabled && !powerChanging ? 'Custom Cursor is off. Press the power button to turn it on.' : undefined);
  const panelLabel = { cursors: 'Cursor settings', trails: 'Trail settings', clicks: 'Click effect settings' }[activeTab];

  return <main className={expanded ? 'popup expanded' : 'popup'}>
    <div className="head">
      <WorkspaceHeader activeTab={activeTab} onTabChange={setActiveTab} query={query}
        onQueryChange={value => setQueries(previous => ({ ...previous, [activeTab]: value }))}
        enabled={enabled} ready={ready && !powerChanging} onToggleEnabled={toggleEnabled}
        onCreate={() => openTab(browser.runtime.getURL('/create.html'))} />
      <p className="status" role="status" data-state={status.type}>{message}</p>
    </div>

    {/* The three tabs share this panel and the list under it; only their contents change. */}
    <SettingsPanel label={panelLabel} effects={effects} disabled={!canCustomize} onToggleEffects={toggleEffects}>
      {activeTab === 'cursors' && <CursorControls size={size} disabled={!canCustomize} sizeSlider={sliders.size} />}
      {activeTab === 'trails' && (
        <EffectControls name="trail" title="Trail" active={trail?.name} opacity={opacity} effectSize={effectSize}
          disabled={!canCustomize || !effects} opacitySlider={sliders.opacity} effectSizeSlider={sliders.effectSize}>
          <MotionSelect value={selectedMotion} disabled={!canCustomize || !effects || !trail} onChange={selectMotion} />
        </EffectControls>
      )}
      {activeTab === 'clicks' && (
        <EffectControls name="click" title="Click effect" active={click?.name} opacity={clickOpacity} effectSize={clickSize}
          disabled={!canCustomize || !effects} opacitySlider={sliders.clickOpacity} effectSizeSlider={sliders.clickSize} />
      )}
    </SettingsPanel>

    {activeTab === 'cursors' && <CursorLibrary collections={collections} query={query} selected={selected} ready={ready}
      disabled={!canCustomize} onSelect={selectCursor} onReset={resetCursor} />}
    {activeTab === 'trails' && <EffectLibrary selectedEffect={selectedEffect} query={query} ready={ready}
      disabled={!canCustomize} onSelect={selectEffect} />}
    {activeTab === 'clicks' && <ClickLibrary choice={selectedClickEffect} query={query} ready={ready}
      disabled={!canCustomize} onSelect={selectClickEffect} />}

    <footer className="popup-footer">
      <a href={`https://chromewebstore.google.com/detail/${browser.runtime.id}/reviews`} target="_blank" rel="noopener noreferrer">Rate us</a>
      {!expanded && <button type="button" onClick={expandWorkspace}>Open workspace <span aria-hidden="true">&#8599;</span></button>}
    </footer>
  </main>;
}
