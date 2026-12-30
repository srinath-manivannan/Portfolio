import { startTransition } from 'react';
import { store } from '@/app/store';
import { startApp } from '@/prerender/startApp';
import '@/fonts.css';
import '@/index.css';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root not found in document.');
}

// As a transition: React then works in short slices and lets the browser breathe in between,
// instead of holding the main thread in one long task.
startTransition(() => {
  startApp(rootEl, store);
});
