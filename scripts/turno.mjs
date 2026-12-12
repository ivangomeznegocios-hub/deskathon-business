/**
 * Turnos entre agentes para las tareas pesadas (revisar tipos, correr pruebas).
 *
 * La máquina donde se construye tiene 7 GB y varios agentes trabajando a la vez: si todos revisan tipos o
 * corren pruebas al mismo tiempo, se queda sin memoria y se traba (pasó el viernes a las 18:08).
 *
 *   const turno = await tomarTurno('tipos', 1);   // espera a que haya lugar
 *   ...trabajo pesado...
 *   turno.soltar();
 *
 * Nunca bloquea para siempre: si pasa `esperaMs` sigue sin turno (`conTurno: false`), y un turno que lleva más
 * de `caducaMs` se da por abandonado (su dueño murió sin soltarlo). `SIN_TURNOS=1` lo apaga.
 */
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(process.cwd(), 'tmp', 'turnos');
const SIN_TURNO = { conTurno: false, soltar() {} };

export async function tomarTurno(nombre, cupo, { esperaMs = 90_000, caducaMs = 5 * 60_000 } = {}) {
  if (process.env.SIN_TURNOS === '1') return SIN_TURNO;
  try {
    mkdirSync(RAIZ, { recursive: true });
  } catch {
    return SIN_TURNO;
  }
  const hasta = Date.now() + esperaMs;
  for (;;) {
    for (let i = 1; i <= cupo; i++) {
      const lugar = join(RAIZ, `${nombre}-${i}`);
      try {
        mkdirSync(lugar); // crear la carpeta es atómico: solo uno lo logra
      } catch {
        try {
          if (Date.now() - statSync(lugar).mtimeMs <= caducaMs) continue; // ocupado de verdad
          rmSync(lugar, { recursive: true, force: true });
          mkdirSync(lugar);
        } catch {
          continue; // otro se lo llevó primero
        }
      }
      let suelto = false;
      const soltar = () => {
        if (suelto) return;
        suelto = true;
        try {
          rmSync(lugar, { recursive: true, force: true });
        } catch {
          /* ya no estaba */
        }
      };
      process.once('exit', soltar);
      return { conTurno: true, soltar };
    }
    if (Date.now() >= hasta) return SIN_TURNO;
    await new Promise((listo) => setTimeout(listo, 1500 + Math.random() * 1000));
  }
}
