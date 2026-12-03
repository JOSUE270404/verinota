# Bitácora de pruebas — VeriNota

> Registro de pruebas de VeriNota: métricas del modelo, errores reales encontrados durante el desarrollo, rendimiento, pruebas funcionales y Lighthouse.
>
> **Producción:** https://verinota.vercel.app · **Repositorio:** https://github.com/JOSUE270404/verinota

## 1. Métricas del modelo (fase 1)

**Dataset:** Spanish Fake News Corpus (Posadas-Durán et al.), repositorio `jpposadas/FakeNewsCorpusSpanish`.

| Archivo | Filas | Falsas / Verdaderas | Columnas reales |
|---|---|---|---|
| `train.xlsx` | 676 | 338 / 338 | `Id, Category, Topic, Source, Headline, Text, Link` (`Category` = `Fake` / `True`) |
| `development.xlsx` | 295 | 142 / 153 | igual que train |
| `test.xlsx` | 572 | 286 / 286 | `ID, CATEGORY, TOPICS, SOURCE, HEADLINE, TEXT, LINK` (en MAYÚSCULAS; `CATEGORY` = booleano `true` / `false`) |

- `development` se usó como **validación** (early stopping y elección de la configuración); `test`, solo para la evaluación final.
- `test.xlsx` es la versión 2.0 del corpus (noviembre 2020 – marzo 2021, temas de COVID-19, incluye 90 publicaciones de Facebook/WhatsApp), es decir, una distribución distinta a la de train y por eso la exactitud en test es menor que en validación.

**Configuraciones probadas** (orden del plan; relleno por repetición, ver error #3):

| Embedding | maxLen | maxWords | Mejor época / entrenadas | Acc. validación | Acc. test | Precisión | Recall | F1 |
|---|---|---|---|---|---|---|---|---|
| 24 | 300 | 4000 | 9/14 | 0.7356 | 0.6556 | 0.6732 | 0.6049 | 0.6372 |
| 32 | 300 | 4000 | 9/14 | 0.7390 | 0.6573 | 0.6800 | 0.5944 | 0.6343 |
| **32** | **400** | **4000** | **11/16** | **0.7525** | **0.6381** | **0.6525** | **0.5909** | **0.6202** |
| 32 | 400 | 6000 | 9/14 | 0.7356 | 0.6451 | 0.6627 | 0.5909 | 0.6248 |

Modelo elegido (por exactitud en **validación**, no en test): Embedding 32 · maxLen 400 · 4000 palabras. `weights.bin` = 502 KB.

**Matriz de confusión (test, clase positiva = falsa):**

| | Predicho falsa | Predicho confiable |
|---|---|---|
| **Real falsa** | 169 | 117 |
| **Real confiable** | 90 | 196 |

**Meta de 0.75 en test: no alcanzada** (0.638). Con este corpus tan pequeño y un test de otra época, un modelo de bolsa de embeddings tiene ese techo; por eso la app combina el modelo con indicadores de redacción y siempre habla de "posiblemente".

## 2. Bitácora de errores reales

| # | Prueba | Error observado | Causa | Solución | Estado |
|---|---|---|---|---|---|
| 1 | `npm test` con `node --test tests/` | `Error: Cannot find module '...\verinota\tests'` y 1 prueba fallida | En Node 24, `--test` no recorre una carpeta pasada como argumento: la intenta ejecutar como módulo | Script cambiado a `node --test "tests/*.test.mjs"` (Node expande el patrón) | Resuelto |
| 2 | `npm run train` (primer entrenamiento) | Más de 10 min sin terminar una época; 1 batch tardaba ≈140 s | En el backend CPU de TF.js (JS puro), el gradiente de la capa Embedding (`gather`) usa `unsortedSegmentSum`, que recorre las 4000 palabras del vocabulario una por una en cada batch | Gradiente propio de `GatherV2` con `tf.scatterND` en `train.mjs` (solo al entrenar). Verificado: diferencia máxima 0 contra el original. Batch: 140 s → 0.55 s; entrenamiento completo ≈40 s | Resuelto |
| 3 | Prueba del modelo con textos recortados (noticias verdaderas de validación) | Con 100 palabras, el 97 % de las noticias **verdaderas** salía como "falsa"; un texto vacío daba p = 0.87 | El relleno con ceros entra en el promedio de `GlobalAveragePooling1D`; en el corpus las falsas son más cortas (mediana 298 contra 395 palabras), así que el modelo aprendió "texto corto = falsa" | `encode(..., { relleno: 'repetir' })`: los textos cortos se llenan repitiendo sus propias palabras. El modo se guarda en `tokenizer.json` y lo usa el worker. Después: 29 % de verdaderas y 65 % de falsas marcadas como falsas a 100 palabras. La exactitud en test bajó de 0.692 a 0.638 porque ya no aprovecha el atajo de la longitud | Resuelto |

| 4 | `npm test` → `decision.test.mjs`, niveles de confianza | `nivelConfianza(0.8)` devolvía "alta" en lugar de "media" | Punto flotante: `|0.8 − 0.5|` = `0.30000000000000004`, que es mayor que 0.3 | Redondear la distancia a 4 decimales antes de compararla | Resuelto |
| 5 | `npm test` → `indicators.test.mjs`, siglas | Un texto con IMSS, ISSSTE, COVID, UNAM e INEGI se marcaba como "uso excesivo de mayúsculas" (17 %). El primer arreglo (ignorar palabras en mayúsculas de 4 letras o menos) rompió la detección de "¡¡URGENTE!! NO LO VAS A CREER"; el segundo dejaba que las siglas conocidas sumaran letra por letra | Las siglas contaban para el porcentaje de letras en mayúsculas | Las siglas conocidas no cuentan; una palabra corta en mayúsculas solo cuenta si va junto a otras en mayúsculas (una racha de "gritos"). Prueba de siglas y de clickbait en verde | Resuelto |
| 6 | Explicación en el navegador (ejemplo falso, primera vez) | Las 5 palabras influyentes daban +55 puntos cada una. Al comparar el lote contra predicciones sueltas: diferencias de hasta 0.38 cuando la forma del lote era nueva (400–800 ms), y 0 cuando ya se había usado | En el backend WebGL dentro del worker, la primera ejecución de una forma de tensor nueva (compilación de shaders) devolvía valores incorrectos. El lote cambiaba de tamaño con cada texto | Lote de forma fija `[40, maxLen]` (las filas sobrantes se rellenan con el texto original), warm-up de esa forma al cargar y autoprueba al iniciar (si una fila del lote no coincide con su predicción suelta, se cambia a CPU). Resultado: diferencia 0 en 6 tamaños distintos y la explicación bajó de 400–800 ms a 9–27 ms | Resuelto |
| 7 | Vista de resultado en celular | El borde superior del resultado quedaba 6 px debajo de la cabecera fija | `scrollIntoView` no consideraba la cabecera `sticky` | `scroll-margin-top` en `.resultado` (5rem en celular) | Resuelto |
| 8 | Exportar JSON del historial (de noche) | El archivo se llamaba `verinota-historial-2026-12-03.json` cuando en México todavía era 2 de diciembre | `toISOString()` usa la hora UTC | Fecha local con `toLocaleDateString('sv-SE')` (formato AAAA-MM-DD) | Resuelto |
| 9 | Texto con cifras en celular | Aparecía `'<num>'` como palabra influyente en la explicación | El marcador interno de números entraba en los candidatos de la oclusión | Se excluyen los tokens que empiezan con `<` | Resuelto |

| 10 | Medición de tiempos con un texto de 3206 palabras (fase 3) | "Total: 175 ms" aunque el worker solo tardaba 11 ms; `analizarIndicadores` tardaba 170 ms la primera vez en el hilo principal | `buscar()` creaba un `new RegExp` por cada frase (~150 regex Unicode con lookbehind) en cada análisis | Una regex por lista (alternación), compilada una sola vez al cargar el módulo. Primera llamada: 170 ms → 23 ms; siguientes ≈6 ms. 45 pruebas en verde | Resuelto |

## 3. Verificación del worker (fase 1)

Página temporal servida con `npx serve public`; el worker carga TF.js 4.22 con `importScripts` y el modelo con `tf.loadLayersModel`.

| Dato | Valor |
|---|---|
| Backend dentro del worker | `webgl` |
| Carga del modelo | 280 ms |
| Warm-up | 149 ms |
| Predicción (39 palabras) | 4–7 ms |
| `tf.memory().numTensors` después de predecir | 5 (estable) |
| Ejemplo clickbait | p(falsa) = 0.970 |
| Ejemplo con fuente oficial y cifras | p(falsa) = 0.002 |

## 4. Verificación de la interfaz (fase 2)

Probado en el navegador integrado con `npx serve public`, en 1280 × 860 (escritorio) y 375 × 812 (celular), en modo claro y oscuro. Consola sin errores.

| Prueba | Resultado |
|---|---|
| Ejemplo con estilo falso | Posiblemente falsa · 92 % · confianza alta · indicadores: mayúsculas, exclamaciones, sensacionalismo, llamado a compartir, sin fuente |
| Ejemplo con estilo confiable | Posiblemente confiable · 2 % · confianza alta · fuente institucional, datos concretos, tono neutral |
| Ejemplo incompleto (≈30 palabras) | Requiere verificación + aviso de menos de 50 palabras |
| Mismo texto otra vez | "Resultado en caché · 3 ms (sin llamar al modelo)" |
| Volver a pulsar Analizar sin cambiar el texto | "Este texto ya fue analizado: el resultado está abajo." (no se llama al worker) |
| Historial: filtro "falsa" / "todas" | 1 / 3 tarjetas |
| Historial: Ver de nuevo | Abre #analizar con el resultado guardado y la etiqueta "Del historial" |
| Historial: Exportar JSON | Descarga `verinota-historial-AAAA-MM-DD.json` |
| Historial: Borrar todo | Confirmación dentro de la página (no `confirm()`); Cancelar conserva las 3, Confirmar las borra |
| `<script>` e `<img onerror>` en el texto | No se ejecutan (`window.__xss` = 0); se muestran como texto |
| Texto en inglés | 79 % de palabras desconocidas → "No se reconoce suficiente vocabulario en español…" |
| Celular a 375 px | Barra inferior de pestañas, sin scroll horizontal |
| Lote contra predicciones sueltas (6 tamaños) | Diferencia máxima 0 (después del arreglo #6) |

Pruebas unitarias: **45 en verde** (`tokenizer`, `input-check`, `decision`, `indicators`).

## 5. Rendimiento (fase 3)

Mediciones con `performance.now()` en el navegador (Chrome, backend `webgl` dentro del worker, servidor local `npx serve public`). Cada valor de la tabla de lote es la **mediana de 5 corridas**.

### 5.1 Tiempos de carga (una sola vez al abrir la app)

| Etapa | Tiempo |
|---|---|
| Carga (TF.js por `importScripts` + `model.json` + `weights.bin` + `tokenizer.json`) | 454 ms |
| Warm-up (`[1, 400]` y `[40, 400]`, dos veces) + autoprueba del lote | 273 ms |
| Autoprueba: diferencia entre una fila sola y la misma fila dentro del lote | 0 |

### 5.2 Explicación: un lote contra 40 predicciones sueltas

| Texto | Palabras | Candidatos | Predicción (ms) | Explicación en lote (ms) | Explicación con predicciones sueltas (ms) | Mejora | Dif. máx. de resultados |
|---|---|---|---|---|---|---|---|
| 1 | 136 | 40 | 4.8 | 6.6 | 137.9 | 20.9× | 0 |
| 2 | 119 | 33 | 3.2 | 5.1 | 110.1 | 21.6× | 0 |
| 3 | 35 | 12 | 2.9 | 6.0 | 36.7 | 6.1× | 0 |
| 4 | 255 | 40 | 3.2 | 4.8 | 118.4 | 24.7× | 0 |
| 5 | 255 | 40 | 3.0 | 4.8 | 114.5 | 23.9× | 0 |
| 6 | 171 | 40 | 2.8 | 4.7 | 108.7 | 23.1× | 0 |
| 7 | 154 | 40 | 3.1 | 6.5 | 118.2 | 18.2× | 0 |
| 8 | 272 | 40 | 3.4 | 4.8 | 124.6 | 26.0× | 0 |
| 9 | 238 | 33 | 3.0 | 4.6 | 91.4 | 19.9× | 0 |
| 10 | 426 | 40 | 3.3 | 5.1 | 113.4 | 22.2× | 0 |

En promedio, el lote es **unas 22 veces más rápido** con 33–40 candidatos y da exactamente los mismos números.

### 5.3 Antes / después de optimizar

| Qué | Antes | Después | Cómo |
|---|---|---|---|
| Explicación (oclusión) | 40 predicciones sueltas: ≈115 ms | Un lote: ≈5 ms | Tensor `[40, 400]` en una sola llamada a `predict` |
| Explicación con lote de tamaño variable | 400–821 ms con cada tamaño nuevo, y resultados incorrectos | 4.6–6.6 ms, resultados correctos | Lote de forma fija + warm-up de esa forma (error #6) |
| Indicadores, primera llamada (3206 palabras) | 170 ms en el hilo principal | 23 ms | Regex compiladas una vez (error #10) |
| `weights.bin` | 502 KB (float32) | 125.5 KB (uint8); 113 KiB comprimido | `training/quantize.mjs`; misma exactitud en validación y test, 0 predicciones cambian, dif. máx. 0.0019 |
| Texto repetido | 8.9 ms (llama al worker) | 0.3 ms | Caché `Map` con SHA-256 del texto limpio |
| Mismo texto sin cambios | Se volvía a analizar | No se llama al worker: "Este texto ya fue analizado" | Comparación con el último texto |
| Entrenamiento (para comparar) | ≈140 s por batch | ≈0.55 s por batch | Gradiente de Embedding con `scatterND` (error #2) |

Cuantización probada (`report.json` → `cuantizacion`):

| Tipo | Tamaño | Acc. validación | Acc. test | Dif. máx. de probabilidad |
|---|---|---|---|---|
| float32 (original) | 502.1 KB | 0.7525 | 0.6381 | — |
| float16 | 251.1 KB | 0.7525 | 0.6381 | 0.00018 |
| uint16 | 251.1 KB | 0.7525 | 0.6381 | 0.00001 |
| **uint8 (elegido)** | **125.5 KB** | **0.7525** | **0.6381** | **0.00185** |

### 5.4 Memoria y fluidez

| Prueba | Resultado |
|---|---|
| `tf.memory().numTensors` al cargar | 5 |
| Después de 100 análisis de medición | 5 |
| Después de cada uno de 10 análisis más | 5, 5, 5, 5, 5, 5, 5, 5, 5, 5 (estable) |
| Tareas largas (>50 ms) del hilo principal analizando 3206 palabras | 0 (`PerformanceObserver` de `longtask`) |

### 5.5 Descargas (Lighthouse, carga inicial)

| Recurso | Transferido |
|---|---|
| HTML + CSS + 10 módulos JS + logo | ≈35 KiB |
| TF.js 4.22 (CDN, solo en el worker) | 285 KiB |
| `model.json` + `weights.bin` + `tokenizer.json` (`?v=2`) | 140 KiB |
| **Total** | **461 KiB**, cada archivo se pide una sola vez |

En Vercel, `vercel.json` agrega `Cache-Control: public, max-age=31536000, immutable` a `/model/*`. Por eso, al reentrenar hay que cambiar `MODEL_VERSION` en `worker.js` (ahora vale 2).

### 5.6 Lighthouse (servidor local)

| Perfil | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
| Celular (con limitación de red y CPU) | **100** | 100 | 100 | 100 | 1.1 s | 1.4 s | 0 ms | 0 |
| Escritorio | **100** | 100 | 100 | 100 | 0.3 s | 0.3 s | 0 ms | 0 |

Capturas: `docs/capturas/lighthouse-movil.png` y `docs/capturas/lighthouse-escritorio.png` (reportes completos en `.report.html` / `.report.json`). Lo que sugiere todavía: caché más larga para los archivos estáticos (el servidor local no la manda) y que la hoja de estilos bloquea el render (es un solo CSS de 5 KiB).

## 6. Pruebas funcionales (fase 4)

Automatizadas con `npm run test:funcional` ([tests/funcionales.mjs](../tests/funcionales.mjs)): abre Chrome (puppeteer-core), levanta un servidor estático propio (que puede retrasar o romper la descarga del modelo), pega cada muestra de `tests/muestras/` y guarda una captura por caso. Corrida del 2/12/2026, 10:24:37 p.m., backend `webgl`, autoprueba del lote OK. **Resultado: 14/14 casos como se esperaba**, sin errores en la consola.

| # | Tipo | Esperado | Obtenido | ¿OK? | Captura |
|---|---|---|---|---|---|
| 1 | Noticia verdadera de un medio real — La Republica | confiable o verificar | confiable · 7 % · Confianza alta | ✔ | [caso-01.png](capturas/caso-01.png) |
| 2 | Noticia verdadera de un medio real — Ministerio de Salud | confiable o verificar | confiable · 8 % · Confianza alta | ✔ | [caso-02.png](capturas/caso-02.png) |
| 3 | Noticia verdadera de un medio real — El Financiero | confiable o verificar | confiable · 14 % · Confianza alta | ✔ | [caso-03.png](capturas/caso-03.png) |
| 4 | Noticia falsa con estilo clickbait (redactada para la prueba) | falsa o verificar | falsa · 96 % · Confianza alta | ✔ | [caso-04.png](capturas/caso-04.png) |
| 5 | Noticia falsa con estilo clickbait (redactada para la prueba) | falsa o verificar | falsa · 94 % · Confianza alta | ✔ | [caso-05.png](capturas/caso-05.png) |
| 6 | Noticia falsa con estilo clickbait (redactada para la prueba) | falsa o verificar | falsa · 95 % · Confianza alta | ✔ | [caso-06.png](capturas/caso-06.png) |
| 7 | Texto incompleto (2 frases) | bloqueo o verificar+aviso | verificar · aviso: El texto tiene menos de 50 palabras, así que el resultado siempre será "Requiere verificación". Agrega más contenido para un análisis más confiable. | ✔ | [caso-07.png](capturas/caso-07.png) |
| 8 | Texto demasiado extenso (más de 3000 palabras) | aviso de truncado, sin congelar la UI | confiable · aviso de truncado: sí · tareas largas: [50] · 419 ms | ✔ | [caso-08.png](capturas/caso-08.png) |
| 9 | Caracteres especiales | sin XSS, análisis normal | confiable · __xss=0 · etiquetas inyectadas=0 · se muestra como texto=true | ✔ | [caso-09.png](capturas/caso-09.png) |
| 10 | Campo vacío / solo espacios / solo saltos de línea | bloqueado | 4 variantes → "Pega el texto de una noticia para analizarla" | ✔ | [caso-10.png](capturas/caso-10.png) |
| 11 | Texto en inglés | vocabulario insuficiente | No se reconoce suficiente vocabulario en español para analizar este texto | ✔ | [caso-11.png](capturas/caso-11.png) |
| 12 | El mismo texto dos veces | segunda vez desde caché | Resultado en caché · "Resultado en caché · 1.3 ms (sin llamar al modelo)" · otro clic sin cambios: "Este texto ya fue analizado: el resultado está abajo." | ✔ | [caso-12.png](capturas/caso-12.png) |
| 13 | Analizar mientras el modelo sigue cargando | botón desactivado con "Cargando modelo…" | mientras carga: desactivado=true, "Cargando modelo…", resultado=false · al terminar: "Analizar" | ✔ | [caso-13.png](capturas/caso-13.png) |
| 14 | Falla la carga del modelo (extra, tabla 6.1) | mensaje + botón "Reintentar" que recupera | "No se pudo cargar el modelo. Revisa tu conexión a internet y presiona "Reintentar"." · Reintentar visible=true · tras reintentar: "Modelo listo (webgl)" | ✔ | [caso-14.png](capturas/caso-14.png) |

**Fuentes de los casos 1–3** (noticias verdaderas, tomadas de `test.xlsx` del Spanish Fake News Corpus v2.0, licencia CC BY 4.0; elegidas con una regla fija, antes de ver el resultado: las primeras del archivo con 150–450 palabras y de medios distintos):

- Caso 1: **La Republica** — "El censo poblacional 2018 tendrá un costo de $350.000 millones" (Sociedad, ID 5). https://www.larepublica.co/economia/el-censo-poblacional-2018-tendra-un-costo-de-350000-millones-2586598
- Caso 2: **Ministerio de Salud** — "Con 1.356 vacunas, Norte de Santander inició inmunización contra el covid-19" (Covid-19, ID 10). https://www.minsalud.gov.co/Paginas/Con-1356-vacunas-Norte-de-Santander-inicio-inmunizacion-contra-el-covid-19.aspx
- Caso 3: **El Financiero** — "Puebla extiende confinamiento hasta 25 de enero para evitar aumento de casos de COVID-19" (Covid-19, ID 15). https://www.elfinanciero.com.mx/puebla/puebla-extiende-confinamiento-hasta-25-de-enero-para-evitar-aumento-de-casos-de-covid-19

Los casos 4–6, 9 y 11 fueron redactados para la prueba (no son noticias reales). El caso 14 es extra: cubre la fila "Falla la carga del modelo o el worker" de la tabla 6.1 (`weights.bin` responde 500 → mensaje + botón Reintentar → al reintentar, el modelo carga).

**Explicaciones obtenidas** (casos 1–6):

- Caso 1: El modelo estima un 7 % de probabilidad de patrones de noticia falsa. Las palabras que más influyeron fueron 'abril', 'virtual' y 'millones'. A su favor: incluye fechas, cifras o lugares concretos y tiene un tono neutral.
- Caso 2: El modelo estima un 8 % de probabilidad de patrones de noticia falsa. Las palabras que más influyeron fueron 'santander', 'indicó' y 'primera'. A su favor: cita una fuente institucional, incluye fechas, cifras o lugares concretos y tiene un tono neutral.
- Caso 3: El modelo estima un 14 % de probabilidad de patrones de noticia falsa. Las palabras que más influyeron fueron 'indicó', 'mil' y 'enero'. También se detectó: lenguaje sensacionalista ("alerta máxima"). A su favor: cita una fuente institucional e incluye fechas, cifras o lugares concretos.
- Caso 4: El modelo estima un 96 % de probabilidad de patrones de noticia falsa. Las palabras que más influyeron fueron 'saber', 'alerta' y 'reveló'. También se detectó: uso excesivo de mayúsculas, signos de exclamación repetidos, lenguaje sensacionalista ("alerta máxima", "lo que no quieren que sepas"), pide compartir el mensaje y no cita ninguna fuente.
- Caso 5: El modelo estima un 94 % de probabilidad de patrones de noticia falsa. Las palabras que más influyeron fueron 'nadie', 'sienten' y 'fin'. También se detectó: signos de exclamación repetidos, lenguaje sensacionalista ("urgente", "milagrosa"), pide compartir el mensaje, no cita ninguna fuente y no incluye datos verificables.
- Caso 6: El modelo estima un 95 % de probabilidad de patrones de noticia falsa. Las palabras que más influyeron fueron 'mañana', 'nadie' y 'partir'. También se detectó: signos de exclamación repetidos, lenguaje sensacionalista ("nadie habla de esto", "aterrador"), pide compartir el mensaje, no cita ninguna fuente y no incluye datos verificables.

**Observaciones (no son errores):**
- Caso 8: hubo una tarea larga de 50 ms en el hilo principal con 3390 palabras (Chrome headless, justo en el umbral). La interfaz no se congela: el modelo corre en el worker.
- Casos 4–6: los Δ de las palabras influyentes son pequeños (0.4–0.7 pts) porque la probabilidad está saturada (≈95 %): quitar una sola palabra casi no la mueve. Es una limitación de la explicación por oclusión.
- Que los casos 1–6 salgan bien no contradice la exactitud de 0.64 en test: son solo 6 textos, y las falsas tienen un estilo clickbait muy marcado.
- En esta fase no apareció ningún error nuevo: los 14 casos pasaron en la primera corrida. Los errores reales de las fases anteriores están en la sección 2.

## 7. Producción (fase 5)

**URL pública:** https://verinota.vercel.app · **Repositorio:** https://github.com/JOSUE270404/verinota

Despliegue con la CLI de Vercel desde la cuenta de Josué (proyecto `verinota`, producción, estado *Ready*).

### 7.1 Verificación del despliegue

| Prueba | Resultado |
|---|---|
| `/`, `/model/model.json?v=2`, `/model/weights.bin?v=2`, `/js/worker.js` | 200 (`weights.bin` = 128 545 bytes, igual al local) |
| `/training/report.json`, `/.env.local`, `/README.md` | 404: no se publica nada fuera de `public/` (`.vercelignore`) |
| Headers de `/model/*` | `Cache-Control: public, max-age=31536000, immutable` |
| Headers de todas las rutas | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` |
| Descarga del modelo | Aparece **una vez** por carga en Lighthouse (`model.json` 1 KiB, `tokenizer.json` 26 KiB, `weights.bin` 113 KiB). Después de cargar y después de recargar se sirve de la caché del navegador con **0 bytes transferidos** |
| Backend en producción (Chrome) | `webgl`, autoprueba del lote OK (dif 0) |

### 7.2 Casos re-probados en producción

`URL=https://verinota.vercel.app npm run test:funcional` → **12/12 como se esperaba**, sin errores de consola. Capturas: `docs/capturas/prod-caso-XX.png`. Los casos 13 y 14 simulan un modelo lento o roto y necesitan el servidor local (pasaron en la fase 4).

| # | Obtenido en producción | ¿OK? |
|---|---|---|
| 1 | confiable · 7 % · Confianza alta | ✔ |
| 2 | confiable · 8 % · Confianza alta | ✔ |
| 3 | confiable · 14 % · Confianza alta | ✔ |
| 4 | falsa · 96 % · Confianza alta | ✔ |
| 5 | falsa · 94 % · Confianza alta | ✔ |
| 6 | falsa · 95 % · Confianza alta | ✔ |
| 7 | verificar · aviso: El texto tiene menos de 50 palabras, así que el resultado siempre será "Requiere verificación". Agrega más contenido para un análisis más confiable. | ✔ |
| 8 | confiable · aviso de truncado: sí · tareas largas: [] · 371 ms | ✔ |
| 9 | confiable · __xss=0 · etiquetas inyectadas=0 · se muestra como texto=true | ✔ |
| 10 | 4 variantes → "Pega el texto de una noticia para analizarla" | ✔ |
| 11 | No se reconoce suficiente vocabulario en español para analizar este texto | ✔ |
| 12 | Resultado en caché · "Resultado en caché · 0.4 ms (sin llamar al modelo)" · otro clic sin cambios: "Este texto ya fue analizado: el resultado está abajo." | ✔ |

### 7.3 Lighthouse en producción

| Perfil | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
| Celular | **100** | 100 | 100 | 100 | 1.3 s | 1.3 s | 0 ms | 0.016 |
| Escritorio | **97** | 100 | 100 | 100 | 0.9 s | 0.9 s | 0 ms | 0.012 |

Medición del 3 de diciembre de 2026, ya con el rediseño (sección 8). Antes del rediseño, con las fuentes del sistema, fue 100 en ambos perfiles (FCP 1.0 s en celular y 0.3 s en escritorio). Lo que todavía bloquea el primer pintado es la hoja de estilos propia (29 KB).

Capturas: `docs/capturas/lighthouse-produccion-movil.png` y `lighthouse-produccion-escritorio.png`.

### 7.4 Incidencias del despliegue

| # | Paso | Qué pasó | Causa | Solución | Estado |
|---|---|---|---|---|---|
| 11 | `npx vercel login` en PowerShell | `No se puede cargar el archivo ...npx.ps1 porque la ejecución de scripts está deshabilitada` | Política de ejecución de PowerShell del equipo | Usar `npx.cmd` (sin cambiar la política de seguridad) | Resuelto |
| 12 | `vercel link` | `Failed to connect JOSUE270404/verinota to project` | La app de Vercel en GitHub no tiene acceso al repositorio | Se desplegó con la CLI. La conexión automática (deploy en cada push) queda opcional: hay que dar acceso a la app de Vercel en GitHub | Pendiente (opcional) |
| 13 | `vercel link` | Creó `.env.local` con un `VERCEL_OIDC_TOKEN` | Comportamiento normal de la CLI | Está en `.gitignore` (no se sube a GitHub) y `.vercelignore` evita que se suba en el despliegue; responde 404 en producción | Resuelto |
| 14 | Lighthouse en producción después del rediseño | Performance bajó a 96 (celular) y 82 (escritorio); FCP de 2.3 s y 1.8 s | La hoja de Google Fonts se cargaba con un `<link rel="stylesheet">` normal, que bloquea el primer pintado hasta que responde otro servidor | Cargarla con `rel="preload"` y cambiarla a hoja de estilos al terminar (`onload`), más un `<noscript>` de respaldo. Después: 100 en celular (FCP 1.3 s) y 97 en escritorio (FCP 0.9 s) | Resuelto |

## 8. Rediseño y consultas de ejemplo

- **Diseño "mesa de verificación":** riel lateral color tinta, fondo tipo papel, marcador amarillo como acento y tipografías Bricolage Grotesque (títulos), Public Sans (texto) e IBM Plex Mono (rótulos y cifras). El inicio muestra el caso de prueba 4 ya analizado y la escala real de decisión (cortes 0.38 y 0.62). No se cambió ningún id que usen `main.js` o las pruebas.
- **Historial con 5 consultas de ejemplo:** la primera vez que se abre la app se cargan 5 análisis reales del modelo (casos 1, 3, 5, 6 y 7: 2 confiables, 2 falsas y 1 que requiere verificación), marcados con la etiqueta *Ejemplo*. Se generan con `node tests/generar-historial-ejemplo.mjs`, que analiza cada muestra en Chrome y guarda lo que la app escribió; solo se fijan el id y la fecha. El archivo (33 KB) solo se descarga si el navegador nunca ha tenido historial, y "Borrar todo" deja una lista vacía para que no vuelvan a aparecer.
- **Verificado:** "Ver de nuevo" abre el ejemplo con su texto resaltado (14 marcas en el caso 6); después de "Borrar todo" y recargar, el historial queda vacío. 45 pruebas unitarias en verde, 14/14 casos funcionales en local y 12/12 en producción, sin errores de consola. Las capturas `caso-XX.png` y `prod-caso-XX.png` se regeneraron con el diseño nuevo.
