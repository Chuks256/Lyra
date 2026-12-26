import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Fade in after React paints
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    document.getElementById('lyra-reload-overlay')?.classList.remove('active');
  });
});
