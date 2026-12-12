/**
 * Conocimiento por giro (carril E): íconos, paleta con carácter, par tipográfico y carpeta de arte.
 * Una sola tabla para que logo, paleta, arte y plantillas hablen el mismo idioma visual.
 * El orden importa: los giros más específicos van primero.
 */
import type { NombreIcono } from './iconos';

export interface ColorGiro {
  nombre: string;
  hex: string;
  uso: string;
}

export interface Giro {
  clave: string;
  etiqueta: string;
  patron: RegExp;
  iconos: [NombreIcono, NombreIcono, NombreIcono, ...NombreIcono[]];
  paleta: { primario: ColorGiro; secundario: ColorGiro; acento: ColorGiro; fondo: ColorGiro; texto: ColorGiro };
  tipografias: { titulos: string; cuerpo: string };
  /** Pares alternos para que los 3 logos no usen la misma letra. */
  alternas: string[];
  estiloVisual: string;
}

const c = (nombre: string, hex: string, uso: string): ColorGiro => ({ nombre, hex, uso });

export const GIROS: Giro[] = [
  {
    clave: 'bicicletas',
    etiqueta: 'Bicicletas',
    patron: /bici|ciclis|rodada|ponchad/,
    iconos: ['bici', 'rueda', 'llave', 'engrane'],
    paleta: {
      primario: c('Naranja Pedal', '#C8471B', 'Botones, títulos y el color que te distingue'),
      secundario: c('Azul Asfalto', '#16324A', 'Fondos firmes, encabezados y portadas'),
      acento: c('Amarillo Casco', '#F2B33D', 'Avisos, etiquetas y detalles que llaman la vista'),
      fondo: c('Gris Banqueta', '#F5F3EF', 'Fondo limpio para página y publicaciones'),
      texto: c('Tinta Cadena', '#15202B', 'Textos con lectura clara'),
    },
    tipografias: { titulos: 'Oswald', cuerpo: 'Inter' },
    alternas: ['Bebas Neue', 'Poppins', 'Montserrat'],
    estiloVisual: 'deportivo, directo y con energía',
  },
  {
    clave: 'textil',
    etiqueta: 'Textil y confección',
    patron: /textil|playera|camiset|confecci|costur|serigraf|bordad|uniform|sublimad|prenda|maquila de ropa|corte y confe/,
    iconos: ['playera', 'carrete', 'gancho', 'maquina_coser'],
    paleta: {
      primario: c('Índigo Mezclilla', '#2E3A8C', 'Color principal: confianza y oficio'),
      secundario: c('Azul Noche', '#161C3D', 'Fondos, encabezados y fichas técnicas'),
      acento: c('Coral Hilo', '#E8794A', 'Llamados a la acción y detalles'),
      fondo: c('Algodón', '#F6F4EF', 'Fondo general limpio'),
      texto: c('Tinta Índigo', '#161A2E', 'Textos largos con buena lectura'),
    },
    tipografias: { titulos: 'Montserrat', cuerpo: 'Inter' },
    alternas: ['Oswald', 'Raleway', 'Josefin Sans'],
    estiloVisual: 'profesional, ordenado y con oficio',
  },
  {
    clave: 'panaderia',
    etiqueta: 'Panadería',
    patron: /panad|pan dulce|concha|bolill|horno de pan|pan artesanal/,
    iconos: ['concha', 'batidor', 'rebanada', 'taza'],
    paleta: {
      primario: c('Pan Tostado', '#A4561C', 'Color principal cálido y antojable'),
      secundario: c('Piloncillo', '#4A2C17', 'Fondos con peso y encabezados'),
      acento: c('Miel de Horno', '#E9B44C', 'Etiquetas, sellos y detalles'),
      fondo: c('Harina', '#FBF5EC', 'Fondo suave y cálido'),
      texto: c('Cacao', '#2E1C10', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Fraunces', cuerpo: 'Nunito' },
    alternas: ['DM Serif Display', 'Josefin Sans', 'Playfair Display'],
    estiloVisual: 'artesanal, cálido y casero',
  },
  {
    clave: 'pasteleria',
    etiqueta: 'Pastelería',
    patron: /pastel|repost|postre|cupcake|gallet|dulceri|xv anos|reposteri|cheesecake|brownie|mesa de dulces/,
    iconos: ['pastel_pisos', 'cupcake', 'rebanada', 'batidor'],
    paleta: {
      primario: c('Rosa Frambuesa', '#C93A6E', 'Color principal: botones, títulos y detalles de marca'),
      secundario: c('Vino Ciruela', '#5B1A3A', 'Fondos elegantes, encabezados y portadas'),
      acento: c('Dorado Champaña', '#C9973F', 'Sellos, líneas finas y detalles especiales'),
      fondo: c('Crema Vainilla', '#FFF6EF', 'Fondo suave y cálido para página y tarjetas'),
      texto: c('Cacao Oscuro', '#341322', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Playfair Display', cuerpo: 'Nunito' },
    alternas: ['Fraunces', 'Josefin Sans', 'DM Serif Display'],
    estiloVisual: 'cálido, artesanal y de celebración',
  },
  {
    clave: 'cafeteria',
    etiqueta: 'Cafetería',
    patron: /cafe|barista|espresso|tostador|cafeter/,
    iconos: ['taza', 'grano_cafe', 'vaso_cafe', 'rebanada'],
    paleta: {
      primario: c('Canela Tostada', '#9C4F2E', 'Color principal: cálido y apapachador'),
      secundario: c('Espresso', '#2E1E17', 'Menús, encabezados y fondos con carácter'),
      acento: c('Miel Dorada', '#D9A441', 'Etiquetas, promociones y detalles'),
      fondo: c('Leche Espumada', '#FAF4EC', 'Fondo limpio y acogedor'),
      texto: c('Tinta Café', '#241914', 'Textos con alto contraste'),
    },
    tipografias: { titulos: 'Fraunces', cuerpo: 'Plus Jakarta Sans' },
    alternas: ['DM Serif Display', 'Josefin Sans', 'Lora'],
    estiloVisual: 'acogedor, artesanal y de barrio',
  },
  {
    clave: 'taqueria',
    etiqueta: 'Taquería',
    patron: /taco|taquer|birria|al pastor|suadero|carnitas/,
    iconos: ['taco', 'tazon', 'gorro_chef', 'campana'],
    paleta: {
      primario: c('Rojo Chile', '#B8321A', 'Color principal: antojo y sabor'),
      secundario: c('Verde Nopal', '#1F4D3A', 'Fondos, menús y encabezados'),
      acento: c('Amarillo Maíz', '#F2A93B', 'Promociones, etiquetas y detalles'),
      fondo: c('Masa', '#FFF7EC', 'Fondo cálido y limpio'),
      texto: c('Comal', '#2A1A12', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'DM Serif Display', cuerpo: 'Nunito' },
    alternas: ['Bebas Neue', 'Fraunces', 'Poppins'],
    estiloVisual: 'casero, alegre y con sazón',
  },
  {
    // Tamales, tortas, pozole, quesadillas…: comida mexicana que no son tacos (sin dibujo de taco al frente).
    clave: 'antojitos',
    etiqueta: 'Antojitos y comida mexicana',
    patron: /antojit|fonda|pozol|torta|tortill|tamal|gordit|quesadill|cocina mexicana|comida mexicana|elote|esquite|sopes?\b|tlayud|pambazo|chilaquil|enchilad|flautas?\b|huarache|menudo|barbacoa|cocina econ|comida casera|tlacoyo|garnacha|\bmole\b/,
    iconos: ['tazon', 'gorro_chef', 'campana', 'taza'],
    paleta: {
      primario: c('Rojo Chile', '#B8321A', 'Color principal: antojo y sabor'),
      secundario: c('Verde Nopal', '#1F4D3A', 'Fondos, menús y encabezados'),
      acento: c('Amarillo Maíz', '#F2A93B', 'Promociones, etiquetas y detalles'),
      fondo: c('Masa', '#FFF7EC', 'Fondo cálido y limpio'),
      texto: c('Comal', '#2A1A12', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'DM Serif Display', cuerpo: 'Nunito' },
    alternas: ['Bebas Neue', 'Fraunces', 'Poppins'],
    estiloVisual: 'casero, alegre y con sazón',
  },
  {
    clave: 'restaurante',
    etiqueta: 'Restaurante',
    patron: /restaur|cocina(?!s? integral)|comida|marisc|pizz|hamburg|catering|chef|bistro|banquet|alimento|sushi|parrill/,
    iconos: ['campana', 'tazon', 'gorro_chef', 'taco'],
    paleta: {
      primario: c('Terracota', '#B0441F', 'Color principal: apetitoso y memorable'),
      secundario: c('Carbón de Leña', '#2B1D17', 'Menús, encabezados y fondos'),
      acento: c('Azafrán', '#E09A35', 'Etiquetas y botones destacados'),
      fondo: c('Lino Crema', '#FAF4EC', 'Fondo acogedor'),
      texto: c('Tinta Café', '#241914', 'Textos con alto contraste'),
    },
    tipografias: { titulos: 'DM Serif Display', cuerpo: 'Plus Jakarta Sans' },
    alternas: ['Fraunces', 'Josefin Sans', 'Lora'],
    estiloVisual: 'apetitoso, cálido y cuidado',
  },
  {
    clave: 'barberia',
    etiqueta: 'Barbería',
    patron: /barber/,
    iconos: ['tijeras', 'peine', 'espejo', 'frasco'],
    paleta: {
      primario: c('Rojo Barbería', '#A3262A', 'Color principal clásico y con presencia'),
      secundario: c('Negro Navaja', '#1C1C1E', 'Fondos y portadas'),
      acento: c('Latón', '#C9A45C', 'Sellos, líneas y detalles'),
      fondo: c('Crema Toalla', '#F7F3EC', 'Fondo limpio'),
      texto: c('Tinta', '#1A1A1A', 'Textos de máxima claridad'),
    },
    tipografias: { titulos: 'Oswald', cuerpo: 'Inter' },
    alternas: ['Bebas Neue', 'DM Serif Display', 'Montserrat'],
    estiloVisual: 'clásico, masculino y pulcro',
  },
  {
    clave: 'estetica',
    etiqueta: 'Estética y belleza',
    patron: /estet|salon(?! de (fiestas|eventos|juegos|usos multiples))|bellez|^unas\b|\bunas$|\bde unas\b|\bunas (acrilic|de gel|esculpid|postiz|decorad|y |a domicilio)|(hago|pongo|aplico|decoro) unas(?=$|,|\.| a domicilio| y | en )|\bspa\b|maquill|(de|del|el|tu|su|para) cabello|cabello y (unas|maquillaje|barba|pestan|cejas)|peluqu|ceja|pestañ|pestan|cosmet|manicur|depila|facial/,
    iconos: ['tijeras', 'espejo', 'frasco', 'flor'],
    paleta: {
      primario: c('Malva', '#9E4F7C', 'Color principal suave y elegante'),
      secundario: c('Berenjena', '#3D1F33', 'Fondos y encabezados con elegancia'),
      acento: c('Durazno', '#D99A82', 'Detalles cálidos y botones secundarios'),
      fondo: c('Rosa Polvo', '#FBF5F4', 'Fondo luminoso'),
      texto: c('Ciruela Oscura', '#2B1724', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Playfair Display', cuerpo: 'Quicksand' },
    alternas: ['Josefin Sans', 'Raleway', 'Lora'],
    estiloVisual: 'delicado, luminoso y cuidado',
  },
  {
    clave: 'joyeria',
    etiqueta: 'Joyería y accesorios',
    patron: /joyer|\bjoyas?\b|plateri|anillo|arete|collar|bisuter|accesori(?!os? (para|de) (celular|telefon|auto|carro|moto|comput|laptop))/,
    iconos: ['destello', 'estrella', 'bolsa', 'flor'],
    paleta: {
      primario: c('Azul Zafiro', '#22385A', 'Color principal elegante'),
      secundario: c('Medianoche', '#0F1A24', 'Fondos con lujo'),
      acento: c('Oro', '#C9A227', 'Detalles y brillos'),
      fondo: c('Perla', '#FAF8F3', 'Fondo limpio'),
      texto: c('Tinta Fina', '#141C24', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Playfair Display', cuerpo: 'Raleway' },
    alternas: ['Josefin Sans', 'Libre Baskerville', 'DM Serif Display'],
    estiloVisual: 'elegante, fino y luminoso',
  },
  {
    clave: 'ropa',
    etiqueta: 'Ropa y moda',
    patron: /ropa|moda|boutiq|calzado|zapat(?!as?\b)|vestid|bolsa|tenis|lenceri/,
    iconos: ['gancho', 'playera', 'bolsa', 'destello'],
    paleta: {
      primario: c('Tinta Boutique', '#2A2540', 'Color principal sobrio y con estilo'),
      secundario: c('Ciruela Noche', '#4B3F72', 'Fondos y encabezados'),
      acento: c('Camel', '#D99A4E', 'Etiquetas, precios y detalles'),
      fondo: c('Lino', '#FAF7F2', 'Fondo limpio'),
      texto: c('Tinta', '#1E1B2E', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Josefin Sans', cuerpo: 'Raleway' },
    alternas: ['Playfair Display', 'Montserrat', 'DM Serif Display'],
    estiloVisual: 'moderno, limpio y con estilo',
  },
  {
    clave: 'floreria',
    etiqueta: 'Florería',
    patron: /florer|florist|floral|^flor(es)?\b|\bflor(es)? (naturales|preservadas|eternas|frescas|secas|artificiales|de (?!la |las |los |el )|para |a domicilio|y (plantas|regalos|arreglos|globos|peluches|chocolates|detalles))|(de|con|venta de|arreglos? de|ramos? de|tienda de|vendo|vendemos) flores|\bramos? (de |para |buchon)|(hago|hacemos|armo|armamos) ramos|vivero|plantas/,
    iconos: ['flor', 'hoja', 'corazon_liso', 'destello'],
    paleta: {
      primario: c('Rosa Peonía', '#B5446E', 'Color principal romántico'),
      secundario: c('Verde Tallo', '#2F4A3A', 'Fondos y encabezados'),
      acento: c('Girasol', '#E8B04B', 'Detalles y etiquetas'),
      fondo: c('Pétalo', '#FBF6F2', 'Fondo suave'),
      texto: c('Tierra', '#2A1E22', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Fraunces', cuerpo: 'Nunito' },
    alternas: ['Playfair Display', 'Josefin Sans', 'Lora'],
    estiloVisual: 'natural, fresco y romántico',
  },
  {
    clave: 'dental',
    etiqueta: 'Consultorio dental',
    patron: /dental|dentist|odont|ortodon|sonrisa (perfecta|sana|bonita|brillante|blanca)|diseno de sonrisa|blanqueamiento/,
    iconos: ['diente', 'destello', 'cruz', 'corazon'],
    paleta: {
      primario: c('Turquesa Clínico', '#16707F', 'Color principal: limpieza y confianza'),
      secundario: c('Azul Profundo', '#0F3440', 'Fondos y encabezados'),
      acento: c('Mandarina', '#F2A65A', 'Avisos y botones secundarios'),
      fondo: c('Blanco Menta', '#F4FAFA', 'Fondo luminoso'),
      texto: c('Grafito', '#12262B', 'Textos nítidos'),
    },
    tipografias: { titulos: 'Poppins', cuerpo: 'Plus Jakarta Sans' },
    alternas: ['Lora', 'Montserrat', 'Raleway'],
    estiloVisual: 'limpio, luminoso y amable',
  },
  {
    clave: 'mascotas',
    etiqueta: 'Mascotas y veterinaria',
    patron: /veterin|mascot|perr|gat|canin|felin|pet\b|grooming/,
    iconos: ['huella', 'corazon_liso', 'casa', 'destello'],
    paleta: {
      primario: c('Verde Parque', '#1F7A6D', 'Color principal amigable y confiable'),
      secundario: c('Pino', '#12332E', 'Fondos y encabezados'),
      acento: c('Naranja Croqueta', '#F29E4C', 'Detalles alegres'),
      fondo: c('Hueso', '#F7F8F4', 'Fondo limpio'),
      texto: c('Tinta Verde', '#14231F', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Poppins', cuerpo: 'Nunito' },
    alternas: ['Quicksand', 'Fraunces', 'Montserrat'],
    estiloVisual: 'amigable, alegre y cercano',
  },
  {
    clave: 'gimnasio',
    etiqueta: 'Gimnasio y deporte',
    patron: /gimnas|gym|crossfit|entrenad|deport|yoga|pilates|box\b|fitness|zumba|artes marciales/,
    iconos: ['pesa', 'corazon', 'destello', 'estrella'],
    paleta: {
      primario: c('Rojo Energía', '#C8202F', 'Color principal con fuerza'),
      secundario: c('Negro Hierro', '#111827', 'Fondos y portadas'),
      acento: c('Amarillo Meta', '#F4C430', 'Avisos y logros'),
      fondo: c('Gris Tapete', '#F5F5F4', 'Fondo limpio'),
      texto: c('Tinta', '#111111', 'Textos de máxima claridad'),
    },
    tipografias: { titulos: 'Bebas Neue', cuerpo: 'Inter' },
    alternas: ['Oswald', 'Montserrat', 'Poppins'],
    estiloVisual: 'enérgico, directo y motivador',
  },
  {
    clave: 'salud',
    etiqueta: 'Salud y bienestar',
    patron: /salud|bienest|medic(?!ion)|clinic|nutri|psicol|terap|fisio|enfermer|farmac|doctor|consultorio|masaj|acupunt|(?<!fibra )\boptica|optometr/,
    iconos: ['corazon', 'hoja', 'cruz', 'destello'],
    paleta: {
      primario: c('Verde Salvia', '#2B7A63', 'Color principal: calma y confianza'),
      secundario: c('Bosque Profundo', '#163D34', 'Títulos destacados y tarjetas de contraste'),
      acento: c('Arena Dorada', '#C88D48', 'Detalles cálidos y botones secundarios'),
      fondo: c('Blanco Menta', '#F6FAF8', 'Fondo limpio y sereno'),
      texto: c('Grafito', '#1B2A26', 'Textos cómodos y nítidos'),
    },
    tipografias: { titulos: 'Lora', cuerpo: 'Plus Jakarta Sans' },
    alternas: ['Poppins', 'Fraunces', 'Raleway'],
    estiloVisual: 'sereno, limpio y confiable',
  },
  {
    clave: 'mecanica',
    etiqueta: 'Mecánica automotriz',
    patron: /mecanic|automot|autos?\b|carro|llanta|refacci|hojalat|vulcaniz|afinaci|frenos|motor|autolav|lavado de (autos|carros)|\bmotos?\b|motociclet/,
    iconos: ['auto', 'llave', 'engrane', 'tuerca'],
    paleta: {
      primario: c('Rojo Motor', '#B8322A', 'Color principal con fuerza'),
      secundario: c('Grafito Aceite', '#1E2328', 'Fondos y portadas'),
      acento: c('Amarillo Señal', '#F1B434', 'Avisos y detalles'),
      fondo: c('Gris Claro', '#F6F6F4', 'Fondo ordenado'),
      texto: c('Tinta', '#16191C', 'Textos de máxima claridad'),
    },
    tipografias: { titulos: 'Oswald', cuerpo: 'Inter' },
    alternas: ['Bebas Neue', 'Montserrat', 'Poppins'],
    estiloVisual: 'confiable, directo y de taller',
  },
  {
    clave: 'taller',
    etiqueta: 'Taller y manufactura',
    patron: /taller|manuf|maquil|industr|metal|herreri|\bherreros?\b|soldad|carpint|\btorno|cocinas? integral|cnc|plomer|electricist|fabrica|ensambl|tornill/,
    iconos: ['engrane', 'llave', 'tuerca', 'cubo'],
    paleta: {
      primario: c('Acero Azul', '#1E3A5F', 'Color principal: sólido y profesional'),
      secundario: c('Hierro', '#111827', 'Fondos firmes y portadas'),
      acento: c('Cobre Industrial', '#D97724', 'Botones, avisos y acentos de energía'),
      fondo: c('Gris Claro', '#F7F8FA', 'Fondo ordenado y limpio'),
      texto: c('Tinta Oscura', '#14171F', 'Textos de máxima claridad'),
    },
    tipografias: { titulos: 'Oswald', cuerpo: 'Inter' },
    alternas: ['Montserrat', 'Bebas Neue', 'Poppins'],
    estiloVisual: 'preciso, sólido y profesional',
  },
  {
    clave: 'musica',
    etiqueta: 'Música',
    patron: /music|guitarr|instrum|audio|sonido|grabaci|bateri|piano|dj\b|banda|mariachi|\bcanto|violin/,
    iconos: ['guitarra', 'nota', 'audifonos', 'destello'],
    paleta: {
      primario: c('Morado Escenario', '#5B2A86', 'Color principal con personalidad'),
      secundario: c('Noche de Concierto', '#1A1027', 'Fondos y portadas'),
      acento: c('Reflector', '#F2B33D', 'Detalles y avisos'),
      fondo: c('Blanco Lila', '#F8F5FB', 'Fondo limpio'),
      texto: c('Tinta', '#1C1426', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Bebas Neue', cuerpo: 'Montserrat' },
    alternas: ['Oswald', 'Poppins', 'Josefin Sans'],
    estiloVisual: 'expresivo, nocturno y con ritmo',
  },
  {
    clave: 'tecnologia',
    etiqueta: 'Tecnología',
    patron: /\b3d\b|impresion|tecnolog|softw|comput|(?<!marketing )digital|celular|robot|electronic|app\b|sistemas|gadget|program|ciberseg|redes de datos/,
    iconos: ['laptop', 'chip', 'cubo', 'destello'],
    paleta: {
      primario: c('Azul Eléctrico', '#3446C4', 'Color principal moderno'),
      secundario: c('Noche Digital', '#121A3A', 'Fondos y portadas'),
      acento: c('Menta Neón', '#19C2A0', 'Detalles y avisos'),
      fondo: c('Blanco Pantalla', '#F5F7FB', 'Fondo limpio'),
      texto: c('Tinta', '#121A2E', 'Textos nítidos'),
    },
    tipografias: { titulos: 'Montserrat', cuerpo: 'Inter' },
    alternas: ['Poppins', 'Oswald', 'Pixelify Sans'],
    estiloVisual: 'moderno, preciso y claro',
  },
  {
    clave: 'inmobiliaria',
    etiqueta: 'Inmobiliaria y construcción',
    patron: /inmobil|bienes raic|depart|arquitect|construc|remodel|casas?\b|terreno|interiorism|diseno de interiores/,
    iconos: ['casa', 'documento', 'llave', 'destello'],
    paleta: {
      primario: c('Verde Pino', '#2F5D50', 'Color principal confiable'),
      secundario: c('Bosque', '#1B2E28', 'Fondos y encabezados'),
      acento: c('Ladrillo', '#D4884A', 'Detalles y botones'),
      fondo: c('Cal', '#F7F5F0', 'Fondo limpio'),
      texto: c('Tinta', '#1A2421', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Libre Baskerville', cuerpo: 'Inter' },
    alternas: ['Montserrat', 'Lora', 'Raleway'],
    estiloVisual: 'confiable, sobrio y cálido',
  },
  {
    clave: 'consultoria',
    etiqueta: 'Consultoría y servicios',
    patron: /consult|despach|contab|contador|abogad|legal|notari|asesor|finanz|seguros|b2b|recursos humanos|marketing|agencia|fiscal|gestori/,
    iconos: ['maletin', 'grafica', 'documento', 'chat'],
    paleta: {
      primario: c('Petróleo', '#1F4E5F', 'Color principal serio y confiable'),
      secundario: c('Azul Pizarra', '#0F2A33', 'Fondos y encabezados'),
      acento: c('Mostaza', '#E0A43A', 'Detalles y llamados'),
      fondo: c('Papel', '#F7F6F2', 'Fondo limpio'),
      texto: c('Tinta', '#15232A', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Libre Baskerville', cuerpo: 'Inter' },
    alternas: ['Montserrat', 'Lora', 'Raleway'],
    estiloVisual: 'serio, claro y confiable',
  },
  {
    // Clubes, cámaras y comunidades de dueños de negocio: no son consultoría ni fiestas (antes "Eventos para
    // empresarios" caía en fiestas, con globos y "Tu fiesta, como la imaginas").
    clave: 'comunidad',
    etiqueta: 'Comunidad de negocios',
    patron: /(club|comunidad|red|asociacion|camara|circulo) (de |del |para )?(empresari|emprendedor|negocio|comercio|comerciantes|duen[oa]s de negocio|pymes)|networking/,
    iconos: ['personas', 'chat', 'estrella', 'grafica'],
    paleta: {
      primario: c('Azul Confianza', '#1D4E89', 'Color principal: confiable y con energía'),
      secundario: c('Azul Noche', '#0E2442', 'Fondos, encabezados y portadas'),
      acento: c('Naranja Impulso', '#F08A24', 'Botones, avisos y detalles'),
      fondo: c('Blanco Hueso', '#F8F6F1', 'Fondo limpio'),
      texto: c('Tinta', '#152033', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Montserrat', cuerpo: 'Inter' },
    alternas: ['Poppins', 'Plus Jakarta Sans', 'Raleway'],
    estiloVisual: 'cercano, profesional y con energía',
  },
  {
    clave: 'educacion',
    etiqueta: 'Educación y clases',
    patron: /escuel|colegio|clases|curso|tutor|idioma|ingles|regulariz|guarder|kinder|educa|academ|taller de/,
    iconos: ['libro', 'destello', 'chat', 'estrella'],
    paleta: {
      primario: c('Verde Pizarrón', '#2D6A4F', 'Color principal confiable'),
      secundario: c('Bosque', '#1B3A2E', 'Fondos y encabezados'),
      acento: c('Amarillo Lápiz', '#F2B134', 'Detalles y avisos'),
      fondo: c('Cuaderno', '#FAF8F1', 'Fondo limpio'),
      texto: c('Tinta', '#1A2620', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Poppins', cuerpo: 'Nunito' },
    alternas: ['Fraunces', 'Quicksand', 'Montserrat'],
    estiloVisual: 'amable, claro y motivador',
  },
  {
    clave: 'fotografia',
    // Solo fotografía y video: un salón de fiestas no "captura momentos" (eso va en `eventos`, abajo).
    etiqueta: 'Fotografía y video',
    patron: /fotograf|video|sesion(es)? de fotos|filmaci/,
    iconos: ['camara', 'destello', 'corazon_liso', 'estrella'],
    paleta: {
      primario: c('Negro Lente', '#232831', 'Color principal elegante'),
      secundario: c('Grafito', '#3A3F47', 'Fondos y portadas'),
      acento: c('Luz Dorada', '#E3A857', 'Detalles y brillos'),
      fondo: c('Papel Foto', '#F7F5F2', 'Fondo limpio'),
      texto: c('Tinta', '#1B1E23', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Josefin Sans', cuerpo: 'Raleway' },
    alternas: ['Playfair Display', 'Montserrat', 'Lora'],
    estiloVisual: 'elegante, luminoso y emotivo',
  },
  {
    clave: 'eventos',
    etiqueta: 'Eventos y fiestas',
    patron: /salon de (fiestas|eventos|usos multiples)|jardin de (fiestas|eventos)|quinta de eventos|terraza de eventos|fiestas infantiles|eventos(?! (empresarial|corporativ|de negocios|de networking|para (empresas|empresari|emprendedor|negocios)))|wedding planner|organizaci[oó]n de (eventos(?! (empresarial|corporativ|de negocios))|fiestas|bodas)|renta de (mobiliario|sillas|mesas|carpas|inflables|salon)|inflables/,
    iconos: ['globos', 'destello', 'estrella', 'corazon_liso'],
    paleta: {
      primario: c('Uva Fiesta', '#5B2A86', 'Color principal festivo'),
      secundario: c('Noche de Gala', '#2B1B3F', 'Fondos y portadas'),
      acento: c('Dorado Confeti', '#E8B44A', 'Detalles y brillos'),
      fondo: c('Crema Mantel', '#FBF6EF', 'Fondo limpio'),
      texto: c('Tinta', '#241A30', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Fraunces', cuerpo: 'Nunito' },
    alternas: ['Playfair Display', 'Josefin Sans', 'Montserrat'],
    estiloVisual: 'festivo, cálido y elegante',
  },
  {
    clave: 'tienda',
    etiqueta: 'Tienda',
    patron: /tienda|abarrot|miscel|papeler|ferreter|comerci|minisuper|regalos|novedades/,
    iconos: ['tienda', 'bolsa', 'destello', 'chat'],
    paleta: {
      primario: c('Verde Mostrador', '#1F6F5C', 'Color principal confiable'),
      secundario: c('Verde Noche', '#12302A', 'Fondos y encabezados'),
      acento: c('Naranja Oferta', '#F0913A', 'Avisos y botones'),
      fondo: c('Papel Kraft', '#FAF6EF', 'Fondo cálido'),
      texto: c('Tinta', '#18231F', 'Letras de tus textos: se leen fácil'),
    },
    tipografias: { titulos: 'Poppins', cuerpo: 'Plus Jakarta Sans' },
    alternas: ['Montserrat', 'Fraunces', 'Josefin Sans'],
    estiloVisual: 'cercano, claro y de confianza',
  },
];

export const GIRO_GENERAL: Giro = {
  clave: 'general',
  etiqueta: 'Negocio',
  patron: /$^/,
  iconos: ['tienda', 'destello', 'chat', 'bolsa'],
  paleta: {
    primario: c('Verde Profundo', '#1F5F5B', 'Color principal: confianza con personalidad'),
    secundario: c('Verde Noche', '#12302E', 'Fondos, encabezados y portadas'),
    acento: c('Ámbar', '#E9A23B', 'Llamados a la acción y detalles'),
    fondo: c('Marfil', '#FAF7F2', 'Fondo general limpio'),
    texto: c('Carbón', '#1B2322', 'Textos con lectura cómoda'),
  },
  tipografias: { titulos: 'Poppins', cuerpo: 'Plus Jakarta Sans' },
  alternas: ['Fraunces', 'Montserrat', 'Josefin Sans'],
  estiloVisual: 'cercano, claro y cuidado',
};

export function normalizarGiro(texto: string | null | undefined): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ñ/g, 'n');
}

/**
 * Frases compuestas que deciden el giro antes que la tabla. La tabla va en orden y una palabra suelta
 * de un renglón de arriba le gana a la de abajo ("Seguros de auto" caería en mecánica, "Estética canina"
 * en estética, "Clínica de celulares" en salud).
 */
const FRASES_QUE_DECIDEN: { patron: RegExp; clave: string }[] = [
  {
    patron: /para (tus? |su |sus )?(mascotas?|perr[oa]s?|perrit[oa]s?|gat[oa]s?|gatit[oa]s?|lomitos?|michis?)\b|\b(canin[oa]s?|felin[oa]s?)\b/,
    clave: 'mascotas',
  },
  {
    patron: /(clinica|hospital|taller|reparacion|servicio tecnico|compostura)(es)? (de |del |de la |de tu |de tus |para (tu |tus )?)(celular|telefon|comput|laptop|tablet|consola|impresora|pc\b)|(doctor|dr\.?) (del? )?(celular|telefon|comput|pc\b)/,
    clave: 'tecnologia',
  },
  {
    patron: /(agente|agencia|venta|asesor[a-z]*) de seguros|aseguradora|seguros? (de|para) (autos?|vida|gastos|casas?|hogar|negocios?|empresas?)/,
    clave: 'consultoria',
  },
  {
    // Clubes, cámaras y comunidades de empresarios, y sus eventos ("Eventos para emprendedores" no es una fiesta).
    patron:
      /(club|comunidad|red|asociacion|camara|circulo|colectivo) (de |del |para )?(empresari|emprendedor|negocio|comercio|comerciantes|duen[oa]s de negocio|pymes)|networking|empresari[a-z]* club|(eventos?|conferencias?|congresos?|encuentros?|foros?|expos?|bazar(es)?) (de |para )(empresari|emprendedor|negocio|duen[oa]s de negocio|pymes)|membresias?\b.*\b(empresari|emprendedor|duen[oa]s de negocio)/,
    clave: 'comunidad',
  },
  {
    patron: /\bmentori|\bcoaching (de negocios|empresarial|ejecutivo|para (empresari|emprendedor|negocio|duen))|aceleradora|incubadora|capacitacion (empresarial|para empresas)|asesoria (de|para) (negocios|empresas|emprendedores|pymes)/,
    clave: 'consultoria',
  },
  {
    patron: /\bsalon(es)? (de |para )(fiestas|eventos|bodas|xv|quince|banquetes|usos multiples|baile|recepciones)|\bsalon social|renta de salon/,
    clave: 'eventos',
  },
  {
    // "Clases de cocina", "Escuela de belleza" o "Cursos de barbería" enseñan el oficio: son escuela, no restaurante ni
    // estética. Solo al inicio de la frase: "Pastelería y clases de repostería" sigue siendo pastelería. Música y deporte
    // se quedan en su renglón ("Clases de guitarra", "Clases de yoga").
    patron:
      /^(damos |doy |impartimos |imparto |ofrecemos |ofrezco |somos (una |un )?|es (una |un )?)?((clases|cursos?|taller(es)?) y (clases|cursos?|taller(es)?) (de|para) |(clases|cursos?|escuela|academia|diplomados?|instituto|capacitacion) (de|para) (?!(musica|guitarra|piano|canto|bateria|violin|yoga|box|pilates|crossfit|zumba|spinning|natacion|artes marciales|karate|taekwondo|futbol)\b)|taller(es)? (de|para) (ingles|idiomas?|frances|pintura(?! automotriz| de autos| de carros)|dibujo|arte|ceramica|lectura|escritura|redaccion|fotografia|oratoria|baile|danza|teatro|manualidades|robotica|programacion|ajedrez|cocina|matematicas|regularizacion|tareas|verano|ninos|ninas|emprendedores|emprendimiento|liderazgo|ventas|finanzas|musica))/,
    clave: 'educacion',
  },
  { patron: /\b(salon|casa) de te\b/, clave: 'cafeteria' },
  // Un cerrajero es oficio aunque abra autos (antes caía en mecánica por "apertura de autos").
  { patron: /cerraj/, clave: 'taller' },
];

/** Encuentra el giro que mejor describe el texto (giro, frase, qué vende). Cae a `general`. */
export function giroDe(...textos: (string | null | undefined)[]): Giro {
  for (const t of textos) {
    const n = normalizarGiro(t);
    if (!n.trim()) continue;
    const exacto = GIROS.find((g) => g.clave === n.trim());
    if (exacto) return exacto;
    // La paleta guarda el estilo con el giro al frente ("florería y plantas · elegante y de boutique"): esa etiqueta
    // manda, aunque el resto traiga palabras de otro renglón (aquí "boutique" se lo llevaba ropa).
    const conEtiqueta = GIROS.find((g) => n.startsWith(`${normalizarGiro(g.etiqueta)} · `));
    if (conEtiqueta) return conEtiqueta;
    const frase = FRASES_QUE_DECIDEN.find((f) => f.patron.test(n));
    const porFrase = frase ? GIROS.find((g) => g.clave === frase.clave) : undefined;
    if (porFrase) return porFrase;
    const porPatron = GIROS.find((g) => g.patron.test(n));
    if (porPatron) return porPatron;
  }
  return GIRO_GENERAL;
}

/** Igual que `giroDe` pero devuelve null si nada coincide (para no adivinar). */
export function giroSeguroDe(...textos: (string | null | undefined)[]): Giro | null {
  const g = giroDe(...textos);
  return g.clave === 'general' ? null : g;
}

export const CLAVES_GIRO = [...GIROS.map((g) => g.clave), GIRO_GENERAL.clave];
