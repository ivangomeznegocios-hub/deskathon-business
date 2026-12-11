/** Entrada de la galería (solo en desarrollo): /src/hormiguero/galeria.html */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../estilos/tokens.css';
import './hormiguero.css';
import { GaleriaHormiguero } from './Galeria';

createRoot(document.getElementById('raiz') as HTMLElement).render(
  <StrictMode>
    <GaleriaHormiguero />
  </StrictMode>,
);
