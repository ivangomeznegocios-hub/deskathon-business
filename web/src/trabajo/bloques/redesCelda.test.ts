import { describe, expect, it } from 'vitest';

import { redesDeCelda } from './redesCelda';

describe('redesDeCelda (ícono de la red en tablas)', () => {
  it('reconoce los nombres de redes, también varias en una celda', () => {
    expect(redesDeCelda('Instagram')).toEqual(['instagram']);
    expect(redesDeCelda('Facebook e Instagram')).toEqual(['facebook', 'instagram']);
    expect(redesDeCelda('WhatsApp Business')).toEqual(['whatsapp']);
    expect(redesDeCelda('TikTok, YouTube')).toEqual(['tiktok', 'youtube']);
  });

  it('no le pone íconos a las frases ni a lo que no es una red', () => {
    expect(redesDeCelda('Reactivarla con tu semana 1.')).toEqual([]);
    expect(redesDeCelda('Tu vitrina principal: las novias buscan ideas en Instagram.')).toEqual([]);
    expect(redesDeCelda('Parece libre')).toEqual([]);
    expect(redesDeCelda('Instagram y algo más')).toEqual([]);
    expect(redesDeCelda('')).toEqual([]);
  });
});
