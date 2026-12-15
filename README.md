# Herramientas de seguridad corporativa

Tres utilidades estáticas para el trabajo de consultoría en seguridad. Se abren en el navegador, no tienen servidor y no envían lo que se escribe: la lista, el tablero y el borrador quedan en el almacenamiento local de ese navegador.

[Williams Caldera · Consultoría en seguridad corporativa](https://williamscaldera.github.io)

## Herramientas

### Calculadora de matriz de riesgo

`matriz-de-riesgo/`

Se anota un riesgo con probabilidad e impacto, ambos del 1 al 5. La puntuación es el producto de esos dos valores. La calculadora asigna el nivel con esta regla:

| Puntuación | Nivel |
| --- | --- |
| 1 a 4 | Bajo |
| 5 a 9 | Medio |
| 10 a 16 | Alto |
| 17 a 25 | Crítico |

Con enteros del 1 al 5 las puntuaciones críticas posibles son 20 y 25. El mapa 5×5 cuenta cuántos riesgos de la lista caen en cada celda. La lista se ordena por prioridad (crítico, alto, medio, bajo y, dentro del mismo nivel, por puntuación). Se puede exportar un CSV con separador punto y coma, en UTF-8, y la lista se guarda en este navegador.

### Tablero de estado de cámaras CCTV

`tablero-cctv/`

Acepta un CSV con las columnas zona, cámara y estado (`operativa`, `no operativa` o `falla`), pegado o subido, y también el alta manual. El tablero suma las cámaras y calcula la operatividad así: cámaras operativas dividido entre el total. Muestra ese porcentaje por zona y en el conjunto, junto con la fracción exacta.

La etiqueta sale de dos umbrales que define quien usa el tablero. Los valores iniciales son 95 % para ÓPTIMO y 80 % para ACEPTABLE; no describen un estándar del sector y se pueden cambiar:

- **ÓPTIMO**, si el porcentaje exacto es mayor o igual que el primer umbral.
- **ACEPTABLE**, si llega al segundo umbral y queda por debajo del primero.
- **CRÍTICO**, si queda por debajo del segundo.
- **Sin datos**, cuando no hay cámaras.

El gráfico de barras usa el mismo porcentaje. El único archivo de muestra es [`tablero-cctv/datos-de-ejemplo.csv`](tablero-cctv/datos-de-ejemplo.csv), marcado como datos de ejemplo de una instalación ficticia. Esas filas no son un inventario ni una medición.

### Generador de informe de incidente

`informe-de-incidente/`

El formulario pide fecha, hora, lugar, tipo, descripción, personas, acciones tomadas, evidencias y recomendaciones. La vista previa se puede imprimir o guardar como PDF desde el diálogo de impresión del navegador, y el mismo contenido se copia como texto.

La casilla de redacción formal viene apagada. Si se activa, una plantilla local reordena los campos ya escritos en párrafos. No hay clave de API ni llamada a un servicio de IA. La plantilla no rellena datos que el formulario no tenga.

## Publicar en GitHub Pages

El sitio está en la raíz del repositorio: `index.html` enlaza cada herramienta y `.nojekyll` evita que GitHub Pages lo procese con Jekyll.

1. En el repositorio, abra **Settings → Pages**.
2. En **Build and deployment**, elija **Deploy from a branch**.
3. Rama `main`, carpeta `/ (root)`, y guarde.

La dirección del sitio de proyecto queda en `https://williamscaldera.github.io/herramientas-ia-seguridad/`. Los enlaces son relativos, así que también funcionan si se abre `index.html` en el equipo.

## Comprobaciones

```bash
node --test
```

## Tipografía

La interfaz usa [Inter](https://github.com/rsms/inter), © 2016 The Inter Project Authors, con licencia SIL Open Font License 1.1. El texto de la licencia está en [`fonts/OFL.txt`](fonts/OFL.txt). El archivo de la fuente va en el repositorio para no pedirla a un servicio externo.

## Licencia

MIT. Vea [LICENSE](LICENSE).
