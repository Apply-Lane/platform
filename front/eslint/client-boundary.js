import path from 'node:path';

/** Solo ve los imports directos: los indirectos los corta `server-only` en el build. */

const front = path.resolve(import.meta.dirname, '..');

const serverModules = new Set(['src/api/client', 'src/api/server', 'src/config']);
const serverPackages = new Set(['openapi-fetch']);

const fix =
  'Leé en un componente de servidor y pasá los datos por props, o cambiá datos con una acción de `src/<área>/actions.ts`. Regla apply-lane/client-boundary (front/AGENTS.md).';

function target(source, file) {
  if (source.startsWith('@/')) return toFront(path.join(front, 'src', source.slice(2)));
  if (source.startsWith('.')) return toFront(path.resolve(path.dirname(file), source));
  return source;
}

function toFront(absolute) {
  return path
    .relative(front, absolute)
    .split(path.sep)
    .join('/')
    .replace(/\.(ts|tsx|js|jsx)$/, '');
}

function isClientFile(program) {
  return program.body.some((node) => node.type === 'ExpressionStatement' && node.directive === 'use client');
}

function onlyTypes(node) {
  if (node.importKind === 'type' || node.exportKind === 'type') return true;
  const specifiers = node.specifiers ?? [];
  return (
    specifiers.length > 0 &&
    specifiers.every((specifier) => specifier.importKind === 'type' || specifier.exportKind === 'type')
  );
}

function isProcess(node) {
  if (node?.type === 'Identifier') return node.name === 'process';
  return node?.type === 'MemberExpression' && propertyName(node) === 'process';
}

function propertyName(node) {
  if (!node.computed && node.property.type === 'Identifier') return node.property.name;
  if (node.computed && node.property.type === 'Literal') return node.property.value;
  return undefined;
}

const clientBoundary = {
  meta: {
    type: 'problem',
    docs: { description: 'El código de cliente no importa el cliente de la API ni conoce la dirección del back.' },
    schema: [],
    messages: {
      serverModule: `Un archivo con 'use client' importa «{{source}}», que habla con el back. El navegador nunca llama al back. ${fix}`,
      env: `Un archivo con 'use client' lee \`process.env\`. El navegador no conoce la dirección del back ni la configuración del servidor. ${fix}`,
    },
  },
  create(context) {
    if (!isClientFile(context.sourceCode.ast)) return {};

    function check(sourceNode) {
      if (sourceNode?.type !== 'Literal' || typeof sourceNode.value !== 'string') return;
      const source = sourceNode.value;
      const imported = target(source, context.filename);
      if (serverModules.has(imported) || serverPackages.has(imported)) {
        context.report({ node: sourceNode, messageId: 'serverModule', data: { source } });
      }
    }

    return {
      ImportDeclaration(node) {
        if (!onlyTypes(node)) check(node.source);
      },
      ExportNamedDeclaration(node) {
        if (node.source && !onlyTypes(node)) check(node.source);
      },
      ExportAllDeclaration(node) {
        if (node.exportKind !== 'type') check(node.source);
      },
      ImportExpression(node) {
        check(node.source);
      },
      // `process.env`, `process['env']` y `globalThis.process.env`.
      MemberExpression(node) {
        if (isProcess(node.object) && propertyName(node) === 'env') context.report({ node, messageId: 'env' });
      },
      // `const { env } = process`.
      VariableDeclarator(node) {
        if (node.id.type === 'ObjectPattern' && isProcess(node.init)) context.report({ node, messageId: 'env' });
      },
    };
  },
};

const plugin = { rules: { 'client-boundary': clientBoundary } };

export default plugin;
