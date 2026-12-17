import { basename, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { checkReferences } from './check-references.mjs';

const workspaceRoot = fileURLToPath(new URL('../../', import.meta.url));
const surfaces = {
  Portal: ['apps/web/portal/src', 'libs/frontend'],
  Desktop: ['apps/desktop/src'],
  Figma: ['apps/figma-plugin/src'],
};
const excludes = ['**/*.d.ts', '**/*.spec.ts', '**/node_modules/**', '**/dist/**', '**/src/api/**'];

function isCatalogFile(file) {
  return /(^|\.)de\.ts$|^loc\.ts$/.test(basename(file));
}

function discoverSources(root, errors) {
  const sources = new Set();
  const catalogs = new Set();
  for (const [surface, directories] of Object.entries(surfaces)) {
    const files = directories.flatMap((directory) =>
      ts.sys.readDirectory(resolve(root, directory), ['.ts'], excludes, ['**/*']),
    );
    const localCatalogs = files.filter(isCatalogFile);
    if (!localCatalogs.length) errors.push(`${surface}: no German locale catalog found.`);
    for (const file of files) sources.add(file);
    for (const file of localCatalogs) catalogs.add(file);
  }
  return { sources: [...sources].sort(), catalogs: [...catalogs].sort() };
}

function position(root, file, offset) {
  const { line, character } = file.getLineAndCharacterOfPosition(offset);
  return `${relative(root, file.fileName)}:${line + 1}:${character + 1}`;
}

function unwrap(expression) {
  while (
    ts.isAsExpression(expression) ||
    ts.isSatisfiesExpression(expression) ||
    ts.isParenthesizedExpression(expression)
  ) {
    expression = expression.expression;
  }
  return expression;
}

function propertyName(name) {
  if (ts.isIdentifier(name) || ts.isStringLiteralLike(name) || ts.isNumericLiteral(name))
    return name.text;
  return undefined;
}

function validateValues(expression, report, lint, keys = new Set()) {
  const value = unwrap(expression);
  if (ts.isStringLiteralLike(value)) {
    if (lint && !value.text.trim()) report(value, 'Empty locale value.');
    return 1;
  }
  if (ts.isArrayLiteralExpression(value)) {
    return value.elements.reduce((count, item) => count + validateValues(item, report, lint), 0);
  }
  if (ts.isObjectLiteralExpression(value)) {
    let count = 0;
    for (const property of value.properties) {
      const key = ts.isPropertyAssignment(property) ? propertyName(property.name) : undefined;
      if (key === undefined) {
        report(property, 'Locale objects require explicit literal keys and values.');
        continue;
      }
      if (lint && keys.has(key)) report(property, `Duplicate locale key "${key}".`);
      keys.add(key);
      count += validateValues(property.initializer, report, lint);
    }
    return count;
  }
  report(value, 'Expected a string, array or object literal in the locale catalog.');
  return 0;
}

function readCatalog(file, program, root, errors, lint) {
  const report = (node, message) => {
    errors.push(`${position(root, file, node.getStart(file))} ${message}`);
  };
  const diagnostics = program.getSyntacticDiagnostics(file);
  for (const diagnostic of diagnostics) {
    const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
    errors.push(`${position(root, file, diagnostic.start ?? 0)} ${message}`);
  }
  if (diagnostics.length) return undefined;

  const statements = file.statements.filter(
    (statement) => !ts.isImportDeclaration(statement) || !statement.importClause?.isTypeOnly,
  );
  const statement = statements[0];
  const declaration =
    statement &&
    ts.isVariableStatement(statement) &&
    statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) &&
    statement.declarationList.flags & ts.NodeFlags.Const &&
    statement.declarationList.declarations.length === 1 &&
    statement.declarationList.declarations[0];
  if (
    statements.length !== 1 ||
    !declaration ||
    !ts.isIdentifier(declaration.name) ||
    !declaration.initializer
  ) {
    report(statement ?? file, 'Expected one exported const locale catalog with an initializer.');
    return undefined;
  }
  const value = unwrap(declaration.initializer);
  if (!ts.isObjectLiteralExpression(value) && !ts.isArrayLiteralExpression(value)) {
    report(value, 'Expected an object or array literal for the locale catalog.');
    return undefined;
  }
  const keys = new Set();
  const errorCount = errors.length;
  const strings = validateValues(value, report, lint, keys);
  if (strings === 0 && errors.length === errorCount) {
    report(value, 'Locale catalog contains no string values.');
  }
  return { declaration, keys: ts.isObjectLiteralExpression(value) ? keys : undefined, strings };
}

/** Inspect the source catalogs and their static references without importing application code. */
export function checkLocalization(mode, root = workspaceRoot) {
  const errors = [];
  const discovered = discoverSources(root, errors);
  const program = ts.createProgram(
    mode === 'references' ? discovered.sources : discovered.catalogs,
    {
      noResolve: true,
      noLib: true,
      types: [],
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
    },
  );
  const catalogs = new Map();
  for (const file of discovered.catalogs) {
    const catalog = readCatalog(
      program.getSourceFile(file),
      program,
      root,
      errors,
      mode === 'lint',
    );
    if (catalog) catalogs.set(catalog.declaration, catalog);
  }
  const counts = { catalogs: catalogs.size, strings: 0, references: 0, dynamic: 0 };
  for (const catalog of catalogs.values()) counts.strings += catalog.strings;
  if (mode === 'references' && errors.length === 0) {
    const checked = checkReferences(program, catalogs, root, isCatalogFile);
    Object.assign(counts, checked.counts);
    errors.push(...checked.errors);
  }
  return { counts, errors };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2];
  if (!['analyze', 'lint', 'references'].includes(mode)) {
    console.error('Usage: node tools/i18n/check-localization.mjs <analyze|lint|references>');
    process.exitCode = 1;
  } else {
    const { counts, errors } = checkLocalization(mode);
    if (errors.length) {
      console.error(errors.join('\n'));
      process.exitCode = 1;
    } else if (mode === 'references') {
      console.log(
        `[intl:references] Checked ${counts.references} static locale references. ${counts.dynamic} dynamic lookups use the app typechecks.`,
      );
    } else if (mode === 'lint') {
      console.log('[intl:lint] No duplicate locale keys or empty strings found.');
    } else {
      console.log(
        `[intl:analyze] Checked ${counts.catalogs} German locale catalogs with ${counts.strings} string values.`,
      );
    }
  }
}
