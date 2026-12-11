/**
 * CARRIL A1 · el hormiguero vivo en pixel art. Nombres exportados que usa el carril A2:
 *
 *   <Hormiguero className? />                    lienzo completo; lee estado, vista y eventos por su cuenta.
 *   <RetratoHormiga clave tamano? estado? />      mini-retrato pixel (dock, ficha, chat). Nítido desde 28 px.
 *
 * Extras (opcionales) para A2:
 *   <IconoSemaforo semaforo tamano? />            ✓ círculo verde · ! triángulo ámbar · ✕ octágono coral · ? gris
 *   <IconoCamara camara hormiga? tamano? />       los 9 estados de cámara (+ "te necesita")
 *   <IconoEstadoHormiga estado hormiga />         ⚙ trabajando · ? te necesita · ✓ listo · ★ terminó
 *   nombreCorto(camara)                           "Logo", "Ficha de Google"… (el mismo texto del túnel)
 */
import './hormiguero.css';

export { Hormiguero, type PropsHormiguero } from './Hormiguero';
export { RetratoHormiga, type PropsRetrato } from './Retrato';
export { IconoCamara, IconoEstadoHormiga, IconoPixel, IconoSemaforo } from './IconosEstado';
export { nombreCorto } from './nombres';
