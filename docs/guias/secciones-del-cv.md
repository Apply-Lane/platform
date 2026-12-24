# Sumar una sección al CV

Para T06 y todo ticket que haga editable una sección. El guardado, la vista previa, los avisos y la guardia de salida ya funcionan para el documento entero: una sección nueva no los toca.

**En el papel** (`back/src/cv/template/`):

1. `sections/<sección>.ts` con un `TemplateSection`: `render` devuelve una lista de `{ title, html }`, vacía si no hay nada para mostrar. El título va como texto, porque lo escapa el template. En el `html`, todo texto pasa por `prose` o `escapeHtml` y todo link por `link` (`html.ts`). Cada elemento lleva su `data-id`. Un elemento con título, fechas y bullets se arma con `renderEntry` (`entry.ts`) y las fechas con `formatDateRange` (`dates.ts`): `sections/experience.ts` es el ejemplo.
2. Sumarla a `SECTIONS` en `cv-template.ts`, en el orden del papel, con sus estilos en `css()`. Los cortes de página se deciden ahí, con `break-inside`, `break-after`, `orphans` y `widows`: la vista previa los lee del CSS ya calculado. `e2e/tests/cv-page-breaks.spec.ts` compara esos cortes con los de un PDF: sumar la sección a `e2e/generated-cvs.ts`.
3. Subir `CV_TEMPLATE_VERSION` si cambia lo que se ve en el papel de un CV que ya existe.
4. Test en `cv-template.spec.ts`. Lo que avisa un elemento (formato, campo obligatorio vacío y fechas, con `dateRange`) va en `cv-warnings.ts`: se avisa y se guarda igual. Hasta dónde llega un aviso está en el ADR-0005, actualización del 2026-12-24, a confirmar por el equipo.

**En el editor** (`front/src/cv-editor/`):

1. `sections/<sección>-section.tsx`:

   ```tsx
   export function SummarySection() {
     const [summary, changeSummary] = useSection('summary');
     return (
       <EditorSection title="Resumen">
         <CvTextField
           path="summary.text"
           label="Resumen"
           hideLabel
           multiline
           value={summary?.text}
           onChange={(text) => changeSummary((current) => ({ id: current?.id ?? crypto.randomUUID(), text }))}
         />
       </EditorSection>
     );
   }
   ```

2. Sumarla a `EDITOR_SECTIONS` en `sections/index.ts`.
3. Test en `sections/<sección>-section.test.tsx`, con `openEditor` de `test-editor.tsx`, y recorrido en `e2e/tests/cv-<sección>.spec.ts`.

**Una sección con lista** (educación, proyectos, certificaciones) se arma con estas piezas, sin tocarlas. `sections/experience-section.tsx` es el ejemplo:

```tsx
<ItemList
  noun="puesto"
  items={experience}
  onChange={changeExperience}
  create={emptyJob}
  addAt="start"
  confirmRemoval={confirmRemoval}
>
  {(job, { index, change }) => (
    <>
      <CvTextField
        path={`experience.${index}.role`}
        label="Título del puesto"
        missing="Falta el título del puesto."
        value={job.role}
        onChange={(role) => change((current) => ({ ...current, role }))}
      />
      <BulletList
        path={`experience.${index}.bullets`}
        bullets={job.bullets}
        onChange={(update) => change((current) => ({ ...current, bullets: update(current.bullets) }))}
      />
    </>
  )}
</ItemList>
```

- **`ItemList`** (`items/item-list.tsx`) agrega, reordena con botones o arrastrando, borra, anima, lleva el foco y anuncia. `noun` va en singular y sin artículo, porque arma «Subir puesto 2» y «Agregar puesto». `confirmRemoval` devuelve la pregunta, o nada para borrar directo. `addAt="start"` es para las que van de lo más reciente a lo más antiguo: el nuevo va primero y el botón, arriba de la lista. `nested` es para una lista adentro de un elemento.
- **`BulletList`** (`items/bullet-list.tsx`): los bullets de un elemento. Pegar varios renglones arma un bullet por renglón y les saca las viñetas, Enter sigue en uno nuevo y Backspace al principio lo une con el anterior.
- **`DateRangeField`** (`dates/date-range-field.tsx`): inicio, fin y «sigue en curso», con el texto de `currentLabel`. Para una fecha sola, `DateField`. Los dos aceptan un dato opcional. Una fecha a medio escribir queda en el campo, con un aviso que lo dice, y en el documento sigue la última completa, porque el back rechazaría el CV entero. Se vacía al borrar el mes y el año.
- **`warning`** y **`missing`** son los textos de un valor que no es válido y de un campo obligatorio vacío: cuál se muestra lo decide el código del aviso. En un elemento recién agregado lo que falta se muestra al salir de él, no mientras se carga. Un aviso que aparece al salir de un campo espera con `afterPress` (`after-press.ts`) a que se suelte el mouse: si no, corre la página y el clic se pierde.

Reglas:

- **Un cambio se calcula del valor actual** (`change((current) => …)`), no del que se leyó al renderizar, y devuelve un objeto nuevo sin mutar el anterior: así se sabe qué falta guardar.
- **Los elementos de una lista se buscan por `id`**, que genera `crypto.randomUUID()` al crearlos y no cambia más, tampoco al reordenar.
- **`path` es la ruta del dato en el documento**, con el índice actual en las listas (`contact.links.0.url`). Con ella el campo muestra su aviso o su error.
- **Todo texto del CV se edita con `CvTextField`.** Es texto simple hasta que cierre S3 (#9).
- Los botones del editor (deshacer, exportar) van en la barra, `toolbar` de `EditorLayout`.
