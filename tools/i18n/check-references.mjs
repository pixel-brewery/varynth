import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import {
  ASTWithSource,
  ImplicitReceiver,
  KeyedRead,
  LiteralPrimitive,
  parseTemplate,
  PropertyRead,
  RecursiveAstVisitor,
  SafeKeyedRead,
  SafePropertyRead,
  TmplAstBoundDeferredTrigger,
  TmplAstRecursiveVisitor,
} from '@angular/compiler';
import ts from 'typescript';

function declarationOf(checker, name) {
  const symbol = checker.getSymbolAtLocation(name);
  const target =
    symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  return target?.valueDeclaration;
}

function presenterCatalog(component, checker, catalogs) {
  const base = component.heritageClauses?.find(
    (clause) => clause.token === ts.SyntaxKind.ExtendsKeyword,
  );
  const type = base?.types[0]?.typeArguments?.[0];
  if (!type || !ts.isTypeReferenceNode(type)) return undefined;
  const presenter = declarationOf(checker, type.typeName);
  if (!presenter || !ts.isClassDeclaration(presenter)) return undefined;
  const member = presenter.members.find(
    (item) => item.name && ts.isIdentifier(item.name) && item.name.text === 'loc',
  );
  if (!member) return undefined;
  if (ts.isPropertyDeclaration(member) && member.initializer) {
    return catalogs.get(declarationOf(checker, member.initializer));
  }
  if (ts.isGetAccessorDeclaration(member)) {
    const statement = member.body?.statements[0];
    if (statement && ts.isReturnStatement(statement) && statement.expression) {
      return catalogs.get(declarationOf(checker, statement.expression));
    }
  }
  return undefined;
}

function templateMetadata(component) {
  for (const { expression } of ts.getDecorators(component) ?? []) {
    if (
      !ts.isCallExpression(expression) ||
      !ts.isIdentifier(expression.expression) ||
      expression.expression.text !== 'Component'
    )
      continue;
    const options = expression.arguments[0];
    if (!options || !ts.isObjectLiteralExpression(options)) continue;
    return options.properties.find(
      (property) =>
        ts.isPropertyAssignment(property) &&
        ts.isIdentifier(property.name) &&
        (property.name.text === 'templateUrl' || property.name.text === 'template') &&
        ts.isStringLiteralLike(property.initializer),
    );
  }
  return undefined;
}

function isRead(expression) {
  return (
    expression instanceof PropertyRead ||
    expression instanceof SafePropertyRead ||
    expression instanceof KeyedRead ||
    expression instanceof SafeKeyedRead
  );
}

function bindingKey(expression) {
  if (expression instanceof PropertyRead || expression instanceof SafePropertyRead)
    return expression.name;
  if (
    (expression instanceof KeyedRead || expression instanceof SafeKeyedRead) &&
    expression.key instanceof LiteralPrimitive &&
    ['string', 'number'].includes(typeof expression.key.value)
  ) {
    return String(expression.key.value);
  }
  return undefined;
}

function isPresenterLocale(expression) {
  return (
    bindingKey(expression) === 'loc' &&
    bindingKey(expression.receiver) === 'presenter' &&
    expression.receiver.receiver instanceof ImplicitReceiver
  );
}

class TemplateReferences extends TmplAstRecursiveVisitor {
  constructor(verify) {
    super();
    this.expressions = new (class extends RecursiveAstVisitor {
      visit(expression) {
        if (expression instanceof ASTWithSource) {
          this.visit(expression.ast);
          return;
        }
        if (isRead(expression) && isPresenterLocale(expression.receiver)) {
          verify(bindingKey(expression), expression.sourceSpan.start);
        }
        super.visit(expression);
      }
    })();
  }

  visitBoundAttribute(node) {
    this.expressions.visit(node.value);
  }
  visitBoundEvent(node) {
    this.expressions.visit(node.handler);
  }
  visitBoundText(node) {
    this.expressions.visit(node.value);
  }
  visitLetDeclaration(node) {
    this.expressions.visit(node.value);
  }

  visitIfBlockBranch(node) {
    if (node.expression) this.expressions.visit(node.expression);
    super.visitIfBlockBranch(node);
  }

  visitForLoopBlock(node) {
    this.expressions.visit(node.expression);
    if (node.trackBy) this.expressions.visit(node.trackBy);
    super.visitForLoopBlock(node);
  }

  visitSwitchBlock(node) {
    this.expressions.visit(node.expression);
    super.visitSwitchBlock(node);
  }

  visitSwitchBlockCase(node) {
    if (node.expression) this.expressions.visit(node.expression);
  }

  visitDeferredTrigger(node) {
    if (node instanceof TmplAstBoundDeferredTrigger) this.expressions.visit(node.value);
  }

  visitTemplate(node) {
    for (const attribute of node.templateAttrs) attribute.visit(this);
    super.visitTemplate(node);
  }

  visitIcu(node) {
    for (const part of [...Object.values(node.vars), ...Object.values(node.placeholders)])
      part.visit(this);
  }
}

function inspectTemplate(source, component, root, catalog, verify, errors) {
  const template = templateMetadata(component);
  if (!template) return;
  const inline = template.name.text === 'template';
  const path = inline
    ? source.fileName
    : resolve(dirname(source.fileName), template.initializer.text);
  const file = relative(root, path);
  let contents;
  try {
    contents = inline ? template.initializer.text : readFileSync(path, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    errors.push(`${file}: Angular template could not be found.`);
    return;
  }
  const parsed = parseTemplate(contents, file);
  if (parsed.errors?.length) {
    for (const error of parsed.errors) errors.push(`${file}: ${error.msg}`);
    return;
  }
  let unresolvedCatalog = false;
  const visitor = new TemplateReferences((key, offset) => {
    const lines = contents.slice(0, offset).split('\n');
    const line = lines.length;
    const column = lines.at(-1).length + 1;
    const location = `${file}:${line}:${column}`;
    if (catalog?.keys) verify(catalog, key, location);
    else if (!unresolvedCatalog) {
      unresolvedCatalog = true;
      errors.push(`${location} Cannot resolve presenter.loc to an object locale catalog.`);
    }
  });
  for (const node of parsed.nodes) node.visit(visitor);
}

/** Resolve named TypeScript imports and Angular View/Presenter bindings against their catalog declarations. */
export function checkReferences(program, catalogs, root, isCatalogFile) {
  const checker = program.getTypeChecker();
  const errors = [];
  const counts = { references: 0, dynamic: 0 };
  const catalogFor = (node) => catalogs.get(declarationOf(checker, node));
  const verify = (catalog, key, location) => {
    if (key === undefined) {
      counts.dynamic++;
      return;
    }
    counts.references++;
    if (!catalog.keys.has(key)) {
      const name = relative(root, catalog.declaration.getSourceFile().fileName);
      errors.push(`${location} Unknown locale key "${key}" in ${name}.`);
    }
  };

  for (const source of program.getSourceFiles()) {
    const location = (node) => {
      const { line, character } = source.getLineAndCharacterOfPosition(node.getStart(source));
      return `${relative(root, source.fileName)}:${line + 1}:${character + 1}`;
    };
    const visit = (node) => {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
        const specifier = node.moduleSpecifier.text;
        const candidate = specifier.replace(/\.(?:js|ts)$/, '') + '.ts';
        if (specifier.startsWith('.') && isCatalogFile(candidate)) {
          const imports = node.importClause?.namedBindings;
          if (
            !checker.getSymbolAtLocation(node.moduleSpecifier) ||
            (imports &&
              ts.isNamedImports(imports) &&
              imports.elements.some((item) => !catalogFor(item.name)))
          ) {
            errors.push(`${location(node)} Cannot resolve locale catalog import "${specifier}".`);
          }
        }
      }
      if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
        const catalog = catalogFor(node.expression);
        if (catalog?.keys) {
          const property = ts.isPropertyAccessExpression(node);
          const key = property ? node.name : node.argumentExpression;
          const staticName = property || ts.isStringLiteralLike(key) || ts.isNumericLiteral(key);
          verify(catalog, staticName ? key.text : undefined, location(key));
        }
      }
      if (ts.isClassDeclaration(node)) {
        inspectTemplate(
          source,
          node,
          root,
          presenterCatalog(node, checker, catalogs),
          verify,
          errors,
        );
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return { errors, counts };
}
