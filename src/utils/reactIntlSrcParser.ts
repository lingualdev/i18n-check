import fs from 'fs';
import path from 'path';
import {
  parseSync,
  Visitor,
  type Expression,
  type JSXAttributeValue,
  type JSXExpression,
  type PropertyKey,
} from 'oxc-parser';

export type ReactIntlKey = {
  file: string;
  key: string;
};

const getStringLiteral = (
  value:
    | Expression
    | JSXExpression
    | JSXAttributeValue
    | PropertyKey
    | null
    | undefined
): string | undefined => {
  if (!value) {
    return undefined;
  }
  if (value.type === 'Literal' && typeof value.value === 'string') {
    return value.value;
  }
  if (
    value.type === 'TemplateLiteral' &&
    value.expressions.length === 0 &&
    value.quasis.length === 1
  ) {
    return value.quasis[0].value.cooked ?? undefined;
  }
  return undefined;
};

const getObjectProperty = (
  object: Expression | undefined,
  propertyName: string
) => {
  if (!object || object.type !== 'ObjectExpression') {
    return undefined;
  }

  const property = object.properties.find(
    (item) =>
      item.type === 'Property' &&
      item.kind === 'init' &&
      getPropertyName(item.key) === propertyName
  );
  return property?.type === 'Property' && property.kind === 'init'
    ? property.value
    : undefined;
};

const getPropertyName = (property: PropertyKey): string | undefined => {
  if (property.type === 'Identifier' && typeof property.name === 'string') {
    return property.name;
  }
  return getStringLiteral(property);
};

const getExpressionString = (
  value: JSXAttributeValue | null
): string | undefined => {
  return value?.type === 'JSXExpressionContainer'
    ? getStringLiteral(value.expression)
    : getStringLiteral(value);
};

export const extractReactIntlKeys = (files: string[]): ReactIntlKey[] => {
  const result: ReactIntlKey[] = [];

  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const parsed = parseSync(file, source);

    if (parsed.errors.length > 0) {
      const details = parsed.errors
        .map(({ message, codeframe }) => codeframe ?? message)
        .join('\n');
      throw new Error(`Failed to parse source file "${file}":\n${details}`);
    }

    const fileName = path.normalize(file);
    const visitor = new Visitor({
      JSXOpeningElement(node) {
        if (
          node.name.type !== 'JSXIdentifier' ||
          node.name.name !== 'FormattedMessage'
        ) {
          return;
        }

        for (const attribute of node.attributes) {
          if (attribute.type !== 'JSXAttribute') {
            continue;
          }
          if (
            attribute.name.type !== 'JSXIdentifier' ||
            attribute.name.name !== 'id'
          ) {
            continue;
          }
          const key = getExpressionString(attribute.value);
          if (key !== undefined) {
            result.push({ file: fileName, key });
          }
        }
      },
      CallExpression(node) {
        let functionName: string | undefined;
        if (node.callee.type === 'Identifier') {
          functionName = node.callee.name;
        } else if (node.callee.type === 'MemberExpression') {
          functionName = getPropertyName(node.callee.property);
        }

        if (
          functionName !== 'formatMessage' &&
          functionName !== 'defineMessage' &&
          functionName !== 'defineMessages'
        ) {
          return;
        }

        const firstArgument = node.arguments[0];
        if (!firstArgument || firstArgument.type === 'SpreadElement') {
          return;
        }

        if (functionName === 'defineMessages') {
          if (firstArgument.type !== 'ObjectExpression') {
            return;
          }
          for (const property of firstArgument.properties) {
            if (property.type !== 'Property' || property.kind !== 'init') {
              continue;
            }
            const id = getObjectProperty(property.value, 'id');
            const key = getStringLiteral(id);
            if (key !== undefined) {
              result.push({ file: fileName, key });
            }
          }
          return;
        }

        const id = getObjectProperty(firstArgument, 'id');
        const key = getStringLiteral(id);
        if (key !== undefined) {
          result.push({ file: fileName, key });
        }
      },
    });

    visitor.visit(parsed.program);
  }

  return result;
};
