// historial-ejemplo.js — GENERADO por tests/generar-historial-ejemplo.mjs (no editar a mano).
// 5 análisis reales del modelo sobre muestras de tests/muestras/, marcados como ejemplo.
// Se cargan solo la primera vez que alguien abre la app (cuando todavía no hay historial).
export const HISTORIAL_EJEMPLO = [
  {
    "id": "ejemplo-1",
    "fecha": "2026-12-03T03:14:00.000Z",
    "titulo": "¡ATENCIÓN! Mañana cortan el internet en todo el país",
    "cuerpo": "Me lo pasaron en el grupo de la familia y dicen que es oficial. A partir de mañana van a cortar el internet en todo el país durante una semana por una tormenta solar muy peligrosa que nadie habla de esto. Dicen que los celulares pueden explotar si los dejas prendidos y que hay que desconectar todo. Es aterrador lo que está pasando y los medios no quieren que la gente se entere para que no haya pánico. Hazlo viral y reenvía a todos tus contactos, avisa a tu familia, a tus vecinos y a tus amigos, ¡¡no te quedes callado!!",
    "texto": "¡ATENCIÓN! Mañana cortan el internet en todo el país. Me lo pasaron en el grupo de la familia y dicen que es oficial. A partir de mañana van a cortar el internet en todo el país durante una semana por una tormenta solar muy peligrosa que nadie habla de esto. Dicen que los celulares pueden explotar si los dejas prendidos y que hay que desconectar todo. Es aterrador lo que está pasando y los medios no quieren que la gente se entere para que no haya pánico. Hazlo viral y reenvía a todos tus contactos, avisa a tu familia, a tus vecinos y a tus amigos, ¡¡no te quedes callado!!",
    "palabras": 110,
    "p": 0.9546993374824524,
    "riesgo": 0.85,
    "score": 0.9338,
    "categoria": "falsa",
    "confianza": "alta",
    "incompleto": false,
    "influyentes": {
      "falsa": [
        {
          "palabra": "mañana",
          "delta": 0.0054,
          "apariciones": 2
        },
        {
          "palabra": "nadie",
          "delta": 0.0052,
          "apariciones": 1
        },
        {
          "palabra": "partir",
          "delta": 0.0044,
          "apariciones": 1
        },
        {
          "palabra": "país",
          "delta": 0.0034,
          "apariciones": 2
        },
        {
          "palabra": "peligrosa",
          "delta": 0.0032,
          "apariciones": 1
        }
      ],
      "confiable": [
        {
          "palabra": "internet",
          "delta": -0.0108,
          "apariciones": 2
        },
        {
          "palabra": "dicen",
          "delta": -0.0089,
          "apariciones": 2
        },
        {
          "palabra": "semana",
          "delta": -0.0038,
          "apariciones": 1
        },
        {
          "palabra": "pueden",
          "delta": -0.0028,
          "apariciones": 1
        },
        {
          "palabra": "durante",
          "delta": -0.0019,
          "apariciones": 1
        }
      ]
    },
    "indicadores": [
      {
        "id": "mayusculas",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.15,
        "mensaje": "Uso excesivo de mayúsculas (3 % de las letras; palabras como \"ATENCIÓN\").",
        "frase": "uso excesivo de mayúsculas",
        "evidencia": [
          "ATENCIÓN"
        ]
      },
      {
        "id": "exclamaciones",
        "tipo": "riesgo",
        "detectado": true,
        "peso": 0.15,
        "mensaje": "Signos de exclamación repetidos (6 en total).",
        "frase": "signos de exclamación repetidos",
        "evidencia": []
      },
      {
        "id": "sensacionalista",
        "tipo": "riesgo",
        "detectado": true,
        "peso": 0.25,
        "mensaje": "Lenguaje sensacionalista: \"nadie habla de esto\", \"aterrador\", \"los medios no\".",
        "frase": "lenguaje sensacionalista (\"nadie habla de esto\", \"aterrador\")",
        "evidencia": [
          "nadie habla de esto",
          "aterrador",
          "los medios no"
        ]
      },
      {
        "id": "compartir",
        "tipo": "riesgo",
        "detectado": true,
        "peso": 0.2,
        "mensaje": "Pide compartir el mensaje: \"hazlo viral\", \"reenvía\", \"a todos tus contactos\".",
        "frase": "pide compartir el mensaje",
        "evidencia": [
          "hazlo viral",
          "reenvía",
          "a todos tus contactos"
        ]
      },
      {
        "id": "sinFuente",
        "tipo": "riesgo",
        "detectado": true,
        "peso": 0.15,
        "mensaje": "No cita ninguna fuente: no aparece \"según\", \"informó\", \"de acuerdo con\" ni una institución.",
        "frase": "no cita ninguna fuente",
        "evidencia": []
      },
      {
        "id": "sinDatos",
        "tipo": "riesgo",
        "detectado": true,
        "peso": 0.1,
        "mensaje": "No incluye fechas, cifras ni lugares que se puedan verificar.",
        "frase": "no incluye datos verificables",
        "evidencia": []
      },
      {
        "id": "fuenteOficial",
        "tipo": "positivo",
        "detectado": false,
        "peso": -0.15,
        "mensaje": "Atribuye la información a una fuente ().",
        "frase": "cita una fuente institucional",
        "evidencia": []
      },
      {
        "id": "datosConcretos",
        "tipo": "positivo",
        "detectado": false,
        "peso": -0.1,
        "mensaje": "Incluye datos concretos: .",
        "frase": "incluye fechas, cifras o lugares concretos",
        "evidencia": []
      },
      {
        "id": "tonoNeutral",
        "tipo": "positivo",
        "detectado": false,
        "peso": -0.1,
        "mensaje": "Tono neutral: sin mayúsculas excesivas, exclamaciones ni frases alarmistas.",
        "frase": "tiene un tono neutral",
        "evidencia": []
      }
    ],
    "explicacion": "El modelo estima un 95 % de probabilidad de patrones de noticia falsa. Las palabras que más influyeron fueron 'mañana', 'nadie' y 'partir'. También se detectó: signos de exclamación repetidos, lenguaje sensacionalista (\"nadie habla de esto\", \"aterrador\"), pide compartir el mensaje, no cita ninguna fuente y no incluye datos verificables.",
    "avisos": [],
    "desdeCache": false,
    "tiempos": {
      "prediccion": 7.1,
      "explicacion": 11.7,
      "total": 27.4
    },
    "backend": "webgl",
    "ejemplo": true
  },
  {
    "id": "ejemplo-2",
    "fecha": "2026-12-02T15:42:00.000Z",
    "titulo": "Puebla extiende confinamiento hasta 25 de enero para evitar aumento de casos de COVID-19",
    "cuerpo": "El Gobierno de Puebla anunció que el confinamiento para evitar que colapse el sistema de salud por la pandemia de coronavirus, se extiende hasta el día 25 de enero.\n\nEn rueda de prensa, el gobernador Luis Miguel Barbosa indicó que se busca reducir la movilidad para frenar contagios, pues \"volvemos a estar en la ruta de un colapso en el sistema de salud\".\n\nIndicó que de esta forma se ratifica el llamado de alerta máxima en Puebla hasta el día 25, que implica prohibir la apertura de negocios de actividades no esenciales y siguen vigentes las medidas de restricción. En cuanto a la industria considerada como esencial el aforo permitido es de 30 por ciento.\n\nAsimismo se advirtió mayor presencia policíaca en las calles para el cumplimiento de las normas.  Jesús Ramírez, subsecretario de transparencia, indicó que todo el estado se encuentra en amarillo con tendencia ascendente, principalmente en la zona de Tehuacán. En la capital y zona metropolitana es rojo.\n\nEl secretario de salud, José Antonio Martínez, indicó que este es el segundo día más grave tras el nuevo confinamiento por COVID-19 con 310 contagios y mil 7 hospitalizados, siendo justamente ese punto el que preocupa pues en el pico de la pandemia, que fue el 20 de julio, se tuvieron mil 18 hospitalizados.\n\nDe mantenerse la tendencia, al día 14 de enero estaríamos \"a tope\" y el día 18 llegarían a mil 317 que nos pondría fuera de la capacidad instalada en materia de salud y se tendría que extender a zonas que actualmente están destinadas a atención de otras enfermedades, dijo.",
    "texto": "Puebla extiende confinamiento hasta 25 de enero para evitar aumento de casos de COVID-19. El Gobierno de Puebla anunció que el confinamiento para evitar que colapse el sistema de salud por la pandemia de coronavirus, se extiende hasta el día 25 de enero.\n\nEn rueda de prensa, el gobernador Luis Miguel Barbosa indicó que se busca reducir la movilidad para frenar contagios, pues \"volvemos a estar en la ruta de un colapso en el sistema de salud\".\n\nIndicó que de esta forma se ratifica el llamado de alerta máxima en Puebla hasta el día 25, que implica prohibir la apertura de negocios de actividades no esenciales y siguen vigentes las medidas de restricción. En cuanto a la industria considerada como esencial el aforo permitido es de 30 por ciento.\n\nAsimismo se advirtió mayor presencia policíaca en las calles para el cumplimiento de las normas.  Jesús Ramírez, subsecretario de transparencia, indicó que todo el estado se encuentra en amarillo con tendencia ascendente, principalmente en la zona de Tehuacán. En la capital y zona metropolitana es rojo.\n\nEl secretario de salud, José Antonio Martínez, indicó que este es el segundo día más grave tras el nuevo confinamiento por COVID-19 con 310 contagios y mil 7 hospitalizados, siendo justamente ese punto el que preocupa pues en el pico de la pandemia, que fue el 20 de julio, se tuvieron mil 18 hospitalizados.\n\nDe mantenerse la tendencia, al día 14 de enero estaríamos \"a tope\" y el día 18 llegarían a mil 317 que nos pondría fuera de la capacidad instalada en materia de salud y se tendría que extender a zonas que actualmente están destinadas a atención de otras enfermedades, dijo.",
    "palabras": 278,
    "p": 0.13538028299808502,
    "riesgo": 0,
    "score": 0.1083,
    "categoria": "confiable",
    "confianza": "alta",
    "incompleto": false,
    "influyentes": {
      "falsa": [
        {
          "palabra": "evitar",
          "delta": 0.0348,
          "apariciones": 2
        },
        {
          "palabra": "día",
          "delta": 0.0254,
          "apariciones": 5
        },
        {
          "palabra": "alerta",
          "delta": 0.0169,
          "apariciones": 1
        },
        {
          "palabra": "forma",
          "delta": 0.0101,
          "apariciones": 1
        },
        {
          "palabra": "anunció",
          "delta": 0.008,
          "apariciones": 1
        }
      ],
      "confiable": [
        {
          "palabra": "indicó",
          "delta": -0.1185,
          "apariciones": 4
        },
        {
          "palabra": "mil",
          "delta": -0.0402,
          "apariciones": 3
        },
        {
          "palabra": "enero",
          "delta": -0.0381,
          "apariciones": 3
        },
        {
          "palabra": "casos",
          "delta": -0.0335,
          "apariciones": 1
        },
        {
          "palabra": "sistema",
          "delta": -0.0322,
          "apariciones": 2
        }
      ]
    },
    "indicadores": [
      {
        "id": "mayusculas",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.15,
        "mensaje": "Uso excesivo de mayúsculas (2 % de las letras).",
        "frase": "uso excesivo de mayúsculas",
        "evidencia": []
      },
      {
        "id": "exclamaciones",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.15,
        "mensaje": "Signos de exclamación repetidos (0 en total).",
        "frase": "signos de exclamación repetidos",
        "evidencia": []
      },
      {
        "id": "sensacionalista",
        "tipo": "riesgo",
        "detectado": true,
        "peso": 0.25,
        "mensaje": "Lenguaje sensacionalista: \"alerta máxima\".",
        "frase": "lenguaje sensacionalista (\"alerta máxima\")",
        "evidencia": [
          "alerta máxima"
        ]
      },
      {
        "id": "compartir",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.2,
        "mensaje": "Pide compartir el mensaje: .",
        "frase": "pide compartir el mensaje",
        "evidencia": []
      },
      {
        "id": "sinFuente",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.15,
        "mensaje": "No cita ninguna fuente: no aparece \"según\", \"informó\", \"de acuerdo con\" ni una institución.",
        "frase": "no cita ninguna fuente",
        "evidencia": []
      },
      {
        "id": "sinDatos",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.1,
        "mensaje": "No incluye fechas, cifras ni lugares que se puedan verificar.",
        "frase": "no incluye datos verificables",
        "evidencia": []
      },
      {
        "id": "fuenteOficial",
        "tipo": "positivo",
        "detectado": true,
        "peso": -0.15,
        "mensaje": "Atribuye la información a una fuente (\"gobierno de\").",
        "frase": "cita una fuente institucional",
        "evidencia": [
          "gobierno de"
        ]
      },
      {
        "id": "datosConcretos",
        "tipo": "positivo",
        "detectado": true,
        "peso": -0.1,
        "mensaje": "Incluye datos concretos: fechas, cifras, lugares.",
        "frase": "incluye fechas, cifras o lugares concretos",
        "evidencia": []
      },
      {
        "id": "tonoNeutral",
        "tipo": "positivo",
        "detectado": false,
        "peso": -0.1,
        "mensaje": "Tono neutral: sin mayúsculas excesivas, exclamaciones ni frases alarmistas.",
        "frase": "tiene un tono neutral",
        "evidencia": []
      }
    ],
    "explicacion": "El modelo estima un 14 % de probabilidad de patrones de noticia falsa. Las palabras que más influyeron fueron 'indicó', 'mil' y 'enero'. También se detectó: lenguaje sensacionalista (\"alerta máxima\"). A su favor: cita una fuente institucional e incluye fechas, cifras o lugares concretos.",
    "avisos": [],
    "desdeCache": false,
    "tiempos": {
      "prediccion": 5.2,
      "explicacion": 7.4,
      "total": 14.2
    },
    "backend": "webgl",
    "ejemplo": true
  },
  {
    "id": "ejemplo-3",
    "fecha": "2026-12-02T00:05:00.000Z",
    "titulo": "",
    "cuerpo": "Dicen que a partir del próximo mes van a cambiar las reglas para todos los que tengan cuenta en el banco. Hay que ir a actualizar los datos antes de que sea tarde.",
    "texto": "Dicen que a partir del próximo mes van a cambiar las reglas para todos los que tengan cuenta en el banco. Hay que ir a actualizar los datos antes de que sea tarde.",
    "palabras": 33,
    "p": 0.9073198437690735,
    "riesgo": 0.15,
    "score": 0.7559,
    "categoria": "verificar",
    "confianza": "baja",
    "incompleto": true,
    "influyentes": {
      "falsa": [
        {
          "palabra": "partir",
          "delta": 0.1042,
          "apariciones": 1
        },
        {
          "palabra": "tengan",
          "delta": 0.0406,
          "apariciones": 1
        },
        {
          "palabra": "cambiar",
          "delta": 0.0186,
          "apariciones": 1
        }
      ],
      "confiable": [
        {
          "palabra": "dicen",
          "delta": -0.0374,
          "apariciones": 1
        },
        {
          "palabra": "banco",
          "delta": -0.0333,
          "apariciones": 1
        },
        {
          "palabra": "mes",
          "delta": -0.0279,
          "apariciones": 1
        },
        {
          "palabra": "reglas",
          "delta": -0.027,
          "apariciones": 1
        },
        {
          "palabra": "datos",
          "delta": -0.0229,
          "apariciones": 1
        }
      ]
    },
    "indicadores": [
      {
        "id": "mayusculas",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.15,
        "mensaje": "Uso excesivo de mayúsculas (2 % de las letras).",
        "frase": "uso excesivo de mayúsculas",
        "evidencia": []
      },
      {
        "id": "exclamaciones",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.15,
        "mensaje": "Signos de exclamación repetidos (0 en total).",
        "frase": "signos de exclamación repetidos",
        "evidencia": []
      },
      {
        "id": "sensacionalista",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.25,
        "mensaje": "Lenguaje sensacionalista: .",
        "frase": "lenguaje sensacionalista ()",
        "evidencia": []
      },
      {
        "id": "compartir",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.2,
        "mensaje": "Pide compartir el mensaje: .",
        "frase": "pide compartir el mensaje",
        "evidencia": []
      },
      {
        "id": "sinFuente",
        "tipo": "riesgo",
        "detectado": true,
        "peso": 0.15,
        "mensaje": "No cita ninguna fuente: no aparece \"según\", \"informó\", \"de acuerdo con\" ni una institución.",
        "frase": "no cita ninguna fuente",
        "evidencia": []
      },
      {
        "id": "sinDatos",
        "tipo": "riesgo",
        "detectado": true,
        "peso": 0.1,
        "mensaje": "No incluye fechas, cifras ni lugares que se puedan verificar.",
        "frase": "no incluye datos verificables",
        "evidencia": []
      },
      {
        "id": "fuenteOficial",
        "tipo": "positivo",
        "detectado": false,
        "peso": -0.15,
        "mensaje": "Atribuye la información a una fuente ().",
        "frase": "cita una fuente institucional",
        "evidencia": []
      },
      {
        "id": "datosConcretos",
        "tipo": "positivo",
        "detectado": false,
        "peso": -0.1,
        "mensaje": "Incluye datos concretos: .",
        "frase": "incluye fechas, cifras o lugares concretos",
        "evidencia": []
      },
      {
        "id": "tonoNeutral",
        "tipo": "positivo",
        "detectado": true,
        "peso": -0.1,
        "mensaje": "Tono neutral: sin mayúsculas excesivas, exclamaciones ni frases alarmistas.",
        "frase": "tiene un tono neutral",
        "evidencia": []
      }
    ],
    "explicacion": "El modelo estima un 91 % de probabilidad de patrones de noticia falsa. Las palabras que más influyeron fueron 'partir', 'tengan' y 'cambiar'. También se detectó: no cita ninguna fuente y no incluye datos verificables. A su favor: tiene un tono neutral. Como el texto es corto, el resultado se marca como \"Requiere verificación\".",
    "avisos": [
      "El texto tiene menos de 50 palabras, así que el resultado siempre será \"Requiere verificación\". Agrega más contenido para un análisis más confiable."
    ],
    "desdeCache": false,
    "tiempos": {
      "prediccion": 14.9,
      "explicacion": 8.6,
      "total": 24.4
    },
    "backend": "webgl",
    "ejemplo": true
  },
  {
    "id": "ejemplo-4",
    "fecha": "2026-11-30T19:27:00.000Z",
    "titulo": "URGENTE: cura milagrosa contra la diabetes que los doctores odian",
    "cuerpo": "Impactante descubrimiento: una abuelita encontró la cura definitiva para la diabetes con solo hervir hojas de guayaba con canela y tomarlo en ayunas durante tres días. Los doctores y las farmacéuticas están furiosos porque se les acaba el negocio y por eso nadie te lo dice. Miles de personas ya dejaron sus medicinas y se sienten mejor que nunca, es increíble. No dejes que te sigan engañando, la verdad oculta por fin salió a la luz. Difúndelo, compártelo y pásalo a todos los que tengan algún familiar enfermo, que todos se enteren antes de que lo eliminen de internet!!!",
    "texto": "URGENTE: cura milagrosa contra la diabetes que los doctores odian. Impactante descubrimiento: una abuelita encontró la cura definitiva para la diabetes con solo hervir hojas de guayaba con canela y tomarlo en ayunas durante tres días. Los doctores y las farmacéuticas están furiosos porque se les acaba el negocio y por eso nadie te lo dice. Miles de personas ya dejaron sus medicinas y se sienten mejor que nunca, es increíble. No dejes que te sigan engañando, la verdad oculta por fin salió a la luz. Difúndelo, compártelo y pásalo a todos los que tengan algún familiar enfermo, que todos se enteren antes de que lo eliminen de internet!!!",
    "palabras": 109,
    "p": 0.9370781779289246,
    "riesgo": 0.85,
    "score": 0.9197,
    "categoria": "falsa",
    "confianza": "alta",
    "incompleto": false,
    "influyentes": {
      "falsa": [
        {
          "palabra": "nadie",
          "delta": 0.0169,
          "apariciones": 1
        },
        {
          "palabra": "sienten",
          "delta": 0.0135,
          "apariciones": 1
        },
        {
          "palabra": "fin",
          "delta": 0.012,
          "apariciones": 1
        },
        {
          "palabra": "acaba",
          "delta": 0.0118,
          "apariciones": 1
        },
        {
          "palabra": "verdad",
          "delta": 0.0116,
          "apariciones": 1
        }
      ],
      "confiable": [
        {
          "palabra": "tres",
          "delta": -0.0117,
          "apariciones": 1
        },
        {
          "palabra": "negocio",
          "delta": -0.0112,
          "apariciones": 1
        },
        {
          "palabra": "internet",
          "delta": -0.009,
          "apariciones": 1
        },
        {
          "palabra": "algún",
          "delta": -0.0089,
          "apariciones": 1
        },
        {
          "palabra": "familiar",
          "delta": -0.0089,
          "apariciones": 1
        }
      ]
    },
    "indicadores": [
      {
        "id": "mayusculas",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.15,
        "mensaje": "Uso excesivo de mayúsculas (2 % de las letras; palabras como \"URGENTE\").",
        "frase": "uso excesivo de mayúsculas",
        "evidencia": [
          "URGENTE"
        ]
      },
      {
        "id": "exclamaciones",
        "tipo": "riesgo",
        "detectado": true,
        "peso": 0.15,
        "mensaje": "Signos de exclamación repetidos (3 en total).",
        "frase": "signos de exclamación repetidos",
        "evidencia": []
      },
      {
        "id": "sensacionalista",
        "tipo": "riesgo",
        "detectado": true,
        "peso": 0.25,
        "mensaje": "Lenguaje sensacionalista: \"urgente\", \"milagrosa\", \"impactante\".",
        "frase": "lenguaje sensacionalista (\"urgente\", \"milagrosa\")",
        "evidencia": [
          "urgente",
          "milagrosa",
          "impactante",
          "cura definitiva",
          "nadie te lo dice",
          "increíble",
          "la verdad oculta",
          "antes de que lo eliminen"
        ]
      },
      {
        "id": "compartir",
        "tipo": "riesgo",
        "detectado": true,
        "peso": 0.2,
        "mensaje": "Pide compartir el mensaje: \"difúndelo\", \"compártelo\", \"pásalo\".",
        "frase": "pide compartir el mensaje",
        "evidencia": [
          "difúndelo",
          "compártelo",
          "pásalo",
          "que todos se enteren"
        ]
      },
      {
        "id": "sinFuente",
        "tipo": "riesgo",
        "detectado": true,
        "peso": 0.15,
        "mensaje": "No cita ninguna fuente: no aparece \"según\", \"informó\", \"de acuerdo con\" ni una institución.",
        "frase": "no cita ninguna fuente",
        "evidencia": []
      },
      {
        "id": "sinDatos",
        "tipo": "riesgo",
        "detectado": true,
        "peso": 0.1,
        "mensaje": "No incluye fechas, cifras ni lugares que se puedan verificar.",
        "frase": "no incluye datos verificables",
        "evidencia": []
      },
      {
        "id": "fuenteOficial",
        "tipo": "positivo",
        "detectado": false,
        "peso": -0.15,
        "mensaje": "Atribuye la información a una fuente ().",
        "frase": "cita una fuente institucional",
        "evidencia": []
      },
      {
        "id": "datosConcretos",
        "tipo": "positivo",
        "detectado": false,
        "peso": -0.1,
        "mensaje": "Incluye datos concretos: .",
        "frase": "incluye fechas, cifras o lugares concretos",
        "evidencia": []
      },
      {
        "id": "tonoNeutral",
        "tipo": "positivo",
        "detectado": false,
        "peso": -0.1,
        "mensaje": "Tono neutral: sin mayúsculas excesivas, exclamaciones ni frases alarmistas.",
        "frase": "tiene un tono neutral",
        "evidencia": []
      }
    ],
    "explicacion": "El modelo estima un 94 % de probabilidad de patrones de noticia falsa. Las palabras que más influyeron fueron 'nadie', 'sienten' y 'fin'. También se detectó: signos de exclamación repetidos, lenguaje sensacionalista (\"urgente\", \"milagrosa\"), pide compartir el mensaje, no cita ninguna fuente y no incluye datos verificables.",
    "avisos": [],
    "desdeCache": false,
    "tiempos": {
      "prediccion": 4.8,
      "explicacion": 6.7,
      "total": 14.4
    },
    "backend": "webgl",
    "ejemplo": true
  },
  {
    "id": "ejemplo-5",
    "fecha": "2026-11-28T16:51:00.000Z",
    "titulo": "El censo poblacional 2018 tendrá un costo de $350.000 millones",
    "cuerpo": "La primera fase del censo será virtual y solo hasta abril próximo iniciarán las encuestas puerta a puerta. Este martes 9 de enero iniciará la primera etapa correspondiente a la recolección de información del Censo Nacional de Población y Vivienda de 2018.\n\nLa inversión para la realización del Censo es de 350.000 millones de pesos, con vigencias futuras del 2016 y 2017, informó este lunes festivo Caracol Radio.\n\nLa primera fase del proceso será virtual y solo hasta abril próximo iniciará la etapa en la que se realizarán las encuestas puerta a puerta y persona a persona en todo el territorio nacional, proceso que finalizará en junio.\n\nSegún Mauricio Perfetti, director del Departamento Administrativo Nacional de Estadística (Dane), los funcionarios del Estado deberán participar obligatoriamente en esta etapa virtual, mientras que las demás personas podrán optar por esta alternativa voluntariamente.\n\nLos primeros departamentos y ciudades en ser censados presencialmente serán los que albergan cerca de 60% de la población de Colombia.\n\nCabe recordar que con dos días de anterioridad aproximadamente se notificará la fecha del censo, para que quien vaya a atender al encuestador pueda ajustar su horario de trabajo y preparar la información de cada integrante del hogar. Se debe tener en la cuenta que dicha persona debe ser mayor de 18 años.\n\nAdemás, si por motivos de fuerza mayor el día de la visita no hay nadie en el hogar, el censista reprogramará la visita para el día siguiente. El intento del censo se hará máximo dos veces adicionales a la primera.\n\nEn caso de que no se atiendan las visitas y tampoco se haya realizado el eCenso, tras una investigación, el Dane podrá imponer las multas correspondientes.",
    "texto": "El censo poblacional 2018 tendrá un costo de $350.000 millones. La primera fase del censo será virtual y solo hasta abril próximo iniciarán las encuestas puerta a puerta. Este martes 9 de enero iniciará la primera etapa correspondiente a la recolección de información del Censo Nacional de Población y Vivienda de 2018.\n\nLa inversión para la realización del Censo es de 350.000 millones de pesos, con vigencias futuras del 2016 y 2017, informó este lunes festivo Caracol Radio.\n\nLa primera fase del proceso será virtual y solo hasta abril próximo iniciará la etapa en la que se realizarán las encuestas puerta a puerta y persona a persona en todo el territorio nacional, proceso que finalizará en junio.\n\nSegún Mauricio Perfetti, director del Departamento Administrativo Nacional de Estadística (Dane), los funcionarios del Estado deberán participar obligatoriamente en esta etapa virtual, mientras que las demás personas podrán optar por esta alternativa voluntariamente.\n\nLos primeros departamentos y ciudades en ser censados presencialmente serán los que albergan cerca de 60% de la población de Colombia.\n\nCabe recordar que con dos días de anterioridad aproximadamente se notificará la fecha del censo, para que quien vaya a atender al encuestador pueda ajustar su horario de trabajo y preparar la información de cada integrante del hogar. Se debe tener en la cuenta que dicha persona debe ser mayor de 18 años.\n\nAdemás, si por motivos de fuerza mayor el día de la visita no hay nadie en el hogar, el censista reprogramará la visita para el día siguiente. El intento del censo se hará máximo dos veces adicionales a la primera.\n\nEn caso de que no se atiendan las visitas y tampoco se haya realizado el eCenso, tras una investigación, el Dane podrá imponer las multas correspondientes.",
    "palabras": 290,
    "p": 0.07191261649131775,
    "riesgo": 0,
    "score": 0.0575,
    "categoria": "confiable",
    "confianza": "alta",
    "incompleto": false,
    "influyentes": {
      "falsa": [
        {
          "palabra": "será",
          "delta": 0.0232,
          "apariciones": 2
        },
        {
          "palabra": "persona",
          "delta": 0.0201,
          "apariciones": 3
        },
        {
          "palabra": "solo",
          "delta": 0.0127,
          "apariciones": 2
        },
        {
          "palabra": "fase",
          "delta": 0.0126,
          "apariciones": 2
        },
        {
          "palabra": "demás",
          "delta": 0.0061,
          "apariciones": 1
        }
      ],
      "confiable": [
        {
          "palabra": "abril",
          "delta": -0.0405,
          "apariciones": 2
        },
        {
          "palabra": "virtual",
          "delta": -0.0338,
          "apariciones": 3
        },
        {
          "palabra": "millones",
          "delta": -0.0301,
          "apariciones": 2
        },
        {
          "palabra": "primera",
          "delta": -0.0272,
          "apariciones": 4
        },
        {
          "palabra": "etapa",
          "delta": -0.021,
          "apariciones": 3
        }
      ]
    },
    "indicadores": [
      {
        "id": "mayusculas",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.15,
        "mensaje": "Uso excesivo de mayúsculas (2 % de las letras).",
        "frase": "uso excesivo de mayúsculas",
        "evidencia": []
      },
      {
        "id": "exclamaciones",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.15,
        "mensaje": "Signos de exclamación repetidos (0 en total).",
        "frase": "signos de exclamación repetidos",
        "evidencia": []
      },
      {
        "id": "sensacionalista",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.25,
        "mensaje": "Lenguaje sensacionalista: .",
        "frase": "lenguaje sensacionalista ()",
        "evidencia": []
      },
      {
        "id": "compartir",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.2,
        "mensaje": "Pide compartir el mensaje: .",
        "frase": "pide compartir el mensaje",
        "evidencia": []
      },
      {
        "id": "sinFuente",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.15,
        "mensaje": "No cita ninguna fuente: no aparece \"según\", \"informó\", \"de acuerdo con\" ni una institución.",
        "frase": "no cita ninguna fuente",
        "evidencia": []
      },
      {
        "id": "sinDatos",
        "tipo": "riesgo",
        "detectado": false,
        "peso": 0.1,
        "mensaje": "No incluye fechas, cifras ni lugares que se puedan verificar.",
        "frase": "no incluye datos verificables",
        "evidencia": []
      },
      {
        "id": "fuenteOficial",
        "tipo": "positivo",
        "detectado": false,
        "peso": -0.15,
        "mensaje": "Atribuye la información a una fuente ().",
        "frase": "cita una fuente institucional",
        "evidencia": []
      },
      {
        "id": "datosConcretos",
        "tipo": "positivo",
        "detectado": true,
        "peso": -0.1,
        "mensaje": "Incluye datos concretos: fechas, cifras, lugares.",
        "frase": "incluye fechas, cifras o lugares concretos",
        "evidencia": []
      },
      {
        "id": "tonoNeutral",
        "tipo": "positivo",
        "detectado": true,
        "peso": -0.1,
        "mensaje": "Tono neutral: sin mayúsculas excesivas, exclamaciones ni frases alarmistas.",
        "frase": "tiene un tono neutral",
        "evidencia": []
      }
    ],
    "explicacion": "El modelo estima un 7 % de probabilidad de patrones de noticia falsa. Las palabras que más influyeron fueron 'abril', 'virtual' y 'millones'. A su favor: incluye fechas, cifras o lugares concretos y tiene un tono neutral.",
    "avisos": [],
    "desdeCache": false,
    "tiempos": {
      "prediccion": 8.8,
      "explicacion": 7.3,
      "total": 17.5
    },
    "backend": "webgl",
    "ejemplo": true
  }
];
