import {createRoot} from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans/index.css'
import './style.css'
import Journal from './Journal'

createRoot(document.getElementById('root')!).render(<Journal/>)
