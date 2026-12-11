/**
 * Red de seguridad (hallazgo H-20): si una parte de la pantalla falla al dibujarse, solo esa parte muestra
 * un aviso humano con "Intentar de nuevo"; lo demás sigue funcionando. Nunca una pantalla en blanco.
 *
 * Se usa alrededor de cada bloque de una solución, de cada espacio de trabajo (ficha, hormiguita, plática,
 * resumen), del hormiguero y de toda la app. Cuando cambia `llave` (otra ficha, otra versión) se vuelve a
 * intentar sola. Carril A3.
 */
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Si cambia, se vuelve a intentar (por ejemplo, al abrir otra ficha o llegar otra versión). */
  llave?: string | number;
  /** Qué no se pudo mostrar, en palabras del dueño: "esta parte", "esta ficha", "tu resumen"… */
  que?: string;
  /** Aviso chiquito (dentro de una ficha) o grande (pantalla completa). */
  tamano?: 'chico' | 'grande';
  /** Qué hacer al tocar "Intentar de nuevo", además de volver a dibujar. */
  alReintentar?: () => void;
}

interface Estado {
  fallo: boolean;
  intentos: number;
}

export class Resguardo extends Component<Props, Estado> {
  state: Estado = { fallo: false, intentos: 0 };

  static getDerivedStateFromError(): Partial<Estado> {
    return { fallo: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    // Para quien lo programa (la consola no la ve el dueño).
    console.error('[resguardo]', this.props.que ?? 'esta parte', error, info.componentStack);
  }

  componentDidUpdate(previas: Props): void {
    if (this.state.fallo && previas.llave !== this.props.llave) this.setState({ fallo: false });
  }

  private reintentar = (): void => {
    this.props.alReintentar?.();
    this.setState((e) => ({ fallo: false, intentos: e.intentos + 1 }));
  };

  render(): ReactNode {
    if (!this.state.fallo) return this.props.children;
    const que = this.props.que ?? 'esta parte';
    const grande = this.props.tamano === 'grande';
    return (
      <div className={`resguardo ${grande ? 'resguardo--grande' : ''}`} role="status">
        <p className="resguardo__texto">
          {grande ? 'Algo no se pudo mostrar bien.' : `No pudimos mostrar ${que}.`}{' '}
          <span className="resguardo__nota">{grande ? 'Tu trabajo está guardado.' : 'Lo demás sigue igual.'}</span>
        </p>
        <button type="button" className="boton boton--suave boton--chico" onClick={this.reintentar}>
          Intentar de nuevo
        </button>
      </div>
    );
  }
}
