/** @module workmedia/main */
import { createRoot } from 'react-dom/client';
import { onLifecycle } from '@mentalok.io/app-sdk/web';
import '@mentalok.io/app-sdk/theme.css';
import { App } from './App.js';
import './style.css';

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
function dispose() { root.unmount(); }
window.addEventListener('pagehide',dispose,{once:true});
try { onLifecycle(state => { if (state === 'disposed') dispose(); }); }
catch { /* Standalone Vite has no host lifecycle. */ }
