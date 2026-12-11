import { describe, expect, it } from 'vitest';
import { calendarioRevision, doblarLinea, escaparIcs, primeraRevision } from './ics';

describe('revisión mensual (.ics)', () => {
  it('escapa comas, puntos y coma, diagonales y saltos', () => {
    expect(escaparIcs('Hola, tú; ve\\aquí\nya')).toBe('Hola\\, tú\\; ve\\\\aquí\\nya');
  });

  it('corta líneas largas sin pasar de 75 bytes ni partir acentos', () => {
    const doblada = doblarLinea(`DESCRIPTION:${'ñ'.repeat(80)}`);
    const lineas = doblada.split('\r\n');
    expect(lineas.length).toBeGreaterThan(1);
    for (const l of lineas) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(lineas.slice(1).every((l) => l.startsWith(' '))).toBe(true);
    expect(lineas.map((l, i) => (i === 0 ? l : l.slice(1))).join('')).toBe(`DESCRIPTION:${'ñ'.repeat(80)}`);
  });

  it('agenda el mes siguiente a las 10:00 y evita fines de semana', () => {
    const d = primeraRevision(new Date(2026, 11, 11, 15, 0));
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2027, 0, 11, 10]);
    // 31 de enero → febrero no tiene 31: último día (28 feb 2027 es domingo → lunes 1 de marzo).
    const corta = primeraRevision(new Date(2027, 0, 31, 9, 0));
    expect([corta.getMonth(), corta.getDate()]).toEqual([2, 1]);
  });

  it('arma un calendario válido con recordatorio y sin datos privados', () => {
    const ics = calendarioRevision({ negocio: 'Dulce Lupita', hoy: new Date(Date.UTC(2026, 11, 11, 15, 0)), unico: 'abc' });
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('RRULE:FREQ=MONTHLY;COUNT=12');
    expect(ics).toContain('UID:abc@deskant');
    expect(ics).toContain('SUMMARY:Revisión mensual de Dulce Lupita con DeskANT');
    expect(ics).toContain('TRIGGER:-PT30M');
    expect(ics).not.toMatch(/\r\n(?! )[^\r]{76,}/);
    expect(ics).not.toContain('URL:');
  });

  it('en la web publicada trae la liga privada para volver al negocio (H-31)', () => {
    const liga = 'https://deskant.example/?n=abc123';
    const ics = calendarioRevision({ negocio: 'Dulce Lupita', hoy: new Date(Date.UTC(2026, 11, 11, 15, 0)), unico: 'abc', direccion: liga });
    expect(ics).toContain(`URL:${liga}`);
    expect(ics.replace(/\r\n /g, '')).toContain(`liga privada\\, no la compartas): ${liga}`);
    expect(ics).not.toMatch(/\r\n(?! )[^\r]{76,}/);
  });
});
