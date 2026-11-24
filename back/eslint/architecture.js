import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

/** Al final de cada mensaje: la regla y dónde se explica. */
const ruleSuffix = (reference) => `Regla apply-lane/{{rule}} (${reference}).`;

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

function withSuffix(messages, reference = 'ADR-0006') {
  return Object.fromEntries(Object.entries(messages).map(([id, text]) => [id, `${text} ${ruleSuffix(reference)}`]));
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
      unknownOwner: 'La tabla «{{model}}» declara como dueño al módulo «{{owner}}», que no existe en {{root}}/.',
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
      const data = {
        model: table.model,
        owner: table.module,
        module: fileModule,
        root: path.basename(root),
        rule: 'table-owner',
      };
      let messageId = null;
      if (!table.module) messageId = 'noOwner';
      else if (!exists(table.module)) messageId = 'unknownOwner';
      else if (isController) messageId = 'controller';
      else if (table.module !== fileModule) messageId = 'foreign';
      if (messageId) context.report({ node: reportNode, messageId, data });
    }

    return {
      MemberExpression(node) {
        const name = node.computed
          ? staticSource(node.property)
          : node.property.type === 'Identifier'
            ? node.property.name
            : null;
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

/** `process.env`, `process['env']` y `globalThis.process.env`. */
function isProcessEnv(node) {
  const property = node.computed
    ? staticSource(node.property)
    : node.property.type === 'Identifier'
      ? node.property.name
      : null;
  if (property !== 'env') return false;
  const object = node.object;
  if (object.type === 'Identifier') return object.name === 'process';
  return (
    object.type === 'MemberExpression' &&
    !object.computed &&
    object.object.type === 'Identifier' &&
    object.object.name === 'globalThis' &&
    object.property.type === 'Identifier' &&
    object.property.name === 'process'
  );
}

const configAccess = {
  meta: {
    type: 'problem',
    docs: { description: 'Solo el módulo de configuración lee el entorno (process.env).' },
    schema: optionsSchema({ root: { type: 'string' }, module: { type: 'string' } }),
    messages: withSuffix(
      {
        env: 'Leés el entorno fuera del módulo «{{module}}». La configuración llega ya validada como `AppConfig` (se inyecta en el constructor); si falta una variable, sumala al esquema de «{{module}}/config.ts».',
      },
      'back/AGENTS.md',
    ),
  },
  create(context) {
    const { options, fileModule } = setup(context);
    const allowed = options.module ?? 'config';
    if (fileModule === null || fileModule === allowed) return {};
    const report = (node) =>
      context.report({ node, messageId: 'env', data: { module: allowed, rule: 'config-access' } });

    return {
      MemberExpression(node) {
        if (isProcessEnv(node)) report(node);
      },
      VariableDeclarator(node) {
        if (node.id.type !== 'ObjectPattern' || node.init?.type !== 'Identifier' || node.init.name !== 'process')
          return;
        const env = node.id.properties.find(
          (p) => p.type === 'Property' && !p.computed && p.key.type === 'Identifier' && p.key.name === 'env',
        );
        if (env) report(env);
      },
      ImportDeclaration(node) {
        if (node.source.value !== 'process' && node.source.value !== 'node:process') return;
        for (const specifier of node.specifiers) {
          if (specifier.type === 'ImportSpecifier' && (specifier.imported.name ?? specifier.imported.value) === 'env')
            report(specifier);
        }
      },
    };
  },
};

export default {
  meta: { name: 'apply-lane-architecture' },
  rules: { 'module-boundaries': moduleBoundaries, 'table-owner': tableOwner, 'config-access': configAccess },
};
