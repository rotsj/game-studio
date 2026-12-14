import { createRoot } from 'react-dom/client';
import '@fontsource/orbitron/latin-900.css';
import '@fontsource/rajdhani/latin-600.css';
import '@fontsource/rajdhani/latin-700.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './ui/style.css';
import './ui/battle.css';
import './ui/salvage.css';
import App from './App';
import { useGameStore } from './store/useGameStore';
import { audio } from './engine/AudioEngine';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch(() => {
    useGameStore.setState({ notice: 'Offline install failed. Reconnect and reload to try again.' });
  });
}
function unlock() {
  audio.unlock();
}
document.addEventListener('pointerdown', unlock);
document.addEventListener('pointerup', unlock);
document.addEventListener('keydown', unlock);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && useGameStore.getState().screen === 'battle')
    useGameStore.setState({ paused: true });
});
createRoot(document.getElementById('root')!).render(<App />);
void useGameStore.getState().initialize();
