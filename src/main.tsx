import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import 'lenis/dist/lenis.css';
import './index.css';
import './obsidian-glass.css';

createRoot(document.getElementById('root')!).render(<App />);

const bootLoader = document.getElementById('atmiya-boot-loader');
if (bootLoader) {
  bootLoader.style.opacity = '0';
  window.setTimeout(() => bootLoader.remove(), 220);
}
