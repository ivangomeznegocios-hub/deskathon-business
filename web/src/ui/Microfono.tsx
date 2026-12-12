/**
 * MICRÓFONO · dictar en vez de escribir (vuelta del dueño: un micrófono en todos los lugares donde se escribe).
 *
 * Usa el reconocimiento de voz que ya trae el navegador, en español de México: nada nuestro ni de paga.
 * Si el navegador no lo trae (o la interfaz corre dentro del panel de Deska, donde no hay micrófono), el botón
 * no aparece. Lo dictado cae en la caja para que el dueño lo revise y se manda normal, con su botón de siempre.
 */
import { useEffect, useRef, useState } from 'react';
import { plataforma } from '../plataforma';
import { IconoAlto, IconoMicrofono } from './iconos';

interface AlternativaVoz {
  transcript: string;
}
interface ResultadoVoz {
  readonly isFinal: boolean;
  readonly length: number;
  [indice: number]: AlternativaVoz;
}
interface EventoVoz {
  resultIndex: number;
  results: { readonly length: number; [indice: number]: ResultadoVoz };
}
interface Reconocedor {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: EventoVoz) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type ClaseReconocedor = new () => Reconocedor;

function claseReconocedor(): ClaseReconocedor | null {
  if (typeof window === 'undefined' || plataforma.nombre !== 'web') return null;
  const w = window as unknown as { SpeechRecognition?: ClaseReconocedor; webkitSpeechRecognition?: ClaseReconocedor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** ¿Este navegador puede dictar? (Se decide una vez: no cambia mientras la página está abierta.) */
export const HAY_MICROFONO = claseReconocedor() !== null;

/** Une lo dictado a lo que ya estaba escrito: con un espacio en medio y mayúscula si empieza una frase. */
export function unirDictado(previo: string, dictado: string): string {
  const limpio = dictado.replace(/\s+/g, ' ').trim();
  if (!limpio) return previo;
  const base = previo.replace(/\s+$/, '');
  const empiezaFrase = base === '' || /[.!?¡¿]$/.test(base);
  const texto = empiezaFrase ? limpio.charAt(0).toLocaleUpperCase('es-MX') + limpio.slice(1) : limpio;
  return base === '' ? texto : `${base} ${texto}`;
}

const PROBLEMAS: Record<string, string> = {
  'not-allowed': 'Para dictar, dale permiso al micrófono en tu navegador.',
  'service-not-allowed': 'Para dictar, dale permiso al micrófono en tu navegador.',
  'no-speech': 'No alcancé a escucharte. Toca el micrófono y vuelve a hablar.',
  'audio-capture': 'No encontré un micrófono en tu equipo.',
  network: 'Ahorita no pude escucharte. Escríbelo, por favor.',
};

interface Props {
  /** Recibe cada pedazo ya dictado (frase terminada). */
  alDictar: (texto: string) => void;
  /** Para lectores de pantalla: "Dictar tu respuesta". */
  etiqueta?: string;
  className?: string;
  disabled?: boolean;
}

export function BotonMicrofono({ alDictar, etiqueta = 'Dictar en vez de escribir', className, disabled = false }: Props) {
  const [escuchando, setEscuchando] = useState(false);
  const [parcial, setParcial] = useState('');
  const [problema, setProblema] = useState<string | null>(null);
  const rec = useRef<Reconocedor | null>(null);
  const alDictarVivo = useRef(alDictar);
  alDictarVivo.current = alDictar;

  // Al salir de la pantalla, se suelta el micrófono.
  useEffect(() => () => rec.current?.abort(), []);

  useEffect(() => {
    if (!problema) return;
    const reloj = setTimeout(() => setProblema(null), 6000);
    return () => clearTimeout(reloj);
  }, [problema]);

  if (!HAY_MICROFONO) return null;

  function empezar() {
    const Clase = claseReconocedor();
    if (!Clase) return;
    setProblema(null);
    setParcial('');
    let r: Reconocedor;
    try {
      r = new Clase();
    } catch {
      setProblema(PROBLEMAS.network);
      return;
    }
    r.lang = 'es-MX';
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      let vivo = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const resultado = e.results[i];
        const texto = resultado?.[0]?.transcript ?? '';
        if (resultado?.isFinal) {
          if (texto.trim()) alDictarVivo.current(texto);
        } else {
          vivo += texto;
        }
      }
      setParcial(vivo.trim());
    };
    r.onerror = (e) => {
      if (e.error && e.error !== 'aborted') setProblema(PROBLEMAS[e.error] ?? PROBLEMAS.network);
    };
    r.onend = () => {
      setEscuchando(false);
      setParcial('');
      if (rec.current === r) rec.current = null;
    };
    rec.current = r;
    try {
      r.start();
      setEscuchando(true);
    } catch {
      rec.current = null;
      setProblema(PROBLEMAS.network);
    }
  }

  function terminar() {
    rec.current?.stop();
  }

  const aviso = escuchando ? parcial || 'Te escucho… cuando termines, toca para parar.' : problema;

  return (
    <span className={['microfono', escuchando ? 'microfono--escuchando' : '', className ?? ''].filter(Boolean).join(' ')}>
      <button
        type="button"
        className="microfono__boton"
        onClick={escuchando ? terminar : empezar}
        disabled={disabled && !escuchando}
        aria-pressed={escuchando}
        aria-label={escuchando ? 'Dejar de dictar' : etiqueta}
        title={escuchando ? 'Dejar de dictar' : etiqueta}
      >
        {escuchando ? <IconoAlto tamano={18} /> : <IconoMicrofono tamano={20} />}
      </button>
      {aviso && (
        <span className={`microfono__aviso ${problema && !escuchando ? 'microfono__aviso--problema' : ''}`} role="status">
          {aviso}
        </span>
      )}
    </span>
  );
}
