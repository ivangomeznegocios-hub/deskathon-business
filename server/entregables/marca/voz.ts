/**
 * Voz por giro (carril E, segunda vuelta): eslóganes y frases de oficio que suenan a una persona de México,
 * sin clichés ("calidad y excelencia") y sin datos que el dueño no dio (ni precios, ni años, ni horarios).
 * Se usan cuando no hay IA o cuando la IA falla, y como pista de tono para la IA.
 */
import type { Giro } from '../../render/giros';

export interface VozGiro {
  /** De 2 a 3 eslóganes cortos (máx. ~40 caracteres). El primero es el favorito. */
  esloganes: string[];
  /** Una frase de oficio en primera persona del plural, sin datos inventados. */
  oficio: string;
  /** Qué le pedimos al cliente que haga (sin canal: el canal se agrega aparte). */
  invitacion: string;
  tono: string;
  comoHabla: string;
  si: string[];
  no: string[];
}

const BASE_NO = ['barato', 'calidad y excelencia', 'los mejores'];

const VOCES: Record<string, VozGiro> = {
  bicicletas: {
    esloganes: ['Tu bici, en buenas manos', 'Para que sigas rodando', 'Arreglamos tu bici sin rodeos'],
    oficio: 'Revisamos tu bici con calma y te decimos qué necesita antes de cambiar cualquier pieza.',
    invitacion: 'Cuéntanos qué le pasa a tu bici',
    tono: 'Directa, cercana y de confianza, como el taller del barrio',
    comoHabla: 'Habla de tú y al grano, como cuando alguien llega con su bici al taller: qué le pasa, qué se puede hacer y qué sigue. Explica sin palabras técnicas de más.',
    si: ['tu bici', 'te explicamos', 'revisión', 'rodar tranquilo'],
    no: ['barato', 'garantía de por vida', 'los mejores de la ciudad'],
  },
  textil: {
    esloganes: ['Tu marca, bien hecha desde la primera pieza', 'Playeras con tu marca, hechas con oficio', 'Maquila seria para marcas que crecen'],
    oficio: 'Trabajamos con marcas que necesitan prendas bien hechas y entregas en orden.',
    invitacion: 'Cuéntanos de tu proyecto y te cotizamos',
    tono: 'Profesional, clara y confiable, de proveedor serio',
    comoHabla: 'Habla de tú pero con formalidad de proveedor: claro en tiempos, cantidades y procesos, sin promesas que no se puedan cumplir. Frases cortas y concretas.',
    si: ['tu marca', 'por volumen', 'muestra', 'te cotizamos'],
    no: ['barato', 'chafa', 'lo que sea', 'soluciones integrales'],
  },
  panaderia: {
    esloganes: ['Pan recién hecho, como en casa', 'El pan de tu barrio', 'Pan de todos los días, hecho con gusto'],
    oficio: 'Hacemos pan para acompañar tus desayunos, tus cafés y tus antojos de la tarde.',
    invitacion: 'Pregunta qué salió hoy del horno',
    tono: 'Cálida, sencilla y de barrio',
    comoHabla: 'Habla de tú, cálido y sencillo, como quien te despacha el pan de diario. Antoja con palabras de sabor y olor, sin exagerar.',
    si: ['recién hecho', 'calientito', 'de diario', 'para compartir'],
    no: ['barato', 'industrial', 'los mejores'],
  },
  pasteleria: {
    esloganes: ['Pasteles que cuentan tu historia', 'Hecho a mano para tu gran día', 'Dulce de principio a fin'],
    oficio: 'Hacemos cada pastel a la medida de tu celebración, cuidando el sabor y cada detalle de la decoración.',
    invitacion: 'Cuéntanos de tu evento y te cotizamos',
    tono: 'Cercana, dulce y confiable',
    comoHabla: 'Habla de tú, con calidez y emoción por el evento del cliente. Describe sabores y detalles con antojo, sin empalagar ni exagerar.',
    si: ['a tu medida', 'hecho a mano', 'tu celebración', 'con cariño'],
    no: ['barato', 'oferta', 'industrial'],
  },
  cafeteria: {
    esloganes: ['Un buen café para cada momento', 'Tu pausa favorita del día', 'Café de verdad, sin prisas'],
    oficio: 'Preparamos cada taza con calma para que tu pausa del día valga la pena.',
    invitacion: 'Ven por tu café',
    tono: 'Relajada, cálida y amable',
    comoHabla: 'Habla de tú, tranquilo y amable, como el barista que ya te conoce. Invita a quedarse, sin prisas.',
    si: ['tu café', 'pausa', 'recién preparado', 'te esperamos'],
    no: ['barato', 'express garantizado', 'los mejores'],
  },
  taqueria: {
    esloganes: ['Tacos con sabor de barrio', 'Para el antojo, unos tacos', 'Tacos como deben ser'],
    oficio: 'Preparamos tacos con sazón de casa para tu comida, tu cena o tu antojo de media noche.',
    invitacion: 'Ven con hambre',
    tono: 'Alegre, directa y de antojo',
    comoHabla: 'Habla de tú, alegre y directo, con palabras que abren el apetito. Frases cortas, como en la barra de la taquería.',
    si: ['antojo', 'sazón', 'recién hechos', 'para llevar'],
    no: ['barato', 'gourmet', 'los mejores del mundo'],
  },
  restaurante: {
    esloganes: ['Comida hecha con calma', 'Ven con hambre, sal contento', 'La mesa está puesta'],
    oficio: 'Cocinamos platillos para compartir en buena compañía, con sazón de casa.',
    invitacion: 'Reserva tu mesa o pregunta por el menú',
    tono: 'Cálida, hospitalaria y con antojo',
    comoHabla: 'Habla de tú, hospitalario y cálido, como quien te recibe en su casa. Describe platillos con antojo y sin exagerar.',
    si: ['sazón', 'para compartir', 'te esperamos', 'hecho al momento'],
    no: ['barato', 'el mejor de la ciudad', 'gourmet de lujo'],
  },
  barberia: {
    esloganes: ['Tu corte, a tu estilo', 'Sal como nuevo', 'Corte, barba y buena plática'],
    oficio: 'Cuidamos tu corte y tu barba con calma, para que salgas como te gusta verte.',
    invitacion: 'Aparta tu lugar',
    tono: 'Segura, relajada y de confianza',
    comoHabla: 'Habla de tú, relajado y seguro, como el barbero de confianza. Directo y con estilo, sin presumir.',
    si: ['tu estilo', 'corte', 'barba', 'aparta tu lugar'],
    no: ['barato', 'los mejores', 'garantizado'],
  },
  estetica: {
    esloganes: ['Tu momento para consentirte', 'Te ves bien, te sientes mejor', 'Belleza con calma'],
    oficio: 'Te atendemos con calma para que salgas sintiéndote como tú quieres.',
    invitacion: 'Aparta tu cita',
    tono: 'Amable, cuidadosa y cercana',
    comoHabla: 'Habla de tú, con amabilidad y cuidado, como quien te atiende sin prisas. Invita a consentirse sin promesas exageradas.',
    si: ['consentirte', 'tu cita', 'con calma', 'a tu gusto'],
    no: ['barato', 'resultados garantizados', 'milagroso'],
  },
  joyeria: {
    esloganes: ['Piezas para recordar', 'Detalles que brillan contigo', 'Para los momentos que importan'],
    oficio: 'Te ayudamos a elegir piezas para regalar, celebrar o consentirte.',
    invitacion: 'Pregunta por la pieza que buscas',
    tono: 'Elegante, cálida y cercana',
    comoHabla: 'Habla de tú, con elegancia sencilla. Cuenta qué hace especial cada pieza sin presumir.',
    si: ['para regalar', 'pieza', 'detalle', 'para siempre'],
    no: ['barato', 'imitación', 'oferta'],
  },
  ropa: {
    esloganes: ['Ropa con tu estilo', 'Viste como eres', 'Tu estilo, todos los días'],
    oficio: 'Elegimos prendas para que armes tu estilo sin complicarte.',
    invitacion: 'Pregunta por tallas y modelos',
    tono: 'Fresca, segura y cercana',
    comoHabla: 'Habla de tú, fresco y seguro, como una amiga que te ayuda a escoger. Describe cómo se ve y cómo se siente la prenda.',
    si: ['tu estilo', 'combina', 'tallas', 'nuevo'],
    no: ['barato', 'remate', 'de paca'],
  },
  floreria: {
    esloganes: ['Flores para cada momento', 'Dilo con flores', 'Detalles que florecen'],
    oficio: 'Armamos arreglos para celebrar, agradecer o acompañar, pensando en quien los recibe.',
    invitacion: 'Cuéntanos para quién es y te ayudamos',
    tono: 'Cálida, delicada y atenta',
    comoHabla: 'Habla de tú, con calidez y delicadeza. Ayuda a elegir según la ocasión, sin cursilerías.',
    si: ['arreglo', 'para regalar', 'ocasión', 'frescas'],
    no: ['barato', 'oferta', 'artificial'],
  },
  dental: {
    esloganes: ['Sonríe con confianza', 'Cuidamos tu sonrisa', 'Tu sonrisa, sin miedo'],
    oficio: 'Te explicamos cada paso de tu tratamiento con calma y claridad.',
    invitacion: 'Agenda tu cita',
    tono: 'Tranquila, clara y profesional',
    comoHabla: 'Habla de tú, con calma y claridad, para quitar el miedo al dentista. Explica sin términos médicos innecesarios.',
    si: ['tu sonrisa', 'sin dolor de cabeza', 'te explicamos', 'tu cita'],
    no: ['barato', 'garantizado', 'milagroso'],
  },
  mascotas: {
    esloganes: ['Cuidamos a quien te cuida', 'Para tu mejor amigo', 'Con cariño para tu mascota'],
    oficio: 'Tratamos a tu mascota con paciencia y cariño, como parte de la familia.',
    invitacion: 'Cuéntanos de tu mascota',
    tono: 'Cariñosa, alegre y de confianza',
    comoHabla: 'Habla de tú, con cariño y alegría. Habla de las mascotas como parte de la familia.',
    si: ['tu peludo', 'con cariño', 'cuidado', 'familia'],
    no: ['barato', 'animal', 'garantizado'],
  },
  gimnasio: {
    esloganes: ['Entrena a tu ritmo', 'Tu mejor versión empieza aquí', 'Muévete con nosotros'],
    oficio: 'Te acompañamos a entrenar a tu ritmo, sin importar desde dónde empieces.',
    invitacion: 'Ven a conocernos',
    tono: 'Motivadora, directa y sin presión',
    comoHabla: 'Habla de tú, con energía y sin regañar. Motiva con metas reales, no con promesas de cuerpo perfecto.',
    si: ['a tu ritmo', 'entrena', 'constancia', 'vamos'],
    no: ['barato', 'resultados garantizados', 'cuerpo perfecto'],
  },
  salud: {
    esloganes: ['Tu salud, en buenas manos', 'Atención cercana y clara', 'Te escuchamos y te explicamos'],
    oficio: 'Te atendemos con tiempo para escucharte y explicarte cada paso.',
    invitacion: 'Agenda tu cita',
    tono: 'Serena, clara y profesional',
    comoHabla: 'Habla de tú, con serenidad y claridad. Explica sin tecnicismos y sin prometer curas.',
    si: ['tu salud', 'te explicamos', 'con calma', 'tu cita'],
    no: ['barato', 'cura garantizada', 'milagroso'],
  },
  mecanica: {
    esloganes: ['Tu auto en buenas manos', 'Te decimos qué tiene, sin rodeos', 'Para que sigas en camino'],
    oficio: 'Revisamos tu auto y te explicamos qué necesita antes de hacer cualquier trabajo.',
    invitacion: 'Cuéntanos qué le pasa a tu auto',
    tono: 'Honesta, directa y de confianza',
    comoHabla: 'Habla de tú, honesto y al grano, como el mecánico de confianza. Explica el problema sin palabras técnicas de más.',
    si: ['tu auto', 'te explicamos', 'revisión', 'sin rodeos'],
    no: ['barato', 'garantía de por vida', 'los mejores'],
  },
  taller: {
    esloganes: ['Trabajo bien hecho, a la primera', 'Oficio y cumplimiento', 'Lo hacemos bien y a tiempo'],
    oficio: 'Hacemos cada trabajo con oficio y te decimos con claridad tiempos y alcances.',
    invitacion: 'Cuéntanos qué necesitas y te cotizamos',
    tono: 'Seria, clara y cumplida',
    comoHabla: 'Habla de tú, con seriedad de oficio: claro en tiempos y alcances, sin promesas que no se puedan cumplir.',
    si: ['oficio', 'a tiempo', 'te cotizamos', 'bien hecho'],
    no: ['barato', 'lo que sea', 'soluciones integrales'],
  },
  musica: {
    esloganes: ['Que suene bien', 'Música para tus momentos', 'Ponle ritmo a tu día'],
    oficio: 'Te ayudamos a que tu música suene como la imaginas.',
    invitacion: 'Cuéntanos qué buscas',
    tono: 'Apasionada, relajada y cercana',
    comoHabla: 'Habla de tú, con pasión por la música y sin presumir. Directo y con ritmo.',
    si: ['que suene bien', 'tu música', 'en vivo', 'ensayo'],
    no: ['barato', 'profesional de clase mundial', 'los mejores'],
  },
  tecnologia: {
    esloganes: ['Tecnología sin complicaciones', 'Te lo resolvemos claro', 'Tu equipo, funcionando'],
    oficio: 'Resolvemos lo que necesita tu equipo y te lo explicamos en palabras sencillas.',
    invitacion: 'Cuéntanos qué necesitas',
    tono: 'Clara, paciente y resolutiva',
    comoHabla: 'Habla de tú, con paciencia y en palabras sencillas. Nada de siglas ni términos raros sin explicar.',
    si: ['te explicamos', 'sencillo', 'funcionando', 'te ayudamos'],
    no: ['barato', 'disruptivo', 'soluciones integrales'],
  },
  inmobiliaria: {
    esloganes: ['Encuentra tu lugar', 'Tu próxima casa empieza aquí', 'Te acompañamos a encontrar tu casa'],
    oficio: 'Te acompañamos a encontrar, vender o rentar con información clara en cada paso.',
    invitacion: 'Cuéntanos qué buscas',
    tono: 'Confiable, clara y cercana',
    comoHabla: 'Habla de tú, con claridad y confianza. Explica cada paso del trámite sin rodeos.',
    si: ['tu casa', 'te acompañamos', 'con claridad', 'visita'],
    no: ['barato', 'oportunidad única', 'garantizado'],
  },
  consultoria: {
    esloganes: ['Claridad para decidir', 'Te ayudamos a ordenar tu negocio', 'Decisiones con números claros'],
    oficio: 'Te ayudamos a ver con claridad tu situación para que decidas con calma.',
    invitacion: 'Agenda una plática',
    tono: 'Seria, clara y cercana',
    comoHabla: 'Habla de tú, con seriedad pero sin rigidez. Explica en palabras sencillas y con ejemplos.',
    si: ['claridad', 'te acompañamos', 'paso a paso', 'plática'],
    no: ['barato', 'soluciones integrales', 'sinergia'],
  },
  educacion: {
    esloganes: ['Aprende a tu ritmo', 'Aprender con gusto', 'Clases que sí se entienden'],
    oficio: 'Enseñamos con paciencia y a tu ritmo, para que lo aprendido se quede.',
    invitacion: 'Pregunta por los grupos',
    tono: 'Paciente, motivadora y clara',
    comoHabla: 'Habla de tú, con paciencia y entusiasmo. Explica con ejemplos de la vida diaria.',
    si: ['a tu ritmo', 'aprende', 'paso a paso', 'grupo'],
    no: ['barato', 'garantizado', 'aprende en un día'],
  },
  fotografia: {
    esloganes: ['Momentos que se quedan', 'Tu historia en fotos', 'Fotos con alma'],
    oficio: 'Capturamos tus momentos con calma para que se sientan tan reales como los viviste.',
    invitacion: 'Cuéntanos de tu sesión',
    tono: 'Sensible, cálida y creativa',
    comoHabla: 'Habla de tú, con sensibilidad y calidez. Cuenta la emoción del momento más que la técnica.',
    si: ['momentos', 'tu historia', 'sesión', 'recuerdo'],
    no: ['barato', 'profesional de clase mundial', 'oferta'],
  },
  tienda: {
    esloganes: ['Lo que buscas, cerca de ti', 'Tu tienda de confianza', 'Todo a la mano'],
    oficio: 'Tenemos lo que necesitas a la mano y te atendemos con gusto.',
    invitacion: 'Pregunta por lo que buscas',
    tono: 'Amable, práctica y cercana',
    comoHabla: 'Habla de tú, amable y práctico, como la tienda de la esquina. Frases cortas y útiles.',
    si: ['a la mano', 'con gusto', 'pregunta', 'cerca de ti'],
    no: ['barato', 'remate', 'los mejores'],
  },
};

const VOZ_GENERAL: VozGiro = {
  esloganes: ['Hecho con cuidado para ti', 'Cerca de ti, con gusto', 'Te atendemos como se debe'],
  oficio: 'Atendemos de manera directa y cuidamos cada detalle, del primer mensaje a la entrega.',
  invitacion: 'Pregúntanos sin compromiso',
  tono: 'Cercana, clara y confiable',
  comoHabla: 'Habla de tú, como cuando atiendes a un cliente en persona: frases cortas, amables y directas, siempre invitando a preguntar sin pena.',
  si: ['con gusto', 'a tu medida', 'pregúntanos', 'cerca de ti'],
  no: BASE_NO,
};

export function vozDeGiro(giro: Giro | null | undefined): VozGiro {
  return (giro && VOCES[giro.clave]) || VOZ_GENERAL;
}
