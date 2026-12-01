# Spaces — Escenario 01: La Flor del Infierno

Espacio web experimental que renderiza un escenario 3D en tiempo real proyectado a arte **ASCII 2D a color** usando el conjunto imprimible completo de **95 caracteres ASCII (`32..126`)**, con paleta infernal y efecto sutil CRT/glow.

## Escenario 01: *La Flor del Infierno*

Una flor infernal procedural (tallo retorcido con espinas, sépalos, tres capas de pétalos y núcleo incandescente) que florece de forma pausada (~10 segundos) mientras revela progresivamente el poema sobre la muerte **«Lo fatal» (1905) de Rubén Darío**.

## Controles

- **Arrastrar con el mouse:** Orbitar libremente alrededor de la flor en 3D.
- **Rueda del mouse:** Avanzar o retroceder manualmente el florecimiento y el poema.
- **Ctrl + rueda** o botones **`+` / `-`:** Zoom de cámara.
- **Espacio:** Pausar / reanudar la reproducción automática.
- **`R`:** Reiniciar el florecimiento desde `0%`.

## Desarrollo

```bash
npm install
npm run dev
npm test
npm run build
```
