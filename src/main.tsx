import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

registerSW({
  immediate: true,
  onOfflineReady() {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('buildingnote:offline-ready'));
    }
  },
});

createRoot(document.getElementById('root')!).render(<App />);
