/**
 * CARRIL C: este archivo es tuyo. Conserva la firma: la usan los carriles D (dominios) y F.
 * Consulta pública (RDAP/DNS). Nunca digas "libre" con certeza: "parece_libre".
 *
 * Cómo consulta:
 *  - .mx (y .com.mx, .org.mx…): WHOIS público de NIC México (whois.mx), que además dice a nombre de quién está.
 *  - Lo demás (.com, .net, .org, .shop…): RDAP del registro oficial (lista de IANA).
 *  - Si eso no contesta: DNS (si el dominio tiene servidores de nombres, está ocupado).
 * Nunca lanza. Si nada contesta: 'no_pude_confirmar'.
 */
import { Resolver } from 'node:dns/promises';
import { connect } from 'node:net';
import { traerJson } from './red';

export interface EstadoDominio {
  dominio: string;
  estado: 'ocupado' | 'parece_libre' | 'no_pude_confirmar';
  /** Dónde se consultó, para la evidencia. */
  fuenteUrl: string | null;
  consultadoEn: string;
  /** Cómo se supo (opcional). */
  como?: 'rdap' | 'whois' | 'dns' | null;
  /** Empresa con la que está registrado, si se supo. */
  registrador?: string | null;
  /** A nombre de quién aparece, si el registro lo muestra (en .mx suele mostrarlo). */
  titular?: string | null;
  /** Fechas (AAAA-MM-DD) si se supieron. */
  creado?: string | null;
  vence?: string | null;
}

/* ───────────── Limpieza ───────────── */

const SEGUNDO_NIVEL = new Set([
  'com.mx', 'org.mx', 'net.mx', 'edu.mx', 'gob.mx', 'mil.mx', 'co.uk', 'org.uk', 'com.ar', 'com.co', 'com.br', 'com.pe', 'com.ve',
  'com.ec', 'com.gt', 'com.sv', 'com.do', 'com.uy', 'com.py', 'com.bo', 'co.cr', 'com.pa', 'com.ni', 'com.hn', 'com.cu', 'com.es', 'com.au',
]);

/** "https://www.Dulce-Lupita.com.mx/menu" → "dulce-lupita.com.mx". null si no parece dominio. */
export function limpiarDominio(entrada: string): string | null {
  let t = entrada.trim().toLowerCase();
  if (!t) return null;
  if (!/^[a-z]+:\/\//.test(t)) t = `http://${t}`;
  try {
    const host = new URL(t).hostname.replace(/^www\./, '').replace(/\.$/, '');
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) return null;
    if (host.split('.').some((p) => !p || p.startsWith('-') || p.endsWith('-') || p.length > 63)) return null;
    return host;
  } catch {
    return null;
  }
}

/** Dominio registrable de un host o dirección: "tienda.dulcelupita.com.mx" → "dulcelupita.com.mx". */
export function dominioRegistrable(entrada: string): string | null {
  const host = limpiarDominio(entrada);
  if (!host) return null;
  const partes = host.split('.');
  if (partes.length <= 2) return host;
  const dos = partes.slice(-2).join('.');
  return SEGUNDO_NIVEL.has(dos) ? partes.slice(-3).join('.') : dos;
}

function sufijo(dominio: string): string {
  const partes = dominio.split('.');
  const dos = partes.slice(-2).join('.');
  return SEGUNDO_NIVEL.has(dos) ? dos : partes[partes.length - 1];
}

/* ───────────── WHOIS de NIC México ───────────── */

function whois(servidor: string, consulta: string, tiempoMs = 8_000): Promise<string | null> {
  return new Promise((resolver) => {
    let datos = '';
    let listo = false;
    const fin = (v: string | null) => {
      if (listo) return;
      listo = true;
      resolver(v);
    };
    try {
      const s = connect(43, servidor, () => s.write(`${consulta}\r\n`));
      s.setTimeout(tiempoMs, () => {
        s.destroy();
        fin(datos || null);
      });
      s.on('data', (c) => {
        datos += c.toString('latin1');
        if (datos.length > 64_000) s.destroy();
      });
      s.on('end', () => fin(datos));
      s.on('close', () => fin(datos || null));
      s.on('error', () => fin(null));
    } catch {
      fin(null);
    }
  });
}

export function interpretarWhoisMx(texto: string): Pick<EstadoDominio, 'estado' | 'registrador' | 'titular' | 'creado' | 'vence'> {
  if (/No_Se_Encontro_El_Objeto|Object_Not_Found/i.test(texto)) return { estado: 'parece_libre' };
  if (!/Domain Name:/i.test(texto)) return { estado: 'no_pude_confirmar' };
  const campo = (re: RegExp) => re.exec(texto)?.[1]?.trim() || null;
  const titular = /Registrant:\s*\r?\n\s*Name:\s*([^\r\n]+)/i.exec(texto)?.[1]?.trim() || null;
  return {
    estado: 'ocupado',
    registrador: campo(/Registrar:\s*([^\r\n]+)/i),
    titular,
    creado: campo(/Created On:\s*([0-9-]+)/i),
    vence: campo(/Expiration Date:\s*([0-9-]+)/i),
  };
}

/* ───────────── RDAP ───────────── */

let arranque: Promise<Map<string, string> | null> | null = null;

function servidoresRdap(): Promise<Map<string, string> | null> {
  arranque ??= (async () => {
    const r = await traerJson<{ services: [string[], string[]][] }>('https://data.iana.org/rdap/dns.json', { tiempoMs: 8_000 });
    if (!r?.dato?.services) {
      arranque = null;
      return null;
    }
    const mapa = new Map<string, string>();
    for (const [tlds, urls] of r.dato.services) {
      const base = urls.find((u) => u.startsWith('https://')) ?? urls[0];
      if (base) for (const t of tlds) mapa.set(t.toLowerCase(), base.endsWith('/') ? base : `${base}/`);
    }
    return mapa;
  })();
  return arranque;
}

interface RdapDominio {
  events?: { eventAction?: string; eventDate?: string }[];
  entities?: { roles?: string[]; vcardArray?: [string, [string, unknown, string, string][]] }[];
}

export function interpretarRdap(dato: RdapDominio | null): Pick<EstadoDominio, 'registrador' | 'titular' | 'creado' | 'vence'> {
  const evento = (accion: string) => dato?.events?.find((e) => e.eventAction === accion)?.eventDate?.slice(0, 10) ?? null;
  const nombre = (rol: string) => {
    const e = dato?.entities?.find((x) => x.roles?.includes(rol));
    const fn = e?.vcardArray?.[1]?.find((v) => v[0] === 'fn');
    const valor = fn?.[3];
    return typeof valor === 'string' && valor.trim() && !/redacted|privacy|withheld|not disclosed/i.test(valor) ? valor.trim() : null;
  };
  return { registrador: nombre('registrar'), titular: nombre('registrant'), creado: evento('registration'), vence: evento('expiration') };
}

/* ───────────── DNS ───────────── */

async function porDns(dominio: string): Promise<'ocupado' | 'parece_libre' | null> {
  const r = new Resolver({ timeout: 3_000, tries: 2 });
  try {
    const ns = await r.resolveNs(dominio);
    return ns.length > 0 ? 'ocupado' : null;
  } catch (e) {
    const codigo = (e as { code?: string }).code;
    if (codigo === 'ENOTFOUND') return 'parece_libre';
    if (codigo === 'ENODATA') {
      // Existe algo con ese nombre pero sin servidores de nombres propios.
      try {
        const a = await r.resolve4(dominio);
        return a.length > 0 ? 'ocupado' : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/* ───────────── Consulta ───────────── */

export async function revisarDominio(dominio: string): Promise<EstadoDominio> {
  const consultadoEn = new Date().toISOString();
  const limpio = limpiarDominio(dominio);
  if (!limpio) return { dominio: dominio.trim().toLowerCase(), estado: 'no_pude_confirmar', fuenteUrl: null, consultadoEn, como: null };
  const d = dominioRegistrable(limpio) ?? limpio;
  const tld = d.split('.').pop() as string;

  try {
    if (tld === 'mx') {
      const texto = await whois('whois.mx', d);
      if (texto) {
        const w = interpretarWhoisMx(texto);
        if (w.estado !== 'no_pude_confirmar') return { dominio: d, fuenteUrl: null, consultadoEn, como: 'whois', ...w };
      }
    } else {
      const servidores = await servidoresRdap();
      const base = servidores?.get(sufijo(d)) ?? servidores?.get(tld) ?? null;
      const url = base ? `${base}domain/${d}` : `https://rdap.org/domain/${d}`;
      const r = await traerJson<RdapDominio>(url, { tiempoMs: 8_000, maxBytes: 600_000 });
      if (r && r.estado === 200 && r.dato) return { dominio: d, estado: 'ocupado', fuenteUrl: url, consultadoEn, como: 'rdap', ...interpretarRdap(r.dato) };
      if (r && r.estado === 404) return { dominio: d, estado: 'parece_libre', fuenteUrl: url, consultadoEn, como: 'rdap' };
    }
  } catch {
    /* sigue con DNS */
  }

  const dns = await porDns(d).catch(() => null);
  if (dns) return { dominio: d, estado: dns, fuenteUrl: null, consultadoEn, como: 'dns' };
  return { dominio: d, estado: 'no_pude_confirmar', fuenteUrl: null, consultadoEn, como: null };
}
