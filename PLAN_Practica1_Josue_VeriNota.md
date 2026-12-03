# PLAN — Práctica 1: VeriNota, analizador inteligente de noticias

> Instrucciones para Claude Code: este archivo es la especificación completa del proyecto de **Josué**. Sigue las fases en orden, marca cada checklist al terminar y pide confirmación antes de desplegar. Todo el texto visible de la app va en español (México). Es un proyecto **individual e independiente**: repo propio, cuenta de GitHub propia y cuenta de Vercel propia.

---

## 0. Resumen

**VeriNota** es una web que recibe el texto de una noticia y la clasifica en una de tres categorías:

- **Posiblemente confiable**
- **Posiblemente falsa**
- **Información que requiere verificación**

Muestra una explicación con dos partes: las **palabras del texto que más influyeron** en la decisión del modelo y los **indicadores de redacción** que se detectaron.

El modelo es una red neuronal **con capa de Embedding**, entrenada con noticias en español y ejecutada en el navegador con **TensorFlow.js** dentro de un **Web Worker**, para que la interfaz nunca se congele. Se despliega en **Vercel**.

Objetivo académico (Tema 4): integración del modelo (4.1), optimización del rendimiento (4.2), pruebas y depuración (4.3) y despliegue en la nube (4.4).

---

## 1. Stack y decisiones

| Decisión | Elección | Motivo |
|---|---|---|
| Frontend | HTML + CSS + JavaScript vanilla (ES modules) | Lo pide la práctica |
| Modelo | Embedding → GlobalAveragePooling1D → Dense → Dense(sigmoid) | Aprende el significado de las palabras, no solo cuenta frecuencias |
| Entrenamiento | Node.js con `@tensorflow/tfjs` (JS puro) | El mismo tokenizador sirve para entrenar y para predecir |
| Inferencia | TF.js dentro de un **Web Worker** | La UI no se bloquea mientras el modelo trabaja |
| Explicabilidad | Oclusión: quitar cada palabra y medir cuánto cambia la predicción | Muestra qué palabras empujaron hacia "falsa" o "confiable" |
| Dataset | Spanish Fake News Corpus (Posadas-Durán et al.) | Noticias en español etiquetadas True/Fake |
| Historial | `localStorage` (últimas 15), exportable a JSON | Persistente sin backend |
| Tema | Claro / oscuro con toggle, recordado en `localStorage` | Mejor experiencia |
| Pruebas | `node:test` | Nativo, sin dependencias |
| Deploy | Vercel (estático) | URL pública gratuita |

**No usar** la capa `TextVectorization` de Keras porque no existe en TF.js. El tokenizador se programa en un módulo JS compartido.

---

## 2. Estructura del proyecto

```
verinota/
├── public/
│   ├── index.html
│   ├── css/styles.css
│   ├── js/
│   │   ├── main.js              ← router, UI, eventos
│   │   ├── tokenizer.js         ← COMPARTIDO con el entrenamiento
│   │   ├── worker.js            ← Web Worker: carga el modelo, predice, explica
│   │   ├── ai-client.js         ← habla con el worker por postMessage (promesas + caché)
│   │   ├── indicators.js        ← indicadores de redacción
│   │   ├── decision.js          ← combina modelo + indicadores → 3 categorías
│   │   ├── input-check.js       ← validación de entrada
│   │   ├── history.js           ← localStorage + exportar JSON
│   │   └── theme.js             ← modo claro/oscuro
│   ├── model/
│   │   ├── model.json
│   │   ├── weights.bin
│   │   └── tokenizer.json       ← word_index + metadatos + métricas
│   └── icons/                   ← SVG
├── training/
│   ├── data/                    ← corpus (no se despliega)
│   ├── train.mjs
│   └── report.json              ← métricas
├── tests/
│   ├── tokenizer.test.mjs
│   ├── input-check.test.mjs
│   ├── decision.test.mjs
│   └── muestras/                ← textos de prueba
├── docs/
│   ├── BITACORA_PRUEBAS.md
│   └── capturas/
├── package.json
├── vercel.json
├── .gitignore
└── README.md
```

---

## 3. FASE 1 — Modelo

### 3.1 Dataset
- Repo: `https://github.com/jpposadas/FakeNewsCorpusSpanish` (archivos `.xlsx` de train, development y test; **verificar los nombres reales**).
- Columnas esperadas: `Category` (True/Fake), `Topic`, `Source`, `Headline`, `Text`, `Link`. **Verificarlas al abrir el archivo.**
- Leer con el paquete `xlsx`. Texto de entrada: `Headline + ". " + Text`. Etiqueta: Fake → 1, True → 0.
- Si no hay development, separar el 15 % de train con semilla fija.

### 3.2 Tokenizador (`public/js/tokenizer.js`)
ES module puro, sin DOM, que se importa desde Node y desde el worker.

```js
export function clean(text)                  // minúsculas, quitar URLs, correos, HTML, emojis,
                                             // dígitos→"<num>", signos→espacio; conservar acentos y ñ
export function toWords(text)                // clean + split
export function fitWordIndex(docs, maxWords = 4000)  // palabras más frecuentes → {palabra: id}
                                             // id 0 = padding, id 1 = <OOV>
export function encode(words, wordIndex, maxLen = 300)  // → Int32Array(maxLen) con padding al final
```

- Aquí **no** se quitan stopwords: el embedding aprende solo qué palabras importan.
- `maxLen = 300` tokens; textos más largos se truncan (lo que importa suele estar al inicio).

### 3.3 Arquitectura
```
Input(300) → Embedding(4000, 24) → GlobalAveragePooling1D → Dense(16, relu) → Dropout(0.3) → Dense(1, sigmoid)
```
- `adam` (lr 0.002), `binaryCrossentropy`, `accuracy`. Hasta 40 épocas, batch de 32, early stopping manual por `val_loss` con paciencia de 5, restaurando los mejores pesos.
- Tamaño aproximado: 4000 × 24 × 4 bytes ≈ 385 KB.

### 3.4 Entrenar y exportar (`training/train.mjs`)
1. Construir el `wordIndex` **solo con train**, codificar y entrenar.
2. Evaluar en test: accuracy, precision, recall, F1 y matriz de confusión → `training/report.json` y consola.
3. Exportar con `tf.io.withSaveHandler` a `public/model/model.json` + `weights.bin`.
4. Exportar `public/model/tokenizer.json` con `{ version, wordIndex, maxLen, maxWords, fecha, metricas }`.
5. Script en `package.json`: `"train": "node training/train.mjs"`.

**Meta:** accuracy en test de 0.75 o más. Si no se alcanza, probar en este orden: Embedding de 32, maxLen de 400 o 6000 palabras. Documentar el resultado real.

### Checklist fase 1
- [x] Dataset descargado y columnas verificadas
- [x] `tokenizer.js` con pruebas en verde
- [x] Modelo entrenado, `report.json` generado (meta de 0.75 no alcanzada: 0.638 en test, ver bitácora)
- [x] El modelo carga con `tf.loadLayersModel` dentro del worker

---

## 4. FASE 2 — Interfaz y módulos

Diseño con **barra lateral** en escritorio y **barra inferior de pestañas** en celular. Router por hash: `#inicio`, `#analizar`, `#historial`, `#acerca`.

| Módulo | Contenido |
|---|---|
| **Inicio** | Nombre y logo SVG de VeriNota, una frase de qué hace, tres tarjetas con las categorías, una sección "¿Cómo funciona?" en 3 pasos y el botón "Analizar una noticia" |
| **Análisis** | Campo opcional para el título, `<textarea>` para el cuerpo, contador de palabras con barra de progreso hacia el mínimo recomendado, botones "Analizar", "Limpiar" y "Pegar ejemplo" (menú: real / falsa / incompleta) y el estado del modelo (cargando / listo / error) |
| **Inteligencia artificial** | Worker + `ai-client.js` + `decision.js` (lógica, no es una pantalla) |
| **Resultados** | Tarjeta con categoría, ícono y color, medidor semicircular con la probabilidad de "falsa", nivel de confianza (alta/media/baja), **el texto resaltado** con las palabras influyentes (rojo = empuja a falsa, verde = empuja a confiable), la lista de indicadores detectados, el tiempo de análisis y el botón "Copiar resultado" |
| **Historial** | Últimas 15 consultas como tarjetas (fecha, extracto, categoría y %), filtro por categoría, botones "Ver de nuevo", "Exportar JSON" y "Borrar todo" con confirmación dentro de la página (no `confirm()`) |
| **Acerca de** | Arquitectura del modelo (diagrama simple en SVG), dataset, métricas reales leídas de `tokenizer.json`, cómo se genera la explicación, limitaciones, tecnologías y autor (Josué, ITGAM, materia DWB-2502) |

### Decisión en 3 categorías (`decision.js`)
```
p       = probabilidad del modelo (1 = falsa)
riesgo  = indicadores de redacción normalizados 0–1
score   = 0.8 * p + 0.2 * riesgo

score ≥ 0.62        → Posiblemente falsa
score ≤ 0.38        → Posiblemente confiable
en medio            → Requiere verificación
menos de 50 palabras → siempre "Requiere verificación" + aviso
Confianza: |score − 0.5| > 0.3 alta, > 0.15 media, y si no, baja
```
Los umbrales van como constantes exportadas para ajustarlos en las pruebas.

### Explicación
**A) Palabras influyentes (oclusión, dentro del worker):**
1. Tomar las 40 palabras únicas más frecuentes del texto, ya codificadas.
2. Para cada una, reemplazar sus apariciones por `<OOV>` y medir `Δ = p_original − p_sin_palabra`.
3. Hacer **todas las variantes en un solo batch** (tensor `[41, 300]`) para que sea rápido.
4. Devolver las 5 que más empujan a "falsa" (Δ positivo) y las 5 que más empujan a "confiable" (Δ negativo).

**B) Indicadores de redacción (`indicators.js`):** cada uno devuelve `{ id, detectado, peso, mensaje }`.
- Exceso de mayúsculas (más del 15 % de las letras, o palabras completas en mayúsculas)
- Signos `!` / `¡` repetidos
- Lenguaje sensacionalista ("urgente", "impactante", "no lo vas a creer", "milagro", "lo que no quieren que sepas", "100% real"…)
- Llamado a compartir ("compártelo", "reenvía", "difunde", "pásalo")
- Sin fuente atribuida (no aparece "según", "informó", "de acuerdo con", "declaró", ni una institución)
- Sin datos verificables (no hay fechas, cifras ni lugares)
- Señales positivas: fuente oficial, fechas y cifras concretas, tono neutral

**Texto final** generado a partir de A y B. Ejemplo: *"El modelo estima un 78 % de probabilidad de patrones de noticia falsa. Las palabras que más influyeron fueron 'urgente', 'gobierno' y 'ocultan'. También se detectó: no cita ninguna fuente y pide compartir el mensaje."*

### Checklist fase 2
- [x] Seis módulos funcionando y navegación responsiva
- [x] Resultado con texto resaltado e indicadores
- [x] Historial con filtro, exportación y borrado
- [x] Modo oscuro

---

## 5. FASE 3 — Optimización del rendimiento

| Requisito | Implementación |
|---|---|
| Medir el tiempo | `performance.now()` en el worker para la carga del modelo, el warm-up, la predicción y la explicación por separado. Se muestran en el resultado ("Predicción: 12 ms · Explicación: 35 ms"). Hacer una tabla de antes/después en la bitácora |
| Reducir el procesamiento | El worker carga el modelo **una sola vez** al abrir la app. Warm-up con un tensor de ceros. Oclusión en **un solo batch** en lugar de 40 predicciones sueltas (medir ambas versiones y documentar la mejora). `tf.tidy()` en todo. Backend `webgl` con respaldo a `cpu` (en workers a veces WebGL no está disponible: detectarlo y registrarlo) |
| Optimizar archivos | Modelo de unos 385 KB. Íconos SVG inline o sprite. Nada de imágenes raster pesadas. TF.js desde CDN con `importScripts` en el worker (el hilo principal no carga TF.js). Sin fuentes externas |
| Evitar peticiones innecesarias | Caché `Map` con el hash (SHA-256 vía `crypto.subtle`) del texto limpio: si el texto se repite, no se llama al worker. El botón se desactiva mientras procesa. No se analiza si el texto es igual al último análisis. Validar antes de enviar al worker. Headers de caché largos para `/model/*` |
| Medición externa | Lighthouse (Performance, Accessibility, Best Practices, SEO) con captura en `docs/capturas/` |

### Checklist fase 3
- [x] Tiempos medidos y mostrados
- [x] Comparativa batch contra predicciones sueltas documentada
- [x] Caché funcionando (la segunda vez dice "resultado en caché")
- [x] `tf.memory().numTensors` estable después de 10 análisis
- [x] Lighthouse de 90 o más en Performance (100 en celular y escritorio, servidor local)

---

## 6. FASE 4 — Pruebas y depuración

### 6.1 Validación (`input-check.js`)
| Caso | Comportamiento |
|---|---|
| Vacío o solo espacios | Bloquear: "Pega el texto de una noticia para analizarla" |
| Menos de 20 palabras | Bloquear: "El texto es muy corto, agrega al menos 20 palabras" |
| Entre 20 y 50 palabras (incompleto) | Permitir, pero forzar "Requiere verificación" con aviso |
| Más de 3000 palabras / 25 000 caracteres | `maxlength` en el textarea. El modelo solo usa los primeros 300 tokens; avisar "se analizó el inicio del texto" |
| Caracteres especiales, emojis, HTML, `<script>` | Pintar solo con `textContent` / `createElement`, nunca con `innerHTML` de texto del usuario. El tokenizador limpia la entrada |
| Más del 70 % de palabras `<OOV>` (otro idioma o símbolos) | "No se reconoce suficiente vocabulario en español para analizar este texto" |
| Falla la carga del modelo o el worker | Mensaje y botón "Reintentar"; error capturado con `worker.onerror` |

### 6.2 Pruebas unitarias (`npm test` → `node --test tests/`)
- `tokenizer`: limpieza (URLs, HTML, emojis, ñ y acentos), padding y truncado a 300, `<OOV>`.
- `input-check`: todos los casos de la tabla.
- `decision`: los bordes 0.38 y 0.62, la regla de menos de 50 palabras y los niveles de confianza.

### 6.3 Pruebas funcionales (`tests/muestras/`)
| # | Tipo | Esperado |
|---|---|---|
| 1–3 | Noticias verdaderas de medios reales (anotar la fuente) | Confiable o verificar |
| 4–6 | Noticias falsas de ejemplo con estilo clickbait (redactadas para la prueba) | Falsa o verificar |
| 7 | Texto incompleto (1–2 frases) | Bloqueo o verificar con aviso |
| 8 | Texto demasiado extenso (más de 3000 palabras) | Aviso de truncado, sin congelar la UI |
| 9 | Caracteres especiales (`<script>alert(1)</script>`, emojis, `©®™`, `ñÑáü`) | Sin XSS, análisis normal |
| 10 | Campo vacío / solo espacios / solo saltos de línea | Bloqueado |
| 11 | Texto en inglés | Mensaje de vocabulario insuficiente |
| 12 | El mismo texto dos veces | Segunda vez desde caché |
| 13 | Analizar mientras el modelo sigue cargando | Botón desactivado con "Cargando modelo…" |

### 6.4 `docs/BITACORA_PRUEBAS.md`
- Tabla de casos con el resultado obtenido y una captura.
- **Bitácora de errores reales**, con columnas: `# | Prueba | Error observado | Causa | Solución | Estado`. Registrar solo errores que de verdad ocurran durante el desarrollo.
- Tabla de tiempos de antes/después de optimizar.
- Métricas del modelo y matriz de confusión.
- Captura de Lighthouse.

### Checklist fase 4
- [x] `npm test` en verde (45 pruebas)
- [x] 13 casos probados con capturas (+ caso 14 de falla del modelo; `npm run test:funcional`)
- [x] Bitácora con todos los errores reales y sus soluciones (10 errores)

---

## 7. FASE 5 — Despliegue en Vercel

### `vercel.json`
```json
{
  "outputDirectory": "public",
  "cleanUrls": true,
  "headers": [
    { "source": "/model/(.*)",
      "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
    { "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" }
      ] }
  ]
}
```
Al reentrenar, cambiar la versión en la URL del modelo (`?v=2`) porque está cacheado como `immutable`.

### Pasos
1. `.gitignore`: `node_modules/`, `training/data/`, `.vercel/`
2. `git init`, commit y subir a un repo nuevo **en la cuenta de GitHub de Josué** (por ejemplo, `verinota`).
3. En vercel.com, con la cuenta de Josué: **Add New → Project**, importar el repo, Framework "Other", Output Directory `public`. También se puede con `npx vercel --prod`, que pide iniciar sesión.
4. Probar la URL en el celular y en la computadora, repetir los casos en producción y revisar en Network que el modelo se descargue una sola vez.
5. Poner el enlace en el README y en la bitácora.

### Checklist fase 5
- [x] Repo en GitHub (https://github.com/JOSUE270404/verinota)
- [x] URL pública en Vercel (https://verinota.vercel.app)
- [x] Casos re-probados en producción (12/12; los casos 13–14 requieren servidor local)
- [x] Enlace en el README

---

## 8. README.md

La introducción abre con la situación cotidiana, con este estilo:
> *"Diariamente recibimos en grupos de WhatsApp y en redes sociales noticias alarmantes que se comparten en cuestión de minutos, sin que nadie revise de dónde vienen..."*

Secciones: introducción, objetivo, módulos, cómo funciona el modelo (diagrama), cómo se genera la explicación, tecnologías, instalación local (`npm install`, `npm run train`, `npx serve public`), pruebas, despliegue, enlace público, limitaciones y autor.

**Limitaciones (obligatorio):** VeriNota detecta patrones de redacción aprendidos de un corpus de unas mil noticias. **No verifica hechos** ni consulta fuentes en tiempo real. Por eso los resultados dicen "posiblemente". Hay que contrastar siempre con medios confiables y verificadores (Verificado MX, El Sabueso de Animal Político, AFP Factual).

---

## 9. Orden de ejecución para Claude Code

1. Estructura y `package.json` (type: module; dependencias de dev: `@tensorflow/tfjs`, `xlsx`).
2. `tokenizer.js` + pruebas, en verde.
3. Dataset, `train.mjs`, entrenar y exportar. Reportar las métricas.
4. `worker.js` + `ai-client.js`: carga, warm-up, predicción, oclusión en batch.
5. `input-check.js`, `indicators.js`, `decision.js`, `history.js`, `theme.js` + pruebas.
6. `index.html`, `styles.css` y `main.js`: los 6 módulos, responsivo, modo oscuro.
7. Optimizaciones y mediciones de la fase 3.
8. Pruebas de la fase 4 y bitácora con los errores reales.
9. README.
10. Git, GitHub, Vercel (pedir confirmación antes). Probar en producción y entregar la URL.

**Al terminar cada fase:** mostrar un resumen corto de lo hecho y lo que falta.
