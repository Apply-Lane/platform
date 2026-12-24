# Sumar una sección al CV

Para todo ticket que haga editable una sección. El guardado, la vista previa, los avisos y la guardia de salida ya funcionan para el documento entero: una sección nueva no los toca.

**En el papel** (`back/src/cv/template/`):

1. `sections/<sección>.ts` con un `TemplateSection`: `render` devuelve una lista de `{ title, html }`, vacía si no hay nada para mostrar. El título va como texto, porque lo escapa el template. En el `html`, todo texto pasa por `prose` o `escapeHtml` y todo link por `address` (`html.ts`). Cada elemento lleva su `data-id`: `element` lo pone en un párrafo o en un texto suelto (`sections/skills.ts`). Un elemento con título, fechas, detalle, link y bullets se arma con `renderEntry` (`entry.ts`) y las fechas con `formatDateRange` o `formatPartialDate` (`dates.ts`): `sections/projects.ts` es el ejemplo.
2. Sumarla a `SECTIONS` en `cv-template.ts`, en el orden del papel (hoy el del esquema, provisorio), con sus estilos en `css()`. Los cortes de página se deciden ahí, con `break-inside`, `break-after`, `orphans` y `widows`: la vista previa los lee del CSS ya calculado. `e2e/tests/cv-page-breaks.spec.ts` compara esos cortes con los de un PDF: sumar la sección a `e2e/generated-cvs.ts`. `e2e/tests/cv-pdf-text.spec.ts` compara todo el texto del PDF exportado con el que tiene que decir, y falla hasta que la sección suma el suyo a `SECTIONS` en `e2e/paper-text.ts`.
3. Subir `CV_TEMPLATE_VERSION` si cambia lo que se ve en el papel de un CV que ya existe.
4. Test en `cv-template.spec.ts`. Lo que avisa un elemento (formato, campo obligatorio vacío y fechas, con `dateRange`) va en `cv-warnings.ts`: se avisa y se guarda igual. Hasta dónde llega un aviso está en el ADR-0005, actualización del 2026-12-24, a confirmar por el equipo.

**En el editor** (`front/src/cv-editor/`):

1. `sections/<sección>-section.tsx`:

   ```tsx
   export function SummarySection() {
     const [summary, changeSummary] = useSection('summary');
     return (
       <EditorSection path="summary" item={summary?.id} title="Resumen">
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
3. Test en `sections/<sección>-section.test.tsx`, con `openEditor` de `test-editor.tsx`, y recorrido en `e2e/tests/cv-sections.spec.ts`, junto con los de las demás. Uno largo va en su archivo, como `cv-experience.spec.ts`.

**Una sección con lista** se arma con estas piezas. Si una no alcanza, se mejora ahí para todas. `sections/experience-section.tsx` es el ejemplo:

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

- **`ItemList`** (`items/item-list.tsx`) agrega, reordena con botones o arrastrando, borra, anima, lleva el foco y anuncia. `noun` va en singular y sin artículo, porque arma «Subir puesto 2» y «Agregar puesto». `confirmRemoval` devuelve la pregunta, o nada para borrar directo. `addAt="start"` es para las que van de lo más reciente a lo más antiguo: el nuevo va primero y el botón, arriba de la lista. `nested` es para una lista adentro de un elemento. `of` dice de qué es la lista, para que sus botones no se llamen igual que los de otra: «Subir elemento 1 de «Premios»». En una lista dentro de un elemento sale solo: «Subir bullet 1 de puesto 2».
- **`removalQuestion`** (`items/removal-question.ts`) arma esa pregunta con cuántos elementos se borran también: con cero, no pregunta. Se cuentan solo los que tienen algo escrito, con `countFilled`. La excepción es borrar una sección del usuario, que cuenta todos: el ticket pide confirmar si tiene elementos.
- **`BulletList`** (`items/bullet-list.tsx`): los bullets de un elemento. Pegar varios renglones arma un bullet por renglón y les saca las viñetas, Enter sigue en uno nuevo y Backspace al principio lo une con el anterior.
- **`TextList`** (`items/text-list.tsx`): cualquier lista de textos que se escribe de corrido, como los bullets y las skills. `rules` dice qué separa un elemento de otro al tipear y al pegar: en las skills, una coma o un renglón, salvo dentro de un paréntesis o entre dos dígitos (`items/skill-text.ts`). `inline` pone todo en un renglón, para textos cortos.
- **`CvNamesField`** (`cv-names-field.tsx`): nombres sin `id` en un solo campo, separados por comas, como las tecnologías de un proyecto. Uno que ya tenía una coma no se parte.
- **`CvLinkField`** (`cv-link-field.tsx`): un link, con su aviso.
- **`DateRangeField`** (`dates/date-range-field.tsx`): inicio, fin y «sigue en curso», con el texto de `currentLabel`. Para una fecha sola, `DateField`, con el aviso de `useFieldProblem`: `sections/certifications-section.tsx`. Los dos aceptan un dato opcional. Una fecha a medio escribir queda en el campo, con un aviso que lo dice, y en el documento sigue la última completa, porque el back rechazaría el CV entero. Se vacía al borrar el mes y el año.
- **`warning`** y **`missing`** son los textos de un valor que no es válido y de un campo obligatorio vacío: cuál se muestra lo decide el código del aviso. En un elemento recién agregado lo que falta se muestra al salir de él, no mientras se carga. Un aviso que aparece al salir de un campo espera con `afterPress` (`after-press.ts`) a que se suelte el mouse: si no, corre la página y el clic se pierde.

Reglas:

- **Un cambio se calcula del valor actual** (`change((current) => …)`), no del que se leyó al renderizar, y devuelve un objeto nuevo sin mutar el anterior: así se sabe qué falta guardar.
- **Los elementos de una lista se buscan por `id`**, que genera `crypto.randomUUID()` al crearlos y no cambia más, tampoco al reordenar.
- **`path` es la ruta del dato en el documento**, con el índice actual en las listas (`contact.links.0.url`). Con ella el campo muestra su aviso o su error.
  También es como lo encuentra `reveal`: un control que no sea de estas piezas lleva `data-path` con su ruta, y un elemento fuera de `ItemList`, `data-item` con su `id`.
- **Todo texto del CV se edita con `CvTextField`.** Es texto simple hasta que cierre S3 (#9).
- Los botones del editor (exportar, deshacer) van en la barra, `toolbar.tsx`.

## Las secciones que suma el usuario

`customSections` es una lista de secciones, cada una con su `id`, su título y sus elementos (`sections/custom-sections.tsx` en el editor, `sections/custom-sections.ts` en el papel). Van después de las fijas, en el orden en que se agregaron.

- **El título sale en el papel con las palabras del usuario, en mayúsculas como los demás y sin traducir**: «iOS» se imprime «IOS». Es provisorio y lo confirma el equipo. Se dejó así porque dos estilos de título en el mismo papel parecerían un error. Puede repetirse o ser el de una fija: la sección se reconoce por su `id`, nunca por su título.
- **Sin título, la sección se guarda y no sale en el papel** (provisorio, T06b). El campo lo dice, con un aviso como el de cualquier campo obligatorio, y si tiene algo cargado también un aviso junto a la vista previa que lleva a ella (`preview/untitled-sections.tsx`). Rechazar el guardado frenaría también el resto de las ediciones, porque se manda el documento entero. Imprimirla sin título dejaría sus elementos como si fueran de la sección de arriba.

## Llevar el foco a un elemento

`reveal(target)` (`reveal.ts`) lleva el foco a un elemento del CV y lo deja a la vista. Sirve con el editor en pantalla, para cualquier sección, y devuelve si encontró algo.

- `target` es el `id` de un elemento o una ruta: de un campo (`experience.0.role`), de un elemento (`experience.0`), de una lista (`experience.0.bullets`) o de una sección (`experience`). Si el dato se leyó de un CV que pudo cambiar, conviene el `id`: el índice de una ruta puede ser ya el de otro elemento.
- El foco va al campo. Con un elemento de varios campos, va al elemento, salvo que ya esté adentro de él; con uno de un solo campo, como un bullet, a ese campo.
- **Si ya no existe**, un `id` no hace nada, y una ruta lleva a lo que lo contenía: el puesto o la sección. Nunca a otro elemento de la misma lista.
- **Desde otra pantalla**, el link lleva el `target` después del `#`: `` `${editorPath(id)}#${bullet.id}` ``. El editor lo lee al abrirse, con los borradores ya retomados. Si el `#` cambia con el editor ya abierto no hace nada: ahí se llama a `reveal`.
