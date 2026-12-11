/**
 * Generación opcional de fotografías de ambientación con IA (carril E).
 * Controlado por `IMAGENES_IA`:
 *   - 'off' (por defecto): apagado, devuelve null de inmediato.
 *   - 'gratis': generador gratuito sin llave (Pollinations), tope 20 s.
 *   - 'gemini': Imagen 3 con `GEMINI_API_KEY`, tope 20 s.
 *
 * Ante cualquier falla o tiempo agotado devuelve `null` para que quien llama siga
 * con plantilla, foto real del dueño o paquete de arte. Nunca inventa productos reales.
 */
import type { FormatoImagen } from '../tipos';

const TAMANOS_IA: Record<FormatoImagen, { ancho: number; alto: number; aspecto: string }> = {
  cuadrado: { ancho: 1024, alto: 1024, aspecto: '1:1' },
  vertical: { ancho: 896, alto: 1120, aspecto: '3:4' },
  historia: { ancho: 768, alto: 1344, aspecto: '9:16' },
  horizontal: { ancho: 1152, alto: 608, aspecto: '16:9' },
  portada: { ancho: 1280, alto: 512, aspecto: '16:9' },
};

const TIEMPO_MAX_MS = 20_000;

function prepararDescripcion(descripcion: string): string {
  const base = descripcion.replace(/\s+/g, ' ').trim().slice(0, 260);
  return `${base}. Ambient editorial backdrop photography, warm natural light, clean composition, no text, no letters, no watermark, no logos, no recognizable faces.`;
}

async function generarGratis(descripcion: string, formato: FormatoImagen): Promise<{ bytes: Uint8Array; mime: string } | null> {
  const { ancho, alto } = TAMANOS_IA[formato] ?? TAMANOS_IA.cuadrado;
  const texto = encodeURIComponent(prepararDescripcion(descripcion));
  const url = `https://image.pollinations.ai/prompt/${texto}?width=${ancho}&height=${alto}&nologo=true&enhance=false`;

  try {
    const resp = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(TIEMPO_MAX_MS),
      headers: { Accept: 'image/jpeg,image/png,image/webp,*/*' },
    });
    if (!resp.ok) return null;
    const mime = (resp.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (!/^image\/(jpeg|jpg|png|webp)$/.test(mime)) return null;
    const bytes = new Uint8Array(await resp.arrayBuffer());
    if (bytes.byteLength < 1024) return null;
    return { bytes, mime: mime === 'image/jpg' ? 'image/jpeg' : mime };
  } catch {
    return null;
  }
}

async function generarGemini(descripcion: string, formato: FormatoImagen): Promise<{ bytes: Uint8Array; mime: string } | null> {
  const llave = process.env.GEMINI_API_KEY?.trim();
  if (!llave) return null;
  const { aspecto } = TAMANOS_IA[formato] ?? TAMANOS_IA.cuadrado;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(llave)}`;

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      signal: AbortSignal.timeout(TIEMPO_MAX_MS),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instances: [{ prompt: prepararDescripcion(descripcion) }],
        parameters: { sampleCount: 1, aspectRatio: aspecto, outputOptions: { mimeType: 'image/jpeg' } },
      }),
    });
    if (!resp.ok) return null;
    const datos = (await resp.json()) as {
      predictions?: { bytesBase64Encoded?: string; mimeType?: string }[];
    };
    const primera = datos.predictions?.[0];
    if (!primera?.bytesBase64Encoded) return null;
    const bytes = new Uint8Array(Buffer.from(primera.bytesBase64Encoded, 'base64'));
    if (bytes.byteLength < 1024) return null;
    return { bytes, mime: primera.mimeType ?? 'image/jpeg' };
  } catch {
    return null;
  }
}

export async function generarFotoIA(p: {
  descripcion: string;
  formato: FormatoImagen;
}): Promise<{ bytes: Uint8Array; mime: string } | null> {
  const modo = (process.env.IMAGENES_IA ?? 'off').trim().toLowerCase();
  if (!p.descripcion?.trim() || modo === 'off' || modo === '0' || modo === 'false') {
    return null;
  }
  if (modo === 'gratis') {
    return generarGratis(p.descripcion, p.formato);
  }
  if (modo === 'gemini') {
    return generarGemini(p.descripcion, p.formato);
  }
  return null;
}
