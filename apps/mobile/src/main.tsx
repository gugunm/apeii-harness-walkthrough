import '@ionic/react/css/core.css'
import './app.css'
import { setupIonicReact } from '@ionic/react'
import { createRoot } from 'react-dom/client'
import { App } from './app'

setupIonicReact({ mode: 'md' })

createRoot(document.getElementById('root')!).render(<App />)
