import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Registrar el Service Worker para capacidades PWA en móviles
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then((registration) => {
        console.log('✅ PWA Service Worker registrado con éxito en el ámbito:', registration.scope);
      })
      .catch((error) => {
        console.error('❌ Fallo al registrar el PWA Service Worker:', error);
      });
  });
}

