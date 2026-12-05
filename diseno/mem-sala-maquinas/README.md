# Sala de máquinas · arte para MEM Monitor

**Fecha:** 5 de diciembre de 2026. **Estado:** imagen preparada para integración. Rostro ajustado usando la fotografía original IMG_1216.jpeg; smoking, mohawk, pose de trapeado y veladura ligera conservados. Falta la integración HTML/CSS y su revisión en la página.

## Entrega vigente

Los tres WebP de esta carpeta contienen la versión actual del retrato. Sustituyen las variantes anteriores de la misma rama. La foto original de referencia se utilizó para la edición y no se incorpora al repositorio.

| Archivo | Dimensiones | Uso |
|---|---:|---|
| sala-maquinas-jazz-2172.webp | 2172 × 724 | Máster web |
| sala-maquinas-jazz-1600.webp | 1600 × 533 | Escritorio |
| sala-maquinas-jazz-800.webp | 800 × 267 | Móvil y pantallas pequeñas |
| prompt-retrato.txt | — | Ajuste final con la fotografía real |
| prompt.txt, prompt-edarji.txt, prompt-veladura.txt | — | Trazabilidad de las ediciones anteriores |

Las versiones WebP conservan la composición íntegra; solo cambian tamaño y compresión. El fondo del archivo es opaco. La transparencia solicitada es una veladura artística ligera sobre el personaje.

## Dirección visual

Interior de una sala de máquinas azul, con ladrillo envejecido, acero, cristal y generadores en perspectiva. A la derecha hay contrabajo, sax, batería, piano y atriles bajo luz ámbar. Edarji aparece pequeño, a la izquierda del centro, de smoking marfil con mohawk y trapeador.

La escena complementa la fachada y la orquesta del mural existente. Es una composición conceptual generada; no documenta una central identificada ni representa datos del mercado.

Lalo eligió el interior y pidió incorporar el personaje, afinar el parecido y aplicar la transparencia ligera. Esos ajustes están realizados con la referencia fotográfica recuperada. La revisión en página debe comprobar encuadre, tamaño y lectura del conjunto.

## Siguiente paso para Claude

**Puede comenzar la integración con estos archivos. La espera por una nueva fotografía de referencia quedó resuelta.**

1. Copiar las variantes de 800 y 1600 px a una carpeta publicada, por ejemplo `assets/`. La carpeta `diseno/` es de entrega y el workflow actual no la publica.
2. Referenciar esas variantes desde la página elegida usando `srcset`, dimensiones explícitas y carga diferida si la imagen queda en la parte inferior.
3. Usar **una sola instancia**, preferentemente como cierre secundario después de las herramientas de consulta y antes del pie. Si se utiliza en cabecera, retirarla del cierre.
4. Mantener la relación panorámica 3:1. Los instrumentos están a la derecha y Edarji a la izquierda del centro; evitar un recorte que elimine alguno.
5. Mantener negro/grafito y superficies opacas en mapa, curvas, tablas y leyendas. Aplicar estilos específicos a esta página.
6. Revisar escritorio y móvil, sin aumentar la altura del encabezado del mapa ni desplazar sus controles hacia abajo.

Fusionar únicamente la entrega de arte no añade una referencia HTML ni hace visible la imagen en el sitio. Entregar la integración con una captura de escritorio y otra de móvil; el brief funcional está en `REVISION-MAPA.md`.
