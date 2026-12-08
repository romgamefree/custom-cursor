import PictureEditor from './PictureEditor.tsx';
import CursorPreview from './CursorPreview.tsx';
import SavedCursors from './SavedCursors.tsx';
import { useCursorCreator } from './useCursorCreator.ts';
import './style.css';

export default function Creator() {
  const {
    active, setActive, slot, shown, cursor, pointer, patch, showError, setPicture, discardPointer,
    connection, name, setName, busy, add, download, status, mine, removing, remove,
  } = useCursorCreator();

  return <main className="creator">
    <header className="creator-head">
      <div>
        <h1>Create your cursor</h1>
        <p className="intro">Turn any picture into a cursor. Your picture stays in your browser.</p>
      </div>
      {connection !== 'ready' && <div className="extension-state" data-state={connection} role="status">
        {connection === 'checking' ? 'Checking extension…' : 'Extension not connected'}
      </div>}
    </header>
    <div className="workspace">
      <PictureEditor active={active} setActive={setActive} slot={slot} shown={shown}
        setPicture={setPicture} patch={patch} discardPointer={discardPointer} />
      <CursorPreview active={active} slot={slot} shown={shown} cursor={cursor} pointer={pointer} patch={patch} showError={showError}>
        <label className="name-field">Name <input type="text" maxLength={40} placeholder="My cursor" autoComplete="off" value={name}
          onChange={event => setName(event.target.value)} /></label>
        <div className="buttons">
          <button type="button" className="primary" disabled={!cursor || busy || connection !== 'ready'} onClick={add}>Add to extension</button>
          <button type="button" disabled={!cursor || busy} onClick={download}>Download PNG</button>
        </div>
        <p className="status" role="status" data-state={status.type}>{status.text}</p>
      </CursorPreview>
    </div>
    <SavedCursors mine={mine} removing={removing} remove={remove} />
  </main>;
}
