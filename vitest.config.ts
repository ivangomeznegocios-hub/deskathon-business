import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    root: '.',
    environment: 'node',
    include: ['pruebas/**/*.test.ts', 'shared/**/*.test.ts', 'server/**/*.test.ts', 'web/src/**/*.test.ts', 'web/src/**/*.test.tsx'],
    testTimeout: 20_000,
    // La máquina donde se construye tiene 7 GB y varios agentes probando a la vez (el viernes 18:08 se trabó por
    // falta de memoria): un archivo de pruebas a la vez y, entre todos, máximo dos corridas juntas.
    fileParallelism: false,
    globalSetup: ['./scripts/turno-pruebas.mjs'],
  },
});
