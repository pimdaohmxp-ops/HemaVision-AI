import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import VisualizationTest from './testing/VisualizationTest'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {import.meta.env.DEV && new URLSearchParams(window.location.search).get('visualizationTest') === '1' ? <VisualizationTest /> : <App />}
  </StrictMode>,
)
