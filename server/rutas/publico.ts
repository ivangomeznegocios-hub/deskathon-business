/**
 * CARRIL D: este archivo es tuyo. Sitios públicos del negocio:
 *   GET /s/borrador/:entregableId   borrador privado de la landing (vista previa)
 *   GET /s/:slug                    landing publicada (solo con la confirmación final del dueño)
 *   GET /l/borrador/:entregableId   borrador de la liga única
 *   GET /l/:slug                    liga única publicada
 * La app monta este enrutador en la raíz. No cambies el nombre de la exportación.
 */
import { Hono } from 'hono';

export const rutasPublicas = new Hono();
