# Diseño: Escenario 3D en Arte ASCII — *La Flor del Infierno* (v1)

## 1. Resumen de entendimiento

- **Qué se construye:** Una experiencia web artística en `ascii/` que renderiza un escenario 3D real proyectado en tiempo real a **arte ASCII 2D a color** utilizando el **conjunto ASCII imprimible completo** (95 caracteres, códigos `32..126`), con paleta infernal (carbón, carmesí, brasa, dorado incandescente) y un efecto sutil de glow/CRT.
- **Escena v1 (*Lycoris radiata · Jardín del Ocaso*):** Protagonizada por una flor heroica de *Lycoris radiata* en 3D (tallo liso verde oliva, espatas papiráceas, umbela radial, tépalos carmesí rizados y estambres largos con anteras pálido-doradas, realzada con un contorno sutil de silueta oscura `#030102` y oscurecimiento Fresnel en bordes) situada en el claro de un **jardín nocturno en bosque al ocaso**: suelo musgoso ondulado, matas instanciadas de hierba/helechos, 19 *Lycoris radiata* secundarias en penumbra, 9 troncos de árboles con dosel de hojas y haces volumétricos cálidos de atardecer (`#f29552` / `#e87a48`) filtrándose diagonalmente entre el follaje, acompañados de niebla crepuscular (`FogExp2`), motas de polvo ámbar y el poema **«Lo fatal» de Rubén Darío** revelado progresivamente hasta el 100%.
- **Interacción híbrida:** Florecimiento automático pausado (**30 segundos**) controlable con `Play / Pausa / Reiniciar`, combinado con **scroll narrativo** (rueda del mouse para avanzar o retroceder el florecimiento y el poema) y **órbita 3D libre acotada** sobre el suelo del bosque (`maxPolarAngle = 1.46`) desde un ángulo diagonal alto.
- **Para quién y por qué:** Espectadores en navegadores de escritorio, como la primera obra de un espacio modular de escenarios 3D renderizados en ASCII.
- **Requisitos no funcionales:**
  - *Rendimiento:* 60 FPS estables en navegadores modernos de escritorio (Chrome, Edge, Firefox).
  - *Escala y despliegue:* Aplicación web estática 100% cliente, sin backend ni dependencias de servidor.
  - *Seguridad y privacidad:* Sin recolección de datos, sin autenticación ni peticiones a APIs externas en tiempo de ejecución.
  - *Confiabilidad:* Manejo seguro de pérdida de contexto WebGL, redimensionamiento dinámico de ventana y acotamiento de `deltaTime` al cambiar de pestaña.
  - *Mantenibilidad:* Motor ASCII 3D desacoplado de las escenas mediante un contrato `AsciiScene` limpio para facilitar futuros escenarios.
- **No-objetivos explícitos (fuera de v1):**
  - Sin soporte ni optimización móvil/táctil.
  - Sin audio ni diseño sonoro.
  - Sin menú o selector de múltiples escenas visibles en la interfaz.
  - Sin partículas, brasas flotantes, terreno volcánico ni arquitectura de fondo.
  - Sin backend, cuentas de usuario ni persistencia remota.

---

## 2. Supuestos explícitos

1. **Idioma:** Toda la interfaz mínima y el poema están en español.
2. **Propiedad intelectual del poema:** Se utiliza «Lo fatal» (1905) de Rubén Darío (fallecido en 1916), obra de dominio público, mostrando título y crédito al autor.
3. **Convivencia de gestos de mouse:** La rueda del mouse controla el progreso del florecimiento/poema; el arrastre (`drag`) orbita la cámara 3D; el zoom queda en `Ctrl + rueda` y botones discretos `+ / -` para evitar conflictos entre scroll y zoom.
4. **Independencia del subproyecto:** `ascii/` vive como proyecto web independiente dentro del repositorio `Tests` con su propio `package.json` y configuración Vite/TypeScript.
5. **Sin framework UI:** No se incluye React ni Tailwind para mantener el bundle ligero y directo al render WebGL + overlay CSS mínimo (YAGNI).

---

## 3. Decision Log

| # | Decisión | Alternativas consideradas | Motivo |
|---|---|---|---|
| D1 | Interacción híbrida: scroll narrativo + reproducción automática + órbita 3D libre | Solo scroll, solo automático, solo reactivo por clic | Combina control narrativo del florecimiento con exploración espacial 3D |
| D2 | ASCII a color con paleta infernal (carbón, carmesí, brasa, dorado) + glow/CRT sutil | Monocromático puro, híbrido selectivo, selector de temas | Maximiza la lectura de volumen 3D y la estética infernal |
| D3 | Jardín en bosque crepuscular 3D con niebla, rayos de ocaso cálidos y contorno oscuro sutil en la flor heroica | Flor aislada en vacío negro; contorno grueso caricaturesco | Enriquece la atmósfera poética y separa nítidamente la *Lycoris* principal del jardín trasero |
| D4 | Núcleo modular con contrato `AsciiScene`, pero solo 1 escena visible en v1 | Galería multi-escena desde v1; código monolítico | Permite escalar a futuros escenarios sin introducir UI vacía (YAGNI) |
| D5 | Solo escritorio a 60 FPS (`InstancedMesh` + viento GPU), app estática 100% cliente, sin audio | Soporte móvil/táctil, mallas individuales | Mantiene ~60 FPS estables con jardín de 19 flores, bosque y dosel |
| D6 | Vite + TypeScript + Three.js + Shader GLSL con atlas de los **95 caracteres ASCII imprimibles (`32..126`)** | Canvas 2D `fillText`; motor 3D matemático sin librerías; rampa corta de ~10 símbolos | Garantiza 60 FPS en cualquier resolución de escritorio, brillo CRT real, riqueza completa del ASCII y máxima extensibilidad |
| D7 | Duración de florecimiento automático contemplativa de **30 segundos** + poema **«Lo fatal» de Rubén Darío** | Ciclo rápido (3–10 s); soneto de Quevedo | Da ritmo contemplativo al brote y sincroniza naturalmente con la lectura del poema |

---

## 4. Diseño final

### 4.1 Estructura de carpetas (`ascii/`)

```text
ascii/
├── DESIGN.md
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── main.ts                      # Punto de entrada: inicializa motor, escena, timeline y UI
    ├── style.css                    # Estilos oscuros mínimos, tipografía monoespaciada y overlay
    ├── engine/
    │   ├── types.ts                 # Contrato AsciiScene, PoemSpec, EngineOptions
    │   ├── asciiAtlas.ts            # Generador de atlas GPU con los 95 caracteres ASCII (32..126) ordenados por densidad real
    │   ├── asciiShader.ts           # Vertex & Fragment shaders GLSL (cuadrícula ASCII, paleta infernal, glow/CRT)
    │   ├── asciiEngine.ts           # Three.js renderer, offscreen target, OrbitControls, resize y manejo de errores WebGL
    │   └── timelineController.ts    # Estado único de progreso (0..1), auto-bloom 30s, scroll y suavizado
    ├── scenes/
    │   └── hellFlower/
    │       ├── bloomCurves.ts       # Funciones puras de easing y fases (0.0 -> 1.0)
    │       ├── flowerGeometry.ts    # Lycoris heroica: tallo, espatas, tépalos, estambres, contorno oscuro y rayos de ocaso
    │       ├── forestGeometry.ts    # Suelo musgoso, hierba/helechos, troncos, dosel y jardín instanciado de Lycoris
    │       ├── poem.ts              # Texto verificado de «Lo fatal» + lógica pura de revelado progresivo
    │       └── hellFlowerScene.ts   # Implementación de AsciiScene que integra bosque, jardín, flor heroica y cámara diagonal
    └── ui/
        ├── poemOverlay.ts           # Renderizado progresivo del poema carácter a carácter con cursor terminal
        └── controlsOverlay.ts       # Controles mínimos (Play/Pausa, barra de progreso, Reiniciar, Zoom +/-)
```

### 4.2 Pipeline de renderizado ASCII completo (GLSL)

1. **Atlas de los 95 caracteres ASCII (`asciiAtlas.ts`):**
   - Genera la lista completa de códigos imprimibles `32` (`' '`) a `126` (`'~'`).
   - Dibuja cada carácter en un Canvas 2D offscreen en fuente monoespaciada y calcula su **cobertura real de píxeles** (densidad de tinta).
   - Ordena los 95 caracteres estrictamente de menor densidad (`' '` = 0) a mayor densidad (`'@'`, `'M'`, `'#'`, etc., según métricas reales de la fuente).
   - Empaqueta los 95 glifos en una textura atlas de `16×6` celdas de alta resolución (`64×64` px por celda) para mantener trazos nítidos en pantallas HiDPI.
2. **Renderizado en dos pasadas (`asciiEngine.ts` + `asciiShader.ts`):**
   - **Pasada 1 (3D):** Three.js renderiza la escena 3D con iluminación realista (luz cálida interna del núcleo + luz de borde carmesí + relleno tenue oscuro) hacia un `WebGLRenderTarget`.
   - **Pasada 2 (Post-procesado ASCII):** Un quad a pantalla completa divide el viewport en celdas ASCII respetando la proporción de aspecto del glifo monoespaciado (por ejemplo, ~`8×14` px en CSS pixels, escalado por `devicePixelRatio`).
   - Por cada celda:
     - Muestrea el color del centro de la celda en la textura 3D.
     - Calcula la luminancia perceptual y la mapea al índice `0..94` dentro del atlas de 95 caracteres.
     - Mapea/refuerza el color dentro de la **paleta infernal** (negro/carbón profundo → rojo sangre → naranja brasa → dorado incandescente) preservando variación de tono por iluminación 3D.
     - Aplica un **halo/glow suave** en los tonos más incandescentes y **scanlines + viñeta CRT** muy sutiles para dar atmósfera sin restar legibilidad a los caracteres.

### 4.3 Escena 3D: *Lycoris radiata — La Flor del Infierno* (`scenes/hellFlower/`)

- **Geometría 3D procedural (`flowerGeometry.ts`):**
  - **Tallo liso verde oliva:** `createLycorisStemGeometry` sobre curva suave sin espinas, anclado en la base para oscilar naturalmente con la brisa.
  - **Espatas:** Dos brácteas papiráceas que envuelven inicialmente el racimo de capullos y se abren hacia abajo al despertar la umbela.
  - **Umbela de 6 flósculos:** Cada flósculo despliega 6 tépalos estrechos carmesí con márgenes rizados que se curvan hacia atrás mediante *morph targets*, y 6 estambres largos arqueados hacia el cielo terminados en anteras pálido-doradas.
  - **Atmósfera cinematográfica y movimiento:** Suelo musgoso ondulado, hierba/helechos instanciados, 19 *Lycoris radiata* en penumbra alrededor del claro, 9 troncos y dosel con claros por donde penetran 7 haces cálidos de atardecer desde arriba a la derecha, niebla `FogExp2(0x090508, 0.048)`, 35 motas ámbar flotantes y contorno sutil oscuro `#030102` + Fresnel exclusivamente en la flor heroica.
- **Coreografía de florecimiento (duración automática: `30.0 s`, `progress` en `0.0 → 1.0`):**
  - `0.00 – 0.22` (*Brote*): crecimiento vertical del tallo retorcido y aparición de las espinas; capullo cerrado.
  - `0.22 – 0.50` (*Despertar*): apertura de sépalos y despliegue progresivo de la capa exterior de pétalos; el núcleo comienza a encenderse.
  - `0.50 – 0.85` (*Eclosión*): apertura escalonada (staggered) de las capas intermedia e interior; la luz interna domina el centro de la flor.
  - `0.85 – 1.00` (*Plenitud*): apertura total, leve balanceo orgánico del tallo y respiración luminosa del núcleo.

### 4.4 Poema sobre la muerte y sincronización

- **Poema:** **«Lo fatal»** — *Rubén Darío (1905, dominio público)*:

> Dichoso el árbol, que es apenas sensitivo,
> y más la piedra dura porque esa ya no siente,
> pues no hay dolor más grande que el dolor de ser vivo,
> ni mayor pesadumbre que la vida consciente.
>
> Ser y no saber nada, y ser sin rumbo cierto,
> y el temor de haber sido y un futuro terror...
> Y el espanto seguro de estar mañana muerto,
> y sufrir por la vida y por la sombra y por
>
> lo que no conocemos y apenas sospechamos,
> y la carne que tienta con sus frescos racimos,
> y la tumba que aguarda con sus fúnebres ramos,
> ¡y no saber adónde vamos,
> ni de dónde venimos!...

- **Sincronización:** `progress (0.0 → 1.0)` mapea directamente al número de caracteres visibles del poema (manteniendo saltos de línea y estrofas). Un cursor monoespaciado parpadea al final del texto mientras `0 < progress < 1`; al alcanzar `1.0`, el poema queda completamente escrito y se revela suavemente la firma (*— Rubén Darío, «Lo fatal»*).
- **Disposición visual:** Panel lateral izquierdo con fondo translúcido/gradiente sutil que no bloquea el arrastre 3D del escenario (`pointer-events: none` en el texto; solo interactivos los botones de control).

### 4.5 Flujo de datos, riesgos y mitigaciones

- **Flujo unificado:**
  `Input (Auto 10s | Wheel Scroll | Botones UI)` → `TimelineController (targetProgress → displayProgress suavizado)` → `hellFlowerScene.update(dt, displayProgress)` + `PoemOverlay.render(displayProgress)`.
- **Interacción 3D independiente:** `OrbitControls` recibe eventos de arrastre sobre el canvas con damping suave, rotación libre y distancia acotada (`minDistance`, `maxDistance`) para no atravesar la flor ni perderla de vista.
- **Riesgos clave y mitigaciones:**
  1. *Nitidez del ASCII en pantallas HiDPI:* Mitigado generando el atlas a alta resolución y alineando las celdas a píxeles enteros del viewport.
  2. *Conflicto entre scroll narrativo y zoom de cámara:* Mitigado reservando rueda normal para florecimiento y `Ctrl + rueda` / botones `+ / -` para zoom.
  3. *Saltos temporales al cambiar de pestaña:* Mitigado acotando `dt <= 0.05 s`.
  4. *Contexto WebGL no disponible o perdido:* Mitigado con comprobación inicial, mensaje claro al usuario y escucha de `webglcontextlost`.

### 4.6 Estrategia de verificación

1. **Verificación estática y build:** `npx tsc --noEmit` y `npm run build` sin errores ni advertencias críticas.
2. **Pruebas unitarias (`vitest`):**
   - `asciiAtlas`: verifica que se incluyan los 95 caracteres exactos (`32..126`) ordenados monotónicamente por densidad.
   - `bloomCurves`: verifica límites en `0` y `1`, continuidad y progresión de fases.
   - `poem`: verifica que `0` produce texto vacío, `1` produce el poema íntegro y cualquier valor intermedio respeta el orden exacto de caracteres.
3. **Verificación visual e interactiva en navegador:**
   - Capturas/inspección en `0%`, `~35%`, `~70%` y `100%` de floración confirmando riqueza de caracteres ASCII, paleta infernal, ausencia de partículas y texto completo al 100%.
   - Prueba de arrastre de cámara 3D, rueda hacia adelante/atrás, pausa/reinicio y consola libre de errores.
