import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Add scanline div to body
const scanline = document.createElement('div');
scanline.className = 'scanline';
document.body.appendChild(scanline);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)