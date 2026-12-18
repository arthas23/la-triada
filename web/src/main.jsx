import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { BolsaProvider } from './bolsa-estado.jsx';
import App from './App.jsx';
import './estilos.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <BolsaProvider>
        <App />
      </BolsaProvider>
    </BrowserRouter>
  </StrictMode>,
);
