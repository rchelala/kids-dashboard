import React, { lazy, Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './App.css'

// ?moves opens a hidden page that plays every character move (for testing).
const MovesDemo = lazy(() => import('./components/MovesDemo'))
const showDemo = new URLSearchParams(window.location.search).has('moves')

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {showDemo ? <Suspense fallback={null}><MovesDemo /></Suspense> : <App />}
  </React.StrictMode>
)
