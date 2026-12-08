import { initializeEffects } from '../lib/effects.js';
import { initializeCursor } from '../lib/content.js';

export default defineContentScript({
  matches: ['<all_urls>'],
  allFrames: true,
  runAt: 'document_start',
  main() {
    initializeEffects();
    initializeCursor();
  },
});