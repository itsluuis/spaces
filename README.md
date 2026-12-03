# Spaces — Escenario 01: La Flor del Infierno

Espacio web experimental que renderiza un escenario 3D en tiempo real proyectado a arte **ASCII 2D a color** usando el conjunto imprimible completo de **95 caracteres ASCII (`32..126`)**, con paleta infernal y efecto sutil CRT/glow.

## Escenario 01: *Lycoris radiata — La Flor del Infierno*

Una *Lycoris radiata* (lirio araña rojo) 3D procedural (tallo liso verde oliva, brácteas de espata, umbela de 6 flósculos con tépalos rizados carmesí y largos estambres arqueados con anteras doradas) acompañada de haces tenues de luz blanca detrás de la flor, motas sutiles de polvo y vaivén suave de viento. Florece de forma pausada (~10 segundos) mientras revela progresivamente el poema sobre la muerte **«Lo fatal» (1905) de Rubén Darío**.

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

## Despliegue en GitHub Pages

El proyecto se compila y despliega automáticamente en GitHub Pages mediante GitHub Actions (`.github/workflows/deploy.yml`) en cada `push` a `main` o manualmente con `workflow_dispatch`.

En el repositorio de GitHub, asegúrate de configurar `Settings -> Pages -> Source: GitHub Actions`. La configuración `base: './'` en `vite.config.ts` y `public/.nojekyll` permiten servir el contenido compilado de `dist/` tanto en el subdirectorio `/spaces/` como en la raíz.
