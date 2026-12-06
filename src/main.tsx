import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {installAntiExtractGuards} from './utils/antiExtract';

installAntiExtractGuards();

createRoot(document.getElementById('root')!).render(<App />);
