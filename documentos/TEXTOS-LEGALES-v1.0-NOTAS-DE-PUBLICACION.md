# Textos legales v1.0 — notas de publicación (26-oct-2026)

El Product Lead aprobó los textos el 26 de octubre y confirmó que los servidores del hosting están en **Massachusetts, Estados Unidos**. Los textos publicables viven en `web/src/pages/LegalPages.tsx` (rutas `/privacidad` y `/terminos`) y en el aviso del pie (`web/src/components/Layout.tsx`). Parten de `BORRADORES-LEGALES-OPERADOR-LEGISLATIVO-v0.2.md`, que queda como borrador histórico.

## Qué cambió frente a la v0.2
| Punto | v0.2 | v1.0 |
| --- | --- | --- |
| Marcas `[[…]]` y avisos de borrador | Presentes | Quitadas; una prueba de la web falla si reaparece «Por definir», «Borrador» o `[[` |
| País del hosting | `[[ubicación pendiente]]` | «Massachusetts, Estados Unidos» (informado por el Product Lead el 26-oct) |
| Transmisión internacional | Apoyada en la lista de países de la SIC (Circular Externa 005/2017, vigencia sin verificar) y en los términos del proveedor | Se apoya **solo en los términos de tratamiento de datos del proveedor**. **Se omitió la cita a la SIC** porque su vigencia no está verificada; si el Product Lead la confirma, puede volver a añadirse |
| CDN | Mencionada con reservas | No se menciona: sigue sin saberse si el sitio pasa por una (H-48) |
| Retención de copias y de registros del proveedor | `[[verificar]]` | Dicho en general: el proveedor guarda registros «según su política» y las copias pueden conservar una IP ya anonimizada; **no se promete un plazo** que no se ha verificado |
| Plazos de consultas y reclamos | `[[10]]` y `[[15]]` sin verificar | «Diez días hábiles para consultas y quince para reclamos» (Ley 1581 de 2012). **Cifras de memoria del redactor: confirmar con el texto oficial de los arts. 14 y 15** |
| Cédula del titular | No publicada | No publicada |
| Noticias | No decía nada | C.5 aclara que las noticias son enlaces a titulares de medios con RSS público y que solo se guardan fuente, fecha, titular y enlace |
| Aviso del pie | «No guardamos datos personales tuyos» | Dice que se trata la IP, que se borra a los 30 días, que no hay cookies ni analítica y que seguir usando el sitio es autorizar el tratamiento (el texto anterior era inexacto: la IP sí se guarda 30 días) |

## Lo que sigue sin verificar (y no está en el texto público como afirmación)
- Retención real de las copias del plan y de los registros de acceso de Hostinger.
- Si el sitio pasa por una CDN y dónde.
- Acuerdo de tratamiento de datos de Hostinger.
- Vigencia de EE. UU. en la lista de la SIC (no se cita).
- Artículos de la Ley 1581 citados de memoria: art. 10 literal b (datos de naturaleza pública), arts. 14 y 15 (plazos).

## Antes de desplegar
Publicar estos textos es una decisión pública del Product Lead: el cambio queda en `servidor/public` y llega a producción solo con `git push origin main:deploy`.
