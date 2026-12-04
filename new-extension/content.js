const STYLE_ID = 'vanilla-custom-cursor';

function removeCursorStyle() {
  document.querySelector(`#${STYLE_ID}`)?.remove();
  document.documentElement.style.removeProperty('cursor');
  document.body?.style.removeProperty('cursor');
}

function applyCursor(pack) {
  if (!pack?.cursor?.path || !pack?.pointer?.path) return;
  removeCursorStyle();
  const cursor = `url("${pack.cursor.path}") ${pack.cursor.offsetSizeX || 0} ${pack.cursor.offsetSizeY || 0}, auto`;
  const pointer = `url("${pack.pointer.path}") ${pack.pointer.offsetSizeX || 0} ${pack.pointer.offsetSizeY || 0}, pointer`;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `html, body, body select { cursor: ${cursor} !important; } body a, body button, body [role="button"], body input, body textarea, body select { cursor: ${pointer} !important; }`;
  (document.head || document.documentElement).append(style);
}

chrome.storage.local.get('selected').then(({ selected }) => applyCursor(selected));
chrome.runtime.onMessage.addListener(message => {
  if (message.action === 'clear') removeCursorStyle();
  if (message.action === 'changeCursorPack') chrome.storage.local.get('selected').then(({ selected }) => applyCursor(selected));
});
