import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/rakkas/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-800.css';
import './style.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
