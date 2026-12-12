/**
 * Vista ?bloques: un ejemplo de cada tipo de BloqueVista para revisar el dibujante de un vistazo,
 * en el ancho del celular y en el del panel de Deska.
 */
import { useState } from 'react';
import type { BloqueVista } from '../../../../shared/contrato';
import { entregableDemo, imagenDemo } from '../../../../shared/ejemplo';
import { Bloque } from './Bloques';

const ROSA = '#D9467A';
const VINO = '#5B1A3A';

function vistaDe(tipo: Parameters<typeof entregableDemo>[0], cual: BloqueVista['tipo']): BloqueVista {
  const bloque = entregableDemo(tipo).vista.find((b) => b.tipo === cual);
  if (!bloque) throw new Error(`Falta el ejemplo de ${cual}`);
  return bloque;
}

const EJEMPLOS: { tipo: BloqueVista['tipo']; nota: string; bloque: BloqueVista }[] = [
  { tipo: 'texto', nota: 'Texto con título, copiable', bloque: { ...vistaDe('textos_marca', 'texto'), copiable: true } as BloqueVista },
  { tipo: 'aviso', nota: 'Aviso · info', bloque: vistaDe('pasos_registro', 'aviso') },
  { tipo: 'aviso', nota: 'Aviso · riesgo', bloque: { tipo: 'aviso', tono: 'riesgo', texto: 'Hay una marca registrada muy parecida a la tuya. Antes de imprimir cajas, revísalo con un asesor.' } },
  { tipo: 'aviso', nota: 'Aviso · bien', bloque: { tipo: 'aviso', tono: 'bien', texto: 'Tu nombre no choca con ninguna marca conocida de pastelería.' } },
  { tipo: 'imagen', nota: 'Imagen en fondo claro', bloque: vistaDe('manual_marca', 'imagen') },
  {
    tipo: 'imagen',
    nota: 'Imagen en fondo oscuro',
    bloque: { tipo: 'imagen', titulo: 'Tu logo en fondo oscuro', url: imagenDemo('Dulce Lupita', VINO, 800, 400, '#FFF4EC'), alt: 'Logo de Dulce Lupita en fondo vino', fondo: 'oscuro' },
  },
  { tipo: 'galeria', nota: 'Galería (claro, oscuro y cuadros)', bloque: vistaDe('logo', 'galeria') },
  { tipo: 'opciones', nota: 'Opciones para elegir', bloque: vistaDe('logo', 'opciones') },
  {
    tipo: 'opciones',
    nota: 'Opciones de estilo (ya viene una elegida): miniaturas lado a lado',
    bloque: {
      tipo: 'opciones',
      pregunta: '¿Cómo prefieres tus imágenes?',
      elegida: 'estilo_ilustraciones',
      opciones: [
        { id: 'estilo_fotos', titulo: 'Con fotos reales', descripcion: 'Súbeme 3 o 4 fotos tuyas y las uso.' },
        { id: 'estilo_ilustraciones', titulo: 'Con ilustraciones', imagenUrl: imagenDemo('Ilustración', ROSA, 600, 600) },
        { id: 'estilo_colores', titulo: 'Solo mis colores', imagenUrl: imagenDemo('Tus colores', VINO, 600, 600) },
      ],
    },
  },
  { tipo: 'paleta', nota: 'Paleta copiable', bloque: vistaDe('paleta', 'paleta') },
  { tipo: 'tipografias', nota: 'Tipografías', bloque: vistaDe('paleta', 'tipografias') },
  { tipo: 'publicaciones', nota: 'Carrusel de publicaciones', bloque: vistaDe('semana1', 'publicaciones') },
  { tipo: 'calendario', nota: 'Calendario de la semana 1', bloque: vistaDe('semana1', 'calendario') },
  {
    tipo: 'guion',
    nota: 'Guion de video corto',
    bloque: {
      tipo: 'guion',
      titulo: 'Así decoramos un pastel de boda',
      duracion: '30 segundos',
      escenas: [
        { momento: '0 a 3 s', seVe: 'Tus manos poniendo la última flor sobre el pastel.', seDice: '¿Sabes cuánto tarda un pastel de boda?' },
        { momento: '3 a 20 s', seVe: 'Cortes rápidos: bizcocho, relleno, betún y flores.', seDice: 'Dos días de trabajo, todo hecho a mano.' },
        { momento: '20 a 30 s', seVe: 'El pastel terminado y tu logo.', seDice: 'Aparta tu fecha por WhatsApp.' },
      ],
    },
  },
  { tipo: 'tabla', nota: 'Tabla (se vuelve tarjetas en chico)', bloque: vistaDe('recomendacion_redes', 'tabla') },
  { tipo: 'pasos', nota: 'Pasos con enlace', bloque: vistaDe('pasos_registro', 'pasos') },
  { tipo: 'campos', nota: 'Campos copiables', bloque: vistaDe('ficha_google', 'campos') },
  { tipo: 'resenas', nota: 'Reseñas con su respuesta', bloque: vistaDe('respuestas_resenas', 'resenas') },
  { tipo: 'qr', nota: 'QR descargable', bloque: vistaDe('qr_resenas', 'qr') },
  { tipo: 'sitio', nota: 'Vista previa de la página', bloque: vistaDe('landing', 'sitio') },
  { tipo: 'anuncio', nota: 'Anuncio', bloque: vistaDe('anuncios', 'anuncio') },
  { tipo: 'anuncio', nota: 'Anuncio en Google (como resultado de búsqueda)', bloque: vistaDe('anuncios_google', 'anuncio') },
  {
    tipo: 'archivo',
    nota: 'Archivo',
    bloque: {
      tipo: 'archivo',
      titulo: 'Tu manual en PDF',
      archivo: { id: 'arc-demo', nombre: 'manual-de-marca.pdf', mime: 'application/pdf', peso: 842_000, url: imagenDemo('Manual', ROSA, 400, 520) },
      vistaUrl: imagenDemo('Manual de marca', '#FFF4EC', 400, 520, VINO),
    },
  },
  { tipo: 'enlace', nota: 'Enlace', bloque: { tipo: 'enlace', texto: 'Abrir tu perfil de Google', url: 'https://business.google.com/' } },
];

const ANCHOS = { celular: 358, panel: 463 } as const;

export function GaleriaBloques() {
  const [ancho, setAncho] = useState<keyof typeof ANCHOS>('celular');
  const [elegidas, setElegidas] = useState<Record<number, string>>({});
  const tipos = new Set(EJEMPLOS.map((e) => e.tipo));

  return (
    <main className="galeria-bloques">
      <header className="galeria-bloques__cabeza">
        <h1>Bloques de la vista previa</h1>
        <p>
          {tipos.size} tipos, {EJEMPLOS.length} ejemplos. Así se ve “Tu solución ya hecha” en cada ficha.
        </p>
        <div className="galeria-bloques__anchos" role="group" aria-label="Ancho de la columna">
          {(Object.keys(ANCHOS) as (keyof typeof ANCHOS)[]).map((a) => (
            <button key={a} type="button" className={`chip ${ancho === a ? 'chip--elegido' : ''}`} aria-pressed={ancho === a} onClick={() => setAncho(a)}>
              {a === 'celular' ? 'Celular' : 'Panel de Deska'} · {ANCHOS[a]} px
            </button>
          ))}
        </div>
      </header>
      <ol className="galeria-bloques__lista" style={{ width: ANCHOS[ancho] }}>
        {EJEMPLOS.map((e, i) => {
          const bloque = e.tipo === 'opciones' && elegidas[i] && e.bloque.tipo === 'opciones' ? { ...e.bloque, elegida: elegidas[i] } : e.bloque;
          return (
            <li key={i} className="galeria-bloques__item">
              <p className="galeria-bloques__nota">
                <code>{e.tipo}</code> · {e.nota}
              </p>
              <div className="galeria-bloques__marco bloques">
                <Bloque bloque={bloque} contexto={{ negocio: 'Dulce Lupita', alElegir: (opcion) => setElegidas((x) => ({ ...x, [i]: opcion })) }} />
              </div>
            </li>
          );
        })}
      </ol>
    </main>
  );
}
