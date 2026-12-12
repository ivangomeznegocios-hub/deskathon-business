/**
 * Constructora P1: `usuario_sugerido`
 * Propone un nombre de usuario parejo y fácil de recordar + opciones de respaldo,
 * y consulta disponibilidad de mejor esfuerzo con `revisarUsuario` (carril C).
 * REGLA DURA: nunca asegura que un usuario está "libre" con certeza.
 */
import { z } from 'zod';
import type { BloqueVista } from '../../../shared/contrato';
import { type EstadoUsuario, type RedConUsuario, revisarUsuario } from '../../herramientas/usuario';
import type { Constructora, ContextoConstruccion } from '../../tipos';
import {
  REGLAS_COMUNES_F,
  construirResumenDatos,
  esContextoSinNombre,
  guardarArchivoTexto,
  nombreNegocio,
  nombreRed,
  perfilesLeidos,
  redesElegidasDelNegocio,
  slugLimpio,
} from './comun';
import { crearMiniaturaMarca } from './imagenes';
import { AVISO_RESPALDO, generarConRespaldo, limpiarTexto } from './seguro';

const EsquemaUsuarios = z.object({
  usuarioPrincipal: z.string().min(3).max(28),
  alternativas: z.array(z.string().min(3).max(28)).min(2).max(3),
  motivo: z.string().min(15).max(360),
});

type DatoUsuarios = z.infer<typeof EsquemaUsuarios>;

function normalizarHandle(raw: string): string {
  const limpio = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.|\.$/g, '');
  return limpio.slice(0, 24) || 'tunegocio';
}

function textoEstadoUsuario(estado: EstadoUsuario['estado']): string {
  if (estado === 'ocupado') return 'Ocupado (o ya es tuyo si coincide con tu cuenta)';
  if (estado === 'parece_libre') return 'Parece libre (confírmalo al registrarlo)';
  return 'No se pudo confirmar (revísalo directo en el enlace)';
}

function redesARevisar(ctx: ContextoConstruccion): RedConUsuario[] {
  const mapa: Record<string, RedConUsuario> = {
    instagram: 'instagram',
    facebook: 'facebook',
    tiktok: 'tiktok',
    youtube: 'youtube',
    linkedin: 'linkedin',
    x: 'x',
    pinterest: 'pinterest',
  };
  const elegidas = redesElegidasDelNegocio(ctx)
    .map((r) => mapa[r.toLowerCase().trim()])
    .filter((x): x is RedConUsuario => Boolean(x));

  const base = elegidas.length > 0 ? elegidas : (['instagram', 'facebook', 'tiktok'] as RedConUsuario[]);
  return [...new Set(base)].slice(0, 4);
}

function construirSimulado(ctx: ContextoConstruccion): DatoUsuarios {
  const nombre = nombreNegocio(ctx);
  const leidos = perfilesLeidos(ctx);
  const usuarioExistente = leidos.find((p) => p.usuario)?.usuario;

  const baseNombre = slugLimpio(nombre) || 'minegocio';
  const ciudadSlug = slugLimpio(ctx.negocio.ciudad ?? '').slice(0, 8);
  const giroSlug = slugLimpio((ctx.negocio.giro ?? '').split(/\s+/)[0] ?? '').slice(0, 10);

  const principal = usuarioExistente ? normalizarHandle(usuarioExistente) : baseNombre;
  const alt1 = ciudadSlug ? normalizarHandle(`${baseNombre}${ciudadSlug}`) : normalizarHandle(`${baseNombre}mx`);
  const alt2 = giroSlug && !baseNombre.includes(giroSlug) ? normalizarHandle(`${baseNombre}${giroSlug}`) : normalizarHandle(`hola${baseNombre}`);
  const alt3 = normalizarHandle(`${baseNombre}oficial`);

  const alternativas = [alt1, alt2, alt3].filter((a, i, arr) => a !== principal && arr.indexOf(a) === i).slice(0, 3);

  return {
    usuarioPrincipal: principal,
    alternativas: alternativas.length >= 2 ? alternativas : [normalizarHandle(`${principal}.mx`), normalizarHandle(`soy.${principal}`)],
    motivo: usuarioExistente
      ? `Ya usas @${principal} en una de tus redes: conservar el mismo usuario en todas hace que tus clientes te encuentren y te recomienden sin confundirse.`
      : esContextoSinNombre(ctx)
        ? `@${principal} dice lo que vendes y es fácil de dictar. Si eliges nombre antes de abrir tus cuentas, mejor usa uno con tu nombre.`
        : `Elegimos @${principal} porque es corto, fácil de deletrear por teléfono y suena igual que tu negocio.`,
  };
}

export const construirUsuarioSugerido: Constructora = async (ctx) => {
  await ctx.avance('Eligiendo tu nombre de usuario…', 0.25);

  const nombre = nombreNegocio(ctx);
  const redes = redesARevisar(ctx);

  const sistema = `Eres la hormiguita de Redes Sociales de DeskANT.
Tu tarea: proponer UN usuario principal y 2 a 3 alternativas limpias para que el negocio use el mismo @usuario en todas sus redes.

Reglas:
- Si el negocio ya usa un usuario claro y bonito en alguna red confirmada, propón ese mismo como principal para unificar las demás (salvo que el dueño pida cambiarlo).
- Solo letras minúsculas sin acentos, números o punto/guion bajo (sin @ al principio, sin espacios).
- Corto, memorable y fácil de dictar en voz alta.
- Explica brevemente en español de México de tú por qué conviene ese usuario.

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(ctx, `Redes donde se revisará disponibilidad: ${redes.map(nombreRed).join(', ')}.`);

  // Nunca truena: si la IA falla o se tarda, va la propuesta armada por código.
  const respaldo = construirSimulado(ctx);
  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaUsuarios,
    esfuerzo: 'low',
    maxTokens: 2000,
    etiqueta: 'construir:usuario_sugerido',
    reservaMs: 45_000,
    maxMs: 45_000,
    respaldo: () => respaldo,
  });
  const dato: DatoUsuarios = {
    usuarioPrincipal: ia.dato.usuarioPrincipal || respaldo.usuarioPrincipal,
    alternativas: Array.isArray(ia.dato.alternativas) && ia.dato.alternativas.length >= 2 ? ia.dato.alternativas : respaldo.alternativas,
    motivo: limpiarTexto(ia.dato.motivo).length >= 15 ? limpiarTexto(ia.dato.motivo) : respaldo.motivo,
  };

  const principal = normalizarHandle(dato.usuarioPrincipal);
  const alternativas = dato.alternativas
    .map(normalizarHandle)
    .filter((u, i, arr) => u !== principal && arr.indexOf(u) === i)
    .slice(0, 3);

  await ctx.avance('Revisando disponibilidad en tus redes…', 0.6);

  // Revisamos disponibilidad del usuario principal en paralelo con tope de tiempo seguro
  const consultarSeguro = async (red: RedConUsuario, usuario: string): Promise<EstadoUsuario> => {
    try {
      const resultado = await Promise.race<EstadoUsuario>([
        revisarUsuario(red, usuario),
        new Promise<EstadoUsuario>((resolve) =>
          setTimeout(
            () =>
              resolve({
                red,
                usuario,
                estado: 'no_pude_confirmar',
                url: `https://www.google.com/search?q=${encodeURIComponent(`${red} ${usuario}`)}`,
                consultadoEn: new Date().toISOString(),
              }),
            Math.min(35_000, Math.max(2_000, ctx.quedaMs() - 10_000)),
          ),
        ),
      ]);
      return resultado;
    } catch {
      return {
        red,
        usuario,
        estado: 'no_pude_confirmar',
        url: `https://www.google.com/search?q=${encodeURIComponent(`${red} ${usuario}`)}`,
        consultadoEn: new Date().toISOString(),
      };
    }
  };

  const lecturasExistentes = perfilesLeidos(ctx);
  const estadosPrincipal = await Promise.all(redes.map((red) => consultarSeguro(red, principal)));

  const filasDisponibilidad = estadosPrincipal.map((est) => {
    const yaEsSuyo = lecturasExistentes.some(
      (p) => p.red === est.red && p.usuario && normalizarHandle(p.usuario) === principal,
    );
    const textoEstado = yaEsSuyo ? 'Ya es tu cuenta actual' : textoEstadoUsuario(est.estado);
    return [nombreRed(est.red), `@${est.usuario}`, textoEstado, est.url];
  });

  const txt = [
    `USUARIO SUGERIDO PARA TODAS TUS REDES — ${nombre.toUpperCase()}`,
    '='.repeat(58),
    '',
    `Usuario principal sugerido: @${principal}`,
    dato.motivo,
    '',
    'REVISIÓN EN TUS REDES (mejor esfuerzo, confirma directo al registrar):',
    ...filasDisponibilidad.map(([red, usr, est, url]) => `- ${red}: ${usr} → ${est} (${url})`),
    '',
    'ALTERNATIVAS SI ALGUNA RED YA LO TIENE OCUPADO:',
    ...alternativas.map((a, i) => `${i + 1}. @${a}`),
    '',
  ].join('\n');

  const [archivo, miniatura] = await Promise.all([
    guardarArchivoTexto(ctx, 'usuario-sugerido.txt', txt),
    crearMiniaturaMarca(ctx, 'miniatura-usuario.png', 'Tu @usuario', `@${principal}`),
  ]);

  const vista: BloqueVista[] = [];
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  vista.push(
    {
      tipo: 'campos',
      titulo: 'Tu usuario sugerido',
      campos: [
        { etiqueta: 'Usuario principal', valor: `@${principal}`, copiable: true },
        ...alternativas.map((alt, i) => ({
          etiqueta: `Alternativa ${i + 1}`,
          valor: `@${alt}`,
          copiable: true,
        })),
      ],
    },
    {
      tipo: 'texto',
      titulo: 'Por qué te conviene este usuario',
      texto: dato.motivo,
    },
    {
      tipo: 'tabla',
      titulo: `Cómo se ve @${principal} en tus redes`,
      columnas: ['Red', 'Usuario', 'Disponibilidad', 'Enlace para verificar'],
      filas: filasDisponibilidad,
    },
    {
      tipo: 'aviso',
      tono: 'info',
      texto:
        'Las redes sociales a veces reservan nombres o bloquean consultas automáticas, por eso nunca podemos asegurar al 100% que un usuario esté libre hasta que entres a registrarlo.',
    },
  );

  await ctx.avance('Usuario sugerido listo', 1);

  return {
    titulo: 'Tu usuario sugerido',
    contenido: { principal, alternativas, motivo: dato.motivo, estados: estadosPrincipal },
    vista,
    archivos: [archivo],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica:
        'Propone un usuario parejo limpio y 2–3 alternativas, consulta `revisarUsuario`, y NUNCA afirma con certeza que un usuario esté libre (siempre dice "Parece libre" o "No se pudo confirmar").',
    },
  };
};
