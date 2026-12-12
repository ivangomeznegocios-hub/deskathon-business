/**
 * Arnés de pruebas y servidor local del Carril D (puerto 8785).
 *
 * Uso:
 *   npx tsx server/entregables/landing/demo.ts                # genera tmp/D/*.html para varios giros
 *   npx tsx server/entregables/landing/demo.ts --servir       # además levanta http://127.0.0.1:8785 para verlo en navegador
 *   npx tsx --env-file=.env.local server/entregables/landing/demo.ts   # con IA real si hay llave
 *   SOLO=bici-clinica,textiles-ordaz npx tsx …                # solo esos casos (Dulce Lupita solo si se pide: SOLO=dulce-lupita,…)
 *
 * Los tres negocios del encargo de la segunda vuelta:
 *   1. Dulce Lupita (pastelería con todo: reseñas, redes, productos, dirección).
 *   2. Bici Clínica: "Arreglo bicicletas en Puebla, se llama Bici Clínica" (nada en línea, sin WhatsApp).
 *   3. Textiles Ordaz: "Maquila de playeras para marcas, se llama Textiles Ordaz" (a empresas).
 */
import { serve } from '@hono/node-server';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { crearArnes } from '../../arnes';
import { leerRecurso } from '../../nucleo/recursos';
import { kitNeutro } from '../../nucleo/kit';
import { crearRutasPublicas, type NucleoPublico } from '../../rutas/publico';
import type { FilaNegocio, KitMarca, Lecturas, SitioGuardado } from '../../tipos';
import { CONSTRUCTORAS_LANDING, dibujarLanding, dibujarLigaUnica, type ContenidoLanding, type ContenidoLigaUnica } from '.';
import { codigoInsertarCotizador } from './cotizador';

interface CasoDemo {
  clave: string;
  titulo: string;
  negocio: Partial<FilaNegocio>;
  kit?: KitMarca;
  sinLecturas?: boolean;
  /** Lecturas propias del caso (sin activos confirmados). */
  lecturas?: Lecturas;
  instruccion?: string;
  /** Imágenes del paquete de arte para simular fotos reales del dueño (solo demostración). */
  fotosDeArte?: string[];
}

const CASOS_EXTRA: CasoDemo[] = [
  {
    clave: 'bici-clinica',
    titulo: 'Bici Clínica · nada en línea, sin WhatsApp, marca neutra',
    negocio: {
      slug: 'bici-clinica',
      nombre: 'Bici Clínica',
      frase: 'Arreglo bicicletas en Puebla, se llama Bici Clínica',
      giro: 'Taller de bicicletas',
      tipo: 'fisico',
      cliente: 'personas',
      ciudad: 'Puebla',
      whatsapp: null,
      perfil: {},
    },
    kit: kitNeutro('Bici Clínica'),
    sinLecturas: true,
  },
  {
    clave: 'textiles-ordaz',
    titulo: 'Textiles Ordaz · maquila para marcas (B2B), sin ciudad, marca neutra',
    negocio: {
      slug: 'textiles-ordaz',
      nombre: 'Textiles Ordaz',
      frase: 'Maquila de playeras para marcas, se llama Textiles Ordaz',
      giro: 'Maquila textil',
      tipo: 'fisico',
      cliente: 'empresas',
      ciudad: null,
      whatsapp: '33 2345 6789',
      perfil: {},
    },
    kit: kitNeutro('Textiles Ordaz'),
    sinLecturas: true,
  },
  {
    clave: 'lupita-fotos',
    titulo: 'Dulce Lupita con 4 fotos (las fotos son arte del paquete, solo para probar el diseño)',
    negocio: { slug: 'dulce-lupita-fotos' },
    fotosDeArte: ['arte/pasteleria/01.jpg', 'arte/pasteleria/02.jpg', 'arte/pasteleria/03.jpg', 'arte/pasteleria/04.jpg'],
  },
  {
    clave: 'nombre-largo',
    titulo: 'Nombre muy largo, manufactura, marca propia oscura y logo SVG',
    negocio: {
      slug: 'hermanos-dominguez',
      nombre: 'Taller de Reparaciones y Mantenimiento Industrial Hermanos Domínguez del Bajío',
      frase: 'Fabricamos y reparamos piezas metálicas para maquinaria industrial en torno y fresadora CNC',
      giro: 'Taller industrial',
      tipo: 'fisico',
      cliente: 'empresas',
      ciudad: 'Celaya',
      whatsapp: '461 123 4567',
      perfil: {
        queVende: 'Fabricación y reparación de piezas metálicas en torno y fresadora CNC para maquinaria industrial',
        correo: 'cotizaciones@hermanosdominguez.ejemplo',
        horario: 'Lunes a viernes de 8:00 a 18:00; Sábado de 8:00 a 13:00',
      },
    },
    kit: {
      nombre: 'Hermanos Domínguez',
      eslogan: null,
      colores: { primario: '#B91C1C', secundario: '#111111', acento: '#F59E0B', fondo: '#1A1A1A', texto: '#F5F5F5' },
      tipografias: { titulos: 'Bebas Neue', cuerpo: 'Inter' },
      logo: {
        colorId: null,
        blancoId: null,
        iconoId: null,
        svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 60"><rect width="60" height="60" rx="8" fill="#B91C1C"/><path d="M14 46V14h8v12h16V14h8v32h-8V34H22v12z" fill="#fff"/><rect x="72" y="14" width="150" height="12" rx="3" fill="#1A1A1A"/><rect x="72" y="34" width="110" height="10" rx="3" fill="#B91C1C"/></svg>',
      },
      voz: null,
      estiloVisual: 'industrial',
      origen: 'propuesta',
    },
    sinLecturas: true,
  },
  {
    clave: 'guitarras',
    titulo: 'Cuerdas del Sur · tienda en línea con precios confirmados',
    negocio: {
      slug: 'cuerdas-del-sur',
      nombre: 'Cuerdas del Sur',
      frase: 'Vendo guitarras acústicas y accesorios en línea para todo México',
      giro: 'Tienda de guitarras en línea',
      tipo: 'en_linea',
      cliente: 'personas',
      ciudad: 'Guadalajara',
      whatsapp: '33 1234 5678',
      perfil: {
        atiendeEnZona: false,
        queVende: 'Guitarras acústicas, cuerdas y fundas con envío a todo México',
        publico: 'Músicos y principiantes en todo México',
        productos: [
          { nombre: 'Guitarra Acústica Clásica Cedro', descripcion: 'Tapa de cedro, ideal para iniciar o tocar en vivo.', precio: '$2,450 MXN', fuente: 'Catálogo del dueño' },
          { nombre: 'Guitarra Electroacústica Concierto', descripcion: 'Con afinador integrado y funda acolchada.', precio: '$4,200 MXN', fuente: 'Catálogo del dueño' },
          { nombre: 'Juego de cuerdas fósforo bronce', descripcion: 'Calibre ligero para sonido brillante.', precio: '$220 MXN', fuente: 'Catálogo del dueño' },
        ],
      },
    },
    kit: {
      nombre: 'Cuerdas del Sur',
      eslogan: 'El sonido que te acompaña en cada canción',
      colores: { primario: '#9A3412', secundario: '#431407', acento: '#D97706', fondo: '#FFFBF5', texto: '#292524' },
      tipografias: { titulos: 'Fraunces', cuerpo: 'Plus Jakarta Sans' },
      logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
      voz: { tono: 'Apasionada, clara y práctica', palabrasSi: ['sonido', 'envío seguro'], palabrasNo: ['barato'] },
      estiloVisual: 'madera cálida',
      origen: 'propuesta',
    },
    sinLecturas: true,
  },
  {
    clave: 'consultoria',
    titulo: 'Norte Consultores · servicios a empresas con correo, horario y dirección',
    negocio: {
      slug: 'norte-consultores',
      nombre: 'Norte Consultores',
      frase: 'Consultoría de procesos y operación para empresas familiares en Monterrey',
      giro: 'Consultoría a empresas',
      tipo: 'mixto',
      cliente: 'empresas',
      ciudad: 'Monterrey',
      whatsapp: '81 8765 4321',
      perfil: {
        atiendeEnZona: true,
        queVende: 'Orden operativo, procesos claros y acompañamiento para pymes y empresas familiares',
        publico: 'Directores y dueños de empresas medianas en Nuevo León',
        direccion: 'Calzada del Valle 400, San Pedro Garza García, N.L.',
        horario: 'Lunes a viernes de 9:00 am a 6:00 pm',
        correo: 'hola@norteconsultores.ejemplo',
        productos: [
          { nombre: 'Diagnóstico operativo', descripcion: 'Mapeo de procesos clave y plan de orden en 4 semanas.', fuente: 'Dueño' },
          { nombre: 'Acompañamiento mensual', descripcion: 'Sesiones semanales con dirección y seguimiento de indicadores.', fuente: 'Dueño' },
        ],
      },
    },
    kit: {
      nombre: 'Norte Consultores',
      eslogan: 'Orden real para empresas que quieren crecer',
      colores: { primario: '#1E3A5F', secundario: '#0F172A', acento: '#0D9488', fondo: '#F8FAFC', texto: '#0F172A' },
      tipografias: { titulos: 'Montserrat', cuerpo: 'Inter' },
      logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
      voz: { tono: 'Directa, profesional y sin rodeos', palabrasSi: ['claridad', 'resultados'], palabrasNo: ['magia'] },
      estiloVisual: 'corporativo limpio',
      origen: 'propuesta',
    },
    sinLecturas: true,
  },
  {
    clave: 'impresion3d',
    titulo: 'Taller Capa3D · hecho a pedido',
    negocio: {
      slug: 'taller-capa3d',
      nombre: 'Taller Capa3D',
      frase: 'Hacemos piezas, prototipos y refacciones en impresión 3D a pedido',
      giro: 'Impresión 3D a pedido',
      tipo: 'mixto',
      cliente: 'ambos',
      ciudad: 'Querétaro',
      whatsapp: '442 555 0199',
      perfil: {
        atiendeEnZona: true,
        queVende: 'Prototipos, refacciones plásticas y regalos personalizados en impresión 3D',
        productos: [
          { nombre: 'Prototipo funcional en PLA / PETG', descripcion: 'Desde tu archivo o boceto con medidas.', fuente: 'Dueño' },
          { nombre: 'Piezas de alta precisión en resina', descripcion: 'Acabado liso para modelos detallados.', fuente: 'Dueño' },
        ],
      },
    },
    kit: {
      nombre: 'Taller Capa3D',
      eslogan: 'De tu idea a una pieza real en tus manos',
      colores: { primario: '#4F46E5', secundario: '#1E1B4B', acento: '#06B6D4', fondo: '#F8FAFF', texto: '#1E1B4B' },
      tipografias: { titulos: 'Poppins', cuerpo: 'Plus Jakarta Sans' },
      logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
      voz: { tono: 'Creativa y resolutiva', palabrasSi: ['a tu medida', 'precisión'], palabrasNo: [] },
      estiloVisual: 'técnico moderno',
      origen: 'propuesta',
    },
    sinLecturas: true,
  },
  {
    clave: 'caso-pobre',
    titulo: 'Servicios El Roble · sin ciudad, sin WhatsApp, marca neutra',
    negocio: {
      slug: 'servicios-el-roble',
      nombre: 'Servicios El Roble',
      frase: 'Hago mantenimiento y reparaciones para casas',
      giro: 'Mantenimiento para el hogar',
      tipo: 'fisico',
      cliente: 'personas',
      ciudad: null,
      whatsapp: null,
      perfil: { atiendeEnZona: true, queVende: 'Reparaciones generales para el hogar' },
    },
    kit: kitNeutro('Servicios El Roble'),
    sinLecturas: true,
  },
  {
    // Escuela: "Pide informes" en lugar de "Cotizar" (pendiente de D4).
    clave: 'escuela',
    titulo: 'Idiomas Sol · escuela de inglés en León (pide informes, no cotiza)',
    negocio: {
      slug: 'idiomas-sol',
      nombre: 'Idiomas Sol',
      frase: 'Escuela de inglés para niños y adultos en León',
      giro: 'Escuela de inglés',
      tipo: 'fisico',
      cliente: 'personas',
      ciudad: 'León',
      whatsapp: '4771234567',
      perfil: { queVende: 'Cursos de inglés para niños y adultos' },
    },
    kit: kitNeutro('Idiomas Sol'),
    sinLecturas: true,
  },
  {
    // D5: taquería con local y marca neutra (portada con foto de ambiente o ilustración).
    clave: 'taqueria',
    titulo: 'Taquería El Fogón · tacos al pastor en Guadalajara, marca neutra',
    negocio: {
      slug: 'taqueria-el-fogon',
      nombre: 'Taquería El Fogón',
      frase: 'Tacos al pastor y de suadero en Guadalajara, se llama Taquería El Fogón',
      giro: 'Taquería',
      tipo: 'fisico',
      cliente: 'personas',
      ciudad: 'Guadalajara',
      whatsapp: '33 3456 7890',
      perfil: {
        atiendeEnZona: true,
        queVende: 'Tacos al pastor, de suadero y de bistec, con salsas de la casa',
        horario: 'Martes a domingo de 6:00 pm a 12:00 am',
        productos: [
          { nombre: 'Tacos al pastor', descripcion: 'Con piña, cebolla y cilantro.', fuente: 'Dueño' },
          { nombre: 'Tacos de suadero', descripcion: 'Suavecitos, en tortilla de maíz.', fuente: 'Dueño' },
          { nombre: 'Orden para llevar', descripcion: 'Por docena, con sus salsas.', fuente: 'Dueño' },
        ],
      },
    },
    kit: kitNeutro('Taquería El Fogón'),
    sinLecturas: true,
  },
  {
    // D5: consultorio dental (salud), con dirección y horario.
    clave: 'dentista',
    titulo: 'Sonrisa Clara · consultorio dental en Mérida',
    negocio: {
      slug: 'sonrisa-clara',
      nombre: 'Sonrisa Clara',
      frase: 'Consultorio dental familiar en Mérida, se llama Sonrisa Clara',
      giro: 'Consultorio dental',
      tipo: 'fisico',
      cliente: 'personas',
      ciudad: 'Mérida',
      whatsapp: '999 123 4567',
      perfil: {
        atiendeEnZona: true,
        queVende: 'Limpiezas, resinas, blanqueamiento y ortodoncia para toda la familia',
        direccion: 'Calle 60 #350, Centro, Mérida, Yuc.',
        horario: 'Lunes a viernes de 9:00 a 19:00; Sábado de 9:00 a 14:00',
        productos: [
          { nombre: 'Limpieza dental', descripcion: 'Revisión y limpieza profunda.', fuente: 'Dueño' },
          { nombre: 'Blanqueamiento', descripcion: 'En consultorio, con valoración previa.', fuente: 'Dueño' },
          { nombre: 'Ortodoncia', descripcion: 'Brackets y seguimiento mensual.', fuente: 'Dueño' },
        ],
      },
    },
    kit: kitNeutro('Sonrisa Clara'),
    sinLecturas: true,
  },
  {
    clave: 'sin-nombre',
    titulo: 'Sin nombre todavía (H-26) · "Vendo tamales ricos", Toluca, sin WhatsApp',
    negocio: {
      slug: null,
      nombre: null,
      frase: 'Vendo tamales ricos',
      giro: null,
      tipo: null,
      cliente: null,
      ciudad: 'Toluca',
      whatsapp: null,
      perfil: {},
    },
    kit: kitNeutro(null),
    sinLecturas: true,
  },
  {
    // Caso GRAVE visto en producción (11 dic): una ficha de Google de OTRO negocio con nombre parecido
    // (en la CDMX) se coló como si fuera suya y su dirección quedó en el perfil.
    clave: 'ficha-ajena',
    titulo: 'Dulce Lupita en Puebla con una ficha de Google ajena (CDMX) colada en su perfil',
    negocio: {
      slug: 'dulce-lupita-puebla',
      nombre: 'Dulce Lupita',
      frase: 'Vendo pasteles para bodas en Puebla, se llama Dulce Lupita',
      giro: 'Pastelería',
      tipo: 'fisico',
      cliente: 'personas',
      ciudad: 'Puebla',
      whatsapp: '2221234567',
      perfil: {
        queVende: 'Pasteles para bodas',
        direccion: 'C. 77 #34, Col. Puebla, Venustiano Carranza, 15020, CDMX',
        telefono: '+52 55 1234 5678',
      },
    },
    kit: kitNeutro('Dulce Lupita'),
    lecturas: {
      google: {
        url: 'https://www.google.com/maps/search/?api=1&query=dulce%20lupita&query_place_id=ChIJajena',
        placeId: 'ChIJajena',
        nombre: 'dulce lupita',
        categoria: 'Tienda de alimentación',
        direccion: 'C. 77 #34, Col. Puebla, Venustiano Carranza, 15020, CDMX',
        telefono: '55 1234 5678',
        horario: null,
        descripcion: null,
        sitioWeb: null,
        calificacion: null,
        totalResenas: 0,
        fotos: null,
        resenas: [],
        comoSeLeyo: 'lector',
        leidoEn: '2026-12-11T19:00:00.000Z',
        busqueda: 'Dulce Lupita Puebla',
      } as Lecturas['google'],
    },
  },
];

function segundosDesde(inicio: number): string {
  return `${((Date.now() - inicio) / 1000).toFixed(1)} s`;
}

async function correrDemo() {
  console.log('\n🐜 Carril D · Probando constructoras de landing, liga única y dominios\n');
  const solo = (process.env.SOLO ?? '').split(',').map((s) => s.trim()).filter(Boolean);

  const borradores = new Map<string, SitioGuardado>();
  const publicados = new Map<string, SitioGuardado>();
  const archivosDemo = new Map<string, { nombre: string; mime: string; bytes: Uint8Array }>();
  const indice: { href: string; texto: string }[] = [];

  const registrarArchivos = async (arnes: ReturnType<typeof crearArnes>, ids: string[]) => {
    for (const id of ids) {
      const a = await arnes.archivos.leer(id);
      if (a) archivosDemo.set(id, a);
    }
  };
  /** Registra todo archivo "/f/<id>/…" que aparezca en el contenido o la vista (fotos de ambiente, ilustración, muestras). */
  const registrarRutas = async (arnes: ReturnType<typeof crearArnes>, ...cosas: unknown[]) => {
    const ids = new Set<string>();
    JSON.stringify(cosas, (_k, v) => {
      if (typeof v === 'string') for (const m of v.matchAll(/\/f\/([^/"?]+)\//g)) ids.add(decodeURIComponent(m[1]));
      return v;
    });
    await registrarArchivos(arnes, [...ids]);
  };

  // 1. Caso principal: Dulce Lupita (pastelería con local, reseñas y redes del ejemplo)
  const arnes = crearArnes({ carpeta: 'D' });
  let t0 = Date.now();
  // Con SOLO=… el ejemplo principal (Dulce Lupita, su liga y sus dominios) solo corre si se pide: así una prueba con
  // IA real de otros casos no gasta en él.
  const conPrincipal = solo.length === 0 || solo.includes('dulce-lupita') || solo.includes('rehacer') || solo.includes('dominios');
  if (conPrincipal) {
    const ctxLanding = arnes.contextoConstruccion('landing', { entregableId: 'ent-landing' });
    const resLanding = await CONSTRUCTORAS_LANDING.landing!(ctxLanding);
    const contenidoPrincipal = resLanding.contenido as ContenidoLanding;
    await registrarArchivos(arnes, [...resLanding.archivos.map((a) => a.id), ...(resLanding.miniatura ? [resLanding.miniatura.id] : [])]);
    await registrarRutas(arnes, resLanding.contenido, resLanding.vista);

    const htmlBorrador = dibujarLanding(contenidoPrincipal, ctxLanding.kit, ctxLanding.negocio, { borrador: true });
    const htmlPublicada = dibujarLanding(contenidoPrincipal, ctxLanding.kit, ctxLanding.negocio, { borrador: false });
    writeFileSync(path.join(arnes.carpeta, 'landing.html'), htmlPublicada, 'utf8');
    writeFileSync(path.join(arnes.carpeta, 'landing-borrador.html'), htmlBorrador, 'utf8');
    writeFileSync(path.join(arnes.carpeta, 'landing-contenido.json'), JSON.stringify(contenidoPrincipal, null, 2), 'utf8');
    await arnes.guardarVista('landing-ficha', resLanding);

    const pesoKb = (Buffer.byteLength(htmlPublicada, 'utf8') / 1024).toFixed(1);
    console.log(`✔ Dulce Lupita landing lista en ${segundosDesde(t0)} (${pesoKb} KB, ${resLanding.archivos.length} archivos, ${resLanding.preguntas?.length ?? 0} preguntas, sinIA=${Boolean(contenidoPrincipal.armadoSinIA)})`);
    console.log(`   título: «${contenidoPrincipal.heroe.titular}» · botón: «${contenidoPrincipal.heroe.ctaPrincipal}»`);

    const sitioPrincipal: SitioGuardado = { negocio: ctxLanding.negocio, tipo: 'landing', version: 1, contenido: contenidoPrincipal, kit: ctxLanding.kit, publicado: false };
    borradores.set('ent-landing', sitioPrincipal);
    publicados.set('landing:dulce-lupita', { ...sitioPrincipal, publicado: true });
    indice.push({ href: '/s/borrador/ent-landing', texto: 'Borrador: Dulce Lupita (con cinta de vista previa)' });
    indice.push({ href: '/s/dulce-lupita', texto: 'Publicada: Dulce Lupita' });

    if (solo.length === 0 || solo.includes('rehacer')) {
      // 1b. "Hazlo de nuevo" con instrucción del dueño
      const ctxRehacer = arnes.contextoConstruccion('landing', {
        entregableId: 'ent-landing-v2',
        version: 2,
        anterior: { numero: 1, contenido: contenidoPrincipal, comentarioDueno: 'Hazlo más formal y quita la sección de preguntas' },
        instruccion: 'Hazlo más formal y quita la sección de preguntas',
      });
      t0 = Date.now();
      const resRehacer = await CONSTRUCTORAS_LANDING.landing!(ctxRehacer);
      const htmlRehacer = dibujarLanding(resRehacer.contenido as ContenidoLanding, ctxRehacer.kit, ctxRehacer.negocio, { borrador: true });
      writeFileSync(path.join(arnes.carpeta, 'landing-rehecha.html'), htmlRehacer, 'utf8');
      borradores.set('ent-landing-v2', { negocio: ctxRehacer.negocio, tipo: 'landing', version: 2, contenido: resRehacer.contenido, kit: ctxRehacer.kit, publicado: false });
      indice.push({ href: '/s/borrador/ent-landing-v2', texto: 'Borrador v2: Dulce Lupita («más formal y sin preguntas»)' });
      console.log(`✔ Dulce Lupita v2 («Hazlo de nuevo») en ${segundosDesde(t0)} (mostrar FAQ = ${(resRehacer.contenido as ContenidoLanding).preguntasFrecuentes.mostrar})`);
    }

    // 2. P1: Liga única de Dulce Lupita
    const ctxLiga = arnes.contextoConstruccion('liga_unica', {
      entregableId: 'ent-liga_unica',
      otros: [{ tipo: 'landing', estado: 'publicado', contenido: contenidoPrincipal, publicadoUrl: '/s/dulce-lupita', archivos: resLanding.archivos }],
    });
    t0 = Date.now();
    const resLiga = await CONSTRUCTORAS_LANDING.liga_unica!(ctxLiga);
    const htmlLiga = dibujarLigaUnica(resLiga.contenido as ContenidoLigaUnica, ctxLiga.kit, ctxLiga.negocio, { borrador: false });
    writeFileSync(path.join(arnes.carpeta, 'liga-unica.html'), htmlLiga, 'utf8');
    await arnes.guardarVista('liga-unica-ficha', resLiga);
    const sitioLiga: SitioGuardado = { negocio: ctxLiga.negocio, tipo: 'liga_unica', version: 1, contenido: resLiga.contenido, kit: ctxLiga.kit, publicado: false };
    borradores.set('ent-liga_unica', sitioLiga);
    publicados.set('liga_unica:dulce-lupita', { ...sitioLiga, publicado: true });
    indice.push({ href: '/l/borrador/ent-liga_unica', texto: 'Borrador: Liga única Dulce Lupita' });
    indice.push({ href: '/l/dulce-lupita', texto: 'Publicada: Liga única Dulce Lupita' });
    console.log(`✔ Liga única lista en ${segundosDesde(t0)} (${(Buffer.byteLength(htmlLiga, 'utf8') / 1024).toFixed(1)} KB)`);

    if (solo.length === 0 || solo.includes('dominios')) {
      // 3. P1: Dominios (consulta real si hay red con revisarDominio del carril C)
      const ctxDominios = arnes.contextoConstruccion('dominios');
      t0 = Date.now();
      const resDominios = await CONSTRUCTORAS_LANDING.dominios!(ctxDominios);
      await arnes.guardarVista('dominios-ficha', resDominios);
      console.log(`✔ Dominios listo en ${segundosDesde(t0)} (${resDominios.archivos.length} archivo)`);
    }

  }

  // 4. Otros giros, casos límite y caso pobre
  for (const caso of CASOS_EXTRA) {
    if (solo.length > 0 && !solo.includes(caso.clave)) continue;
    const arnesCaso = crearArnes({
      carpeta: 'D',
      negocio: caso.negocio,
      kit: caso.kit,
      lecturas: caso.lecturas ?? (caso.sinLecturas ? {} : undefined),
    });
    const ctxCaso = arnesCaso.contextoConstruccion('landing', {
      entregableId: `ent-${caso.clave}`,
      activos: caso.sinLecturas || caso.lecturas ? [] : arnesCaso.activos,
      instruccion: caso.instruccion ?? null,
    });
    if (caso.fotosDeArte) {
      const ids: string[] = [];
      for (const [i, ruta] of caso.fotosDeArte.entries()) {
        const a = await arnesCaso.archivos.guardar({ nombre: `foto-${i + 1}.jpg`, mime: 'image/jpeg', bytes: new Uint8Array(leerRecurso(ruta)), origen: 'dueno' });
        ids.push(a.id);
      }
      ctxCaso.negocio.perfil = { ...ctxCaso.negocio.perfil, fotos: ids };
      await registrarArchivos(arnesCaso, ids);
    }
    t0 = Date.now();
    const resCaso = await CONSTRUCTORAS_LANDING.landing!(ctxCaso);
    const contenidoCaso = resCaso.contenido as ContenidoLanding;
    await registrarArchivos(arnesCaso, resCaso.archivos.map((a) => a.id));
    await registrarRutas(arnesCaso, resCaso.contenido, resCaso.vista, resCaso.miniatura);
    const opcionesEstilo = resCaso.vista.find((b) => b.tipo === 'opciones');
    console.log(
      `   imágenes: estilo=${contenidoCaso.estiloImagenes} · ambiente=${(contenidoCaso.ambiente ?? []).length} · fotos del negocio=${contenidoCaso.fotos.length}${
        opcionesEstilo && opcionesEstilo.tipo === 'opciones' ? ` · opciones=${opcionesEstilo.opciones.map((o) => `${o.id}${o.imagenUrl ? '+img' : ''}`).join('/')}` : ''
      }`,
    );
    for (const a of contenidoCaso.ambiente ?? []) console.log(`     · ${a.ancho}×${a.alto} «${a.credito.titulo}» de ${a.credito.autor} (${a.credito.licencia}) — ${a.alt}`);
    // Con ESTILOS=1, cada caso también se rehace en los otros dos estilos (como si el dueño tocara la opción).
    if (process.env.ESTILOS === '1') {
      for (const estilo of ['fotos', 'ilustraciones', 'colores'] as const) {
        if (estilo === contenidoCaso.estiloImagenes) continue;
        const ctxEstilo = arnesCaso.contextoConstruccion('landing', {
          entregableId: `ent-${caso.clave}-${estilo}`,
          version: 2,
          activos: ctxCaso.activos,
          anterior: { numero: 1, contenido: contenidoCaso, comentarioDueno: null },
          opcionElegida: estilo,
        });
        ctxEstilo.negocio.perfil = ctxCaso.negocio.perfil;
        const t1 = Date.now();
        const resEstilo = await CONSTRUCTORAS_LANDING.landing!(ctxEstilo);
        await registrarRutas(arnesCaso, resEstilo.contenido, resEstilo.vista, resEstilo.miniatura);
        borradores.set(`ent-${caso.clave}-${estilo}`, { negocio: ctxEstilo.negocio, tipo: 'landing', version: 2, contenido: resEstilo.contenido, kit: ctxEstilo.kit, publicado: false });
        indice.push({ href: `/s/borrador/ent-${caso.clave}-${estilo}`, texto: `Estilo «${estilo}»: ${caso.titulo}` });
        console.log(`   ↳ estilo ${estilo} en ${segundosDesde(t1)} → ${(resEstilo.contenido as ContenidoLanding).estiloImagenes}`);
      }
    }
    const htmlCaso = dibujarLanding(contenidoCaso, ctxCaso.kit, ctxCaso.negocio, { borrador: false });
    writeFileSync(path.join(arnes.carpeta, `landing-${caso.clave}.html`), htmlCaso, 'utf8');
    writeFileSync(path.join(arnes.carpeta, `landing-${caso.clave}.json`), JSON.stringify(contenidoCaso, null, 2), 'utf8');

    const slug = ctxCaso.negocio.slug ?? caso.clave;
    const sitio: SitioGuardado = { negocio: ctxCaso.negocio, tipo: 'landing', version: 1, contenido: contenidoCaso, kit: ctxCaso.kit, publicado: false };
    borradores.set(`ent-${caso.clave}`, sitio);
    publicados.set(`landing:${slug}`, { ...sitio, publicado: true });
    indice.push({ href: `/s/borrador/ent-${caso.clave}`, texto: `Borrador: ${caso.titulo}` });
    indice.push({ href: `/s/${slug}`, texto: `Publicada: ${caso.titulo}` });
    if (contenidoCaso.cotizador.activo) {
      indice.push({ href: `/s/borrador/ent-${caso.clave}/cotizador`, texto: `Cotizador solo (vista previa): ${caso.titulo}` });
      indice.push({ href: `/insertado/${slug}`, texto: `Cotizador insertado en otra página: ${caso.titulo}` });
    }
    console.log(
      `✔ ${caso.clave} (${contenidoCaso.variante} / ${contenidoCaso.cotizador.tipo}) en ${segundosDesde(t0)}: ${(Buffer.byteLength(htmlCaso, 'utf8') / 1024).toFixed(1)} KB · WA=${Boolean(contenidoCaso.contacto.whatsapp)} · estimado=${contenidoCaso.cotizador.mostrarEstimado} · sinIA=${Boolean(contenidoCaso.armadoSinIA)}`,
    );
    console.log(`   título: «${contenidoCaso.heroe.titular}» · botón: «${contenidoCaso.heroe.ctaPrincipal}»`);

    if (['bici-clinica', 'textiles-ordaz', 'sin-nombre', 'ficha-ajena'].includes(caso.clave)) {
      // Liga única de los casos del encargo
      const ctxLigaCaso = arnesCaso.contextoConstruccion('liga_unica', {
        entregableId: `ent-liga-${caso.clave}`,
        activos: caso.sinLecturas || caso.lecturas ? [] : arnesCaso.activos,
        otros: [{ tipo: 'landing', estado: 'publicado', contenido: contenidoCaso, publicadoUrl: `/s/${slug}`, archivos: resCaso.archivos }],
      });
      const resLigaCaso = await CONSTRUCTORAS_LANDING.liga_unica!(ctxLigaCaso);
      const sitioLigaCaso: SitioGuardado = { negocio: ctxLigaCaso.negocio, tipo: 'liga_unica', version: 1, contenido: resLigaCaso.contenido, kit: ctxLigaCaso.kit, publicado: true };
      publicados.set(`liga_unica:${slug}`, sitioLigaCaso);
      indice.push({ href: `/l/${slug}`, texto: `Liga única: ${caso.titulo}` });
    }
  }

  console.log(`\nArchivos generados en: ${arnes.carpeta}`);

  // 5. Servidor local en puerto 8785 si se pide `--servir`
  if (process.argv.includes('--servir') || process.env.SERVIR === '1') {
    const puerto = Number(process.env.PUERTO_API ?? 8785);
    const nucleoDemo: NucleoPublico = {
      async leerBorrador(id) {
        return borradores.get(id) ?? null;
      },
      async leerPublicado(slug, tipo) {
        return publicados.get(`${tipo}:${slug}`) ?? null;
      },
    };

    const app = new Hono();
    app.get('/', (c) =>
      c.html(`<!doctype html><html lang="es-MX"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Demo Carril D</title>
<body style="font-family:system-ui;max-width:760px;margin:32px auto;padding:0 18px;line-height:1.7;background:#FAF6F0;color:#231F20">
<h1>Carril D · Vistas en vivo (puerto ${puerto})</h1>
<ul>
${indice.map((i) => `  <li><a href="${i.href}">${i.texto.replace(/[<>&]/g, '')}</a></li>`).join('\n')}
  <li><a href="/s/no-existe">Página 404 amable</a></li>
</ul></body></html>`),
    );
    // Una página cualquiera "del dueño" con el código para pegar del cotizador (prueba de "Ponlo en tu propia página").
    app.get('/insertado/:slug', (c) => {
      const slug = c.req.param('slug').replace(/[^a-z0-9-]/g, '');
      const codigo = codigoInsertarCotizador(`http://127.0.0.1:${puerto}/s/${slug}/cotizador`, slug);
      return c.html(`<!doctype html><html lang="es-MX"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mi página</title>
<body style="font-family:Georgia,serif;margin:0;background:#eef2f7;color:#1f2937"><header style="padding:18px 20px;background:#1f2937;color:#fff">Mi página de siempre</header>
<main style="max-width:1040px;margin:0 auto;padding:18px 12px"><p>Aquí va lo que el dueño ya tenía, y debajo, el cotizador pegado:</p>${codigo}</main></body></html>`);
    });
    // Archivos guardados por el arnés (QR, fotos, imagen para compartir) para verlos en la demostración.
    app.get('/f/:id/:nombre', (c) => {
      const a = archivosDemo.get(c.req.param('id'));
      if (!a) return c.text('No encontrado', 404);
      return new Response(new Uint8Array(a.bytes), { headers: { 'Content-Type': a.mime } });
    });
    app.route('/', crearRutasPublicas(() => nucleoDemo));

    serve({ fetch: app.fetch, port: puerto, hostname: '127.0.0.1' }, () => {
      console.log(`\n🌐 Servidor demo Carril D escuchando en http://127.0.0.1:${puerto}`);
    });
  }
}

correrDemo().catch((err) => {
  console.error(err);
  process.exit(1);
});
