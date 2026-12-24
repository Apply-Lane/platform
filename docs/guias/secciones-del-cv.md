# Sumar una sección al CV

Para T05, T06 y todo ticket que haga editable una sección. El guardado, la vista previa, los avisos y la guardia de salida ya funcionan para el documento entero: una sección nueva no los toca.

**En el papel** (`back/src/cv/template/`):

1. `sections/<sección>.ts` con un `TemplateSection`: `render` devuelve una lista de `{ title, html }`, vacía si no hay nada para mostrar. El título va como texto, porque lo escapa el template. En el `html`, todo texto pasa por `prose` o `escapeHtml` y todo link por `link` (`html.ts`). Cada elemento lleva su `data-id`.
2. Sumarla a `SECTIONS` en `cv-template.ts`, en el orden del papel, con sus estilos en `css()`. Los cortes de página se deciden ahí, con `break-inside`, `break-after`, `orphans` y `widows`: la vista previa los lee del CSS ya calculado. `e2e/tests/cv-page-breaks.spec.ts` compara esos cortes con los de un PDF: sumar la sección a `e2e/generated-cvs.ts`. `e2e/tests/cv-pdf-text.spec.ts` compara todo el texto del PDF exportado con el que tiene que decir, y falla hasta que la sección suma el suyo a `SECTIONS` en `e2e/paper-text.ts`.
3. Subir `CV_TEMPLATE_VERSION` si cambia lo que se ve en el papel de un CV que ya existe.
4. Test en `cv-template.spec.ts`. Si un campo avisa por formato, la regla va en `cv-warnings.ts`.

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
3. Test en `cv-editor.test.tsx` y recorrido en `e2e/tests/cv-editor.spec.ts`.

Reglas:

- **Un cambio se calcula del valor actual** (`change((current) => …)`), no del que se leyó al renderizar, y devuelve un objeto nuevo sin mutar el anterior: así se sabe qué falta guardar.
- **Los elementos de una lista se buscan por `id`**, que genera `crypto.randomUUID()` al crearlos y no cambia más. `Links`, en `contact-section.tsx`, es el ejemplo: agregar, editar, quitar y a dónde va el foco.
- **`path` es la ruta del dato en el documento**, con el índice actual en las listas (`contact.links.0.url`). Con ella el campo muestra su aviso o su error.
- **Todo texto del CV se edita con `CvTextField`.** Es texto simple hasta que cierre S3 (#9).
- Los botones del editor (exportar, deshacer) van en la barra, `toolbar.tsx`.
