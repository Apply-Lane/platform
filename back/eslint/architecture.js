// Reglas de arquitectura del back (ADR-0006), como plugin local de ESLint.
//
//   apply-lane/module-boundaries  Desde afuera de un módulo solo se importa su `index.ts`, y un
//                                 módulo no importa la raíz de composición.
//   apply-lane/table-owner        Solo el módulo dueño de una tabla (o vista) la toca, y nunca desde
//                                 un controlador. El dueño se declara en prisma/schema.prisma con
//                                 `/// @module <carpeta>`. Necesita linting con tipos: reconoce el
//                                 cliente de Prisma por su tipo, no por el nombre de la variable.
//
// Un «módulo» es una carpeta de primer nivel bajo `root`. Los archivos sueltos en `root` (app.ts,
// main.ts…) son la raíz de composición: entran a los módulos por su `index.ts`. `internal` asigna
// carpetas sin interfaz propia a un módulo dueño (`generated`, el cliente de Prisma, es de `prisma`).
//
// Lo que no ven: imports por alias de `paths` (hoy no hay), `import()` con una expresión que no es
// texto fijo, y un delegado de Prisma que llega ya tipado (por ejemplo, un parámetro
// `Prisma.AccountDelegate`). Eso queda para la revisión (ADR-0006, «Consecuencias»).
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const RULE_SUFFIX = 'Regla apply-lane/{{rule}} (ADR-0006).';

/** `root` y `schema` pueden venir absolutos (recomendado) o relativos a donde corre ESLint. */
function resolveOption(context, value, fallback) {
  return path.resolve(context.cwd, value ?? fallback);
}

/** Módulo al que pertenece una ruta: '' si es un archivo suelto en `root`, null si está fuera. */
function moduleOf(root, file) {
  const rel = path.relative(root, file);
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  const segments = rel.split(path.sep);
  if (segments.length > 1) return segments[0];
  // `import '../account'`: la carpeta sola, sin archivo. Es el módulo, no la raíz.
  return path.extname(segments[0]) === '' ? segments[0] : '';
}

/** Lo común a las dos reglas: opciones resueltas y el módulo del archivo que se lintea. */
function setup(context, { schemaFallback } = {}) {
  const options = context.options[0] ?? {};
  const root = resolveOption(context, options.root, 'src');
  return {
    options,
    root,
    schema: schemaFallback && resolveOption(context, options.schema, schemaFallback),
    file: context.filename,
    fileModule: moduleOf(root, context.filename),
  };
}

function withSuffix(messages) {
  return Object.fromEntries(Object.entries(messages).map(([id, text]) => [id, `${text} ${RULE_SUFFIX}`]));
}

const optionsSchema = (properties) => [{ type: 'object', properties, additionalProperties: false }];

function toPosix(p) {
  return p.split(path.sep).join('/');
}

/** El texto fijo de un import: un literal, o un template literal sin expresiones. */
function staticSource(node) {
  if (!node) return null;
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked;
  return null;
}

const moduleBoundaries = {
  meta: {
    type: 'problem',
    docs: { description: 'Desde afuera de un módulo solo se importa su index.ts (ADR-0006).' },
    schema: optionsSchema({
      root: { type: 'string' },
      internal: { type: 'object', additionalProperties: { type: 'string' } },
    }),
    messages: withSuffix({
      internal:
        'Importás «{{source}}», que es interno del módulo «{{module}}». Desde afuera de un módulo se usa solo su interfaz: «{{suggestion}}». Si falta algo ahí, exportalo desde ese index.ts.',
      compositionRoot:
        'Importás «{{source}}», que es de la raíz de composición. Un módulo no depende de la raíz: es la raíz la que arma los módulos.',
    }),
  },
  create(context) {
    const { options, root, file, fileModule } = setup(context);
    if (fileModule === null) return {};
    const internal = options.internal ?? {};
    const ownerOf = (folder) => internal[folder] ?? folder;

    function check(sourceNode) {
      const source = staticSource(sourceNode);
      if (source === null || !source.startsWith('.')) return;
      const target = path.resolve(path.dirname(file), source);
      const to = moduleOf(root, target);
      if (to === null) return;
      const report = (messageId, data) =>
        context.report({ node: sourceNode, messageId, data: { source, rule: 'module-boundaries', ...data } });
      if (to === '') {
        if (fileModule !== '') report('compositionRoot');
        return;
      }
      const owner = ownerOf(to);
      if (fileModule !== '' && ownerOf(fileModule) === owner) return;
      const publicIndex = path.join(root, owner, 'index');
      if (target.replace(/\.(js|ts)$/, '') === publicIndex) return;
      let suggestion = toPosix(path.relative(path.dirname(file), `${publicIndex}.js`));
      if (!suggestion.startsWith('.')) suggestion = `./${suggestion}`;
      report('internal', { module: owner, suggestion });
    }

    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      // `import('../x.js').Tipo` en una posición de tipo.
      TSImportType: (node) => check(node.argument?.type === 'TSLiteralType' ? node.argument.literal : node.argument),
    };
  },
};

const schemaCache = new Map();

/** Tablas y vistas del esquema: delegado de Prisma (`account`) → { model, module }. */
function readSchema(schemaPath) {
  const mtime = statSync(schemaPath).mtimeMs;
  const cached = schemaCache.get(schemaPath);
  if (cached && cached.mtime === mtime) return cached.tables;
  const tables = new Map();
  let docs = [];
  for (const line of readFileSync(schemaPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('///')) {
      docs.push(trimmed);
      continue;
    }
    const block = /^(?:model|view)\s+(\w+)\s*\{/.exec(trimmed);
    if (block) {
      const tag = docs.map((d) => /@module\s+([\w-]+)/.exec(d)).find(Boolean);
      const name = block[1];
      tables.set(name[0].toLowerCase() + name.slice(1), { model: name, module: tag ? tag[1] : null });
    }
    if (trimmed !== '') docs = [];
  }
  schemaCache.set(schemaPath, { mtime, tables });
  return tables;
}

const tableOwner = {
  meta: {
    type: 'problem',
    docs: { description: 'Solo el módulo dueño de una tabla la toca, y nunca desde un controlador (ADR-0006).' },
    schema: optionsSchema({ root: { type: 'string' }, schema: { type: 'string' } }),
    messages: withSuffix({
      foreign:
        'La tabla «{{model}}» es del módulo «{{owner}}», no de «{{module}}». Pedile lo que necesitás al servicio que exporta «{{owner}}» desde su index.ts.',
      controller:
        'Un controlador no toca tablas (acá, «{{model}}»): recibe el DTO, llama al servicio de su módulo y devuelve el DTO.',
      noOwner:
        'La tabla «{{model}}» no tiene módulo dueño: agregá `/// @module <carpeta>` sobre ella en el esquema de Prisma.',
      unknownOwner:
        'La tabla «{{model}}» declara como dueño al módulo «{{owner}}», que no existe en {{root}}/.',
    }),
  },
  create(context) {
    const { root, schema, file, fileModule } = setup(context, { schemaFallback: 'prisma/schema.prisma' });
    if (fileModule === null) return {};
    const services = context.sourceCode.parserServices;
    if (!services?.program) {
      throw new Error('apply-lane/table-owner necesita linting con tipos (parserOptions.projectService o project).');
    }
    const checker = services.program.getTypeChecker();
    const tables = readSchema(schema);
    const isController = file.endsWith('.controller.ts');
    const moduleExists = new Map();
    const exists = (name) => {
      if (!moduleExists.has(name)) moduleExists.set(name, existsSync(path.join(root, name)));
      return moduleExists.get(name);
    };

    // El cliente de Prisma y el de una transacción tienen `$queryRaw`; un objeto cualquiera, no.
    function isPrismaClient(node) {
      const type = checker.getTypeAtLocation(services.esTreeNodeToTSNodeMap.get(node));
      return Boolean(type.getProperty('$queryRaw'));
    }

    function check(objectNode, name, reportNode) {
      const table = tables.get(name);
      if (!table || !isPrismaClient(objectNode)) return;
      const data = { model: table.model, owner: table.module, module: fileModule, root: path.basename(root), rule: 'table-owner' };
      let messageId = null;
      if (!table.module) messageId = 'noOwner';
      else if (!exists(table.module)) messageId = 'unknownOwner';
      else if (isController) messageId = 'controller';
      else if (table.module !== fileModule) messageId = 'foreign';
      if (messageId) context.report({ node: reportNode, messageId, data });
    }

    return {
      MemberExpression(node) {
        const name = node.computed ? staticSource(node.property) : node.property.type === 'Identifier' ? node.property.name : null;
        if (name !== null) check(node.object, name, node.property);
      },
      VariableDeclarator(node) {
        if (node.id.type !== 'ObjectPattern' || !node.init) return;
        for (const property of node.id.properties) {
          if (property.type === 'Property' && !property.computed && property.key.type === 'Identifier') {
            check(node.init, property.key.name, property.key);
          }
        }
      },
    };
  },
};

export default {
  meta: { name: 'apply-lane-architecture' },
  rules: { 'module-boundaries': moduleBoundaries, 'table-owner': tableOwner },
};
