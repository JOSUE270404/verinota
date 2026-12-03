# VeriNota — analizador inteligente de noticias

> **Demo en vivo:** https://verinota.vercel.app  ·  **Repositorio:** https://github.com/JOSUE270404/verinota

## Introducción

Todos los días llegan a los grupos de WhatsApp y a las redes sociales noticias alarmantes: una "cura milagrosa", un "corte de internet en todo el país", un billete "con chip". Se reenvían en minutos y casi nadie se detiene a revisar de dónde salieron. Muchas de ellas se parecen entre sí: van en mayúsculas, gritan con signos de exclamación, no citan a nadie y terminan pidiendo "compártelo antes de que lo borren".

**VeriNota** es una página web donde pegas el texto de una noticia y una red neuronal, que corre en tu propio navegador, te dice si su redacción se parece a la de las noticias falsas. También te explica **por qué**: qué palabras influyeron en la decisión y qué señales de alerta encontró.

## Objetivo

Construir una aplicación web inteligente que integre un modelo de aprendizaje profundo en el navegador (Tema 4 de la materia):

| Tema | Cómo se cubre |
|---|---|
| 4.1 Integración del modelo | Red neuronal con capa Embedding entrenada en Node.js y ejecutada con TensorFlow.js dentro de un Web Worker |
| 4.2 Optimización del rendimiento | Carga única, warm-up, explicación en un solo lote (≈22× más rápida), pesos cuantizados (502 → 125 KB), caché por hash, Lighthouse 100 |
| 4.3 Pruebas y depuración | 45 pruebas unitarias, 14 casos funcionales automatizados con capturas, bitácora con 10 errores reales |
| 4.4 Despliegue en la nube | Sitio estático en Vercel con headers de caché |

## Módulos

| Módulo | Qué hace |
|---|---|
| **Inicio** | Presenta la app, las tres categorías y cómo funciona en tres pasos |
| **Análisis** | Título opcional, texto de la noticia, contador de palabras, ejemplos y estado del modelo |
| **Inteligencia artificial** | `worker.js` (modelo), `ai-client.js` (mensajes y caché), `decision.js` (categoría final) |
| **Resultados** | Categoría con color, medidor de probabilidad, nivel de confianza, texto resaltado, indicadores, tiempos y "Copiar resultado" |
| **Historial** | Últimas 15 consultas en `localStorage`, filtro por categoría, "Ver de nuevo", exportar a JSON y borrar todo. La primera vez muestra 5 consultas marcadas como *Ejemplo* (análisis reales del modelo, generados con `node tests/generar-historial-ejemplo.mjs`) |
| **Acerca de** | Arquitectura, dataset, métricas reales, cómo se explica el resultado y limitaciones |

Tiene diseño responsivo (barra lateral en computadora y pestañas abajo en celular) y modo claro/oscuro.

Las tres categorías posibles:

- 🟢 **Posiblemente confiable**
- 🟠 **Información que requiere verificación**
- 🔴 **Posiblemente falsa**

## Cómo funciona el modelo

```mermaid
flowchart LR
  A[Texto<br/>título + cuerpo] --> B[Tokenizador<br/>400 ids]
  B --> C[Embedding<br/>4000 × 32]
  C --> D[GlobalAveragePooling1D]
  D --> E[Dense 16 ReLU<br/>+ Dropout 0.3]
  E --> F[Dense 1 sigmoide<br/>p = prob. de falsa]
  A --> G[Indicadores<br/>de redacción]
  F --> H{Decisión<br/>0.8·p + 0.2·riesgo}
  G --> H
  H --> I[Confiable / Verificar / Falsa]
```

- **Tokenizador** (`public/js/tokenizer.js`): un solo módulo, compartido por el entrenamiento (Node.js) y el navegador. Pasa a minúsculas, quita URLs, correos, HTML y emojis, convierte los números en `<num>` y conserva acentos y ñ. Los textos cortos se rellenan repitiendo sus propias palabras; con ceros, el modelo aprendía "texto corto = falsa" (ver la bitácora, error #3).
- **Entrenamiento** (`training/train.mjs`): Adam (lr 0.002), entropía cruzada binaria, early stopping con paciencia de 5 y restauración de los mejores pesos. Se probaron las 4 configuraciones del plan y se eligió la mejor por **validación**.
- **Decisión** (`public/js/decision.js`): `score = 0.8·p + 0.2·riesgo`. Si `score ≥ 0.62` es *posiblemente falsa*, si `score ≤ 0.38` es *posiblemente confiable* y en medio *requiere verificación*. Con menos de 50 palabras siempre es *requiere verificación*.

### Dataset y métricas

[Spanish Fake News Corpus](https://github.com/jpposadas/FakeNewsCorpusSpanish) (Posadas-Durán et al., CC BY 4.0): 676 noticias de entrenamiento, 295 de validación y 572 de prueba. Las de prueba vienen de otra colección (2020–2021, con COVID-19 y publicaciones de redes sociales).

| Conjunto | Exactitud | Precisión | Recall | F1 |
|---|---|---|---|---|
| Validación (295) | 0.753 | 0.732 | 0.768 | 0.749 |
| Prueba (572) | 0.638 | 0.653 | 0.591 | 0.620 |

La meta del plan era 0.75 en prueba y **no se alcanzó**. El análisis completo está en [docs/BITACORA_PRUEBAS.md](docs/BITACORA_PRUEBAS.md).

## Cómo se genera la explicación

1. **Palabras influyentes (oclusión).** Dentro del worker se toman hasta 40 palabras del texto (sin palabras funcionales como "de" o "que"). Para cada una se vuelve a predecir como si no existiera (se cambia por `<OOV>`). Si la probabilidad baja, la palabra empujaba hacia *falsa*; si sube, hacia *confiable*. Las 40 variantes se calculan en **un solo lote** `[40, 400]`. Se muestran las 5 más fuertes en cada sentido y se resaltan en el texto (rojo y verde).
2. **Indicadores de redacción** (`public/js/indicators.js`). Señales de alerta: mayúsculas excesivas, exclamaciones repetidas, lenguaje sensacionalista, llamados a compartir, ninguna fuente citada y ningún dato verificable. Señales positivas: fuente institucional, datos concretos y tono neutral.
3. Con ambas partes se arma un texto final, por ejemplo: *"El modelo estima un 96 % de probabilidad de patrones de noticia falsa. Las palabras que más influyeron fueron 'saber', 'alerta' y 'reveló'. También se detectó: uso excesivo de mayúsculas, signos de exclamación repetidos, …"*

## Tecnologías

- HTML, CSS y JavaScript vanilla (ES modules), sin frameworks; tipografías Bricolage Grotesque, Public Sans e IBM Plex Mono (Google Fonts)
- TensorFlow.js 4.22 (navegador: CDN dentro de un Web Worker; entrenamiento: `@tensorflow/tfjs` en Node.js)
- `xlsx` para leer el corpus
- `node:test` (pruebas unitarias) y `puppeteer-core` (pruebas funcionales en Chrome)
- Vercel (hosting estático)

## Instalación local

Requisitos: Node.js 20 o superior.

```bash
npm install
npx serve public          # abre http://localhost:3000
```

El modelo ya entrenado viene en `public/model/`. Para **reentrenarlo**:

1. Descarga `train.xlsx`, `development.xlsx` y `test.xlsx` de https://github.com/jpposadas/FakeNewsCorpusSpanish y colócalos en `training/data/` (esa carpeta no se sube a git).
2. Ejecuta `npm run train`. Entrena, evalúa, exporta a `public/model/`, cuantiza a uint8 y escribe `training/report.json`.
3. Sube `MODEL_VERSION` en `public/js/worker.js`, porque Vercel guarda el modelo en caché como `immutable`.

## Pruebas

```bash
npm test                  # 45 pruebas unitarias: tokenizer, input-check, decision, indicators
npm run test:funcional    # 14 casos en Chrome con capturas en docs/capturas/
```

`test:funcional` usa el Chrome instalado (`CHROME_PATH` para otra ruta). Con `URL=https://…` prueba la versión publicada.

Toda la evidencia (casos, errores reales con causa y solución, tiempos de antes y después, Lighthouse) está en **[docs/BITACORA_PRUEBAS.md](docs/BITACORA_PRUEBAS.md)**.

## Despliegue

Publicado en **https://verinota.vercel.app**. Sitio estático en Vercel: `vercel.json` publica la carpeta `public/`, activa URLs limpias, agrega `X-Content-Type-Options` y `Referrer-Policy`, y pone caché de un año (`immutable`) en `/model/*`.

Para desplegar desde la terminal: `npx vercel --prod` (en Windows con scripts bloqueados, `npx.cmd vercel --prod`). `.vercelignore` hace que solo se suban `public/` y `vercel.json`. También se puede importar el repositorio en vercel.com (**Add New → Project**, Framework **Other**, Output Directory `public`).

## Limitaciones

VeriNota detecta **patrones de redacción** aprendidos de un corpus de unas mil noticias. **No verifica hechos** ni consulta fuentes en tiempo real; por eso los resultados dicen "posiblemente".

- Una noticia falsa bien redactada puede salir como confiable, y una verdadera escrita con tono alarmista puede salir como falsa.
- La exactitud en noticias de otra época y de otros temas (conjunto de prueba) es de 0.64.
- La explicación por oclusión muestra lo que influye en *este modelo*, no lo que es verdadero o falso. Cuando la probabilidad está muy cerca de 0 o de 1, quitar una sola palabra casi no la mueve.
- Solo funciona con textos en español.

Contrasta siempre con medios confiables y con verificadores como **Verificado MX**, **El Sabueso de Animal Político** y **AFP Factual**.

## Autor

**Josué** · ITGAM · Desarrollo de Aplicaciones Web Inteligentes (DWB-2502)

Dataset: Posadas-Durán, J. P., Gómez-Adorno, H., Sidorov, G. y Escobar, J. J. M. (2019). *Detection of fake news in a new corpus for the Spanish language*. Journal of Intelligent & Fuzzy Systems, 36(5), 4869–4876. Spanish Fake News Corpus, licencia CC BY 4.0. Los textos de `tests/muestras/caso-01` a `caso-03` provienen de ese corpus.
