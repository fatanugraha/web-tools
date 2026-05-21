import {
  ParseErrorCode,
  SyntaxKind,
  createScanner,
  parseTree,
  printParseErrorCode,
  type ParseError
} from "jsonc-parser";

export type JsonDiagnostic = {
  severity: "error";
  code: string;
  message: string;
  explanation: string;
  offset: number;
  length: number;
  line: number;
  column: number;
  token: string;
};

type Position = {
  line: number;
  column: number;
};

const parseOptions = {
  disallowComments: true,
  allowTrailingComma: false,
  allowEmptyContent: false
};

export function lintJson(input: string): JsonDiagnostic[] {
  const errors: ParseError[] = [];
  parseTree(input, errors, parseOptions);

  return errors.map((error) => {
    const position = offsetToPosition(input, error.offset);
    const token = tokenAt(input, error);
    const message = messageFor(error.error, token);

    return {
      severity: "error",
      code: printParseErrorCode(error.error),
      message,
      explanation: explanationFor(error.error),
      offset: error.offset,
      length: error.length,
      line: position.line,
      column: position.column,
      token
    };
  });
}

function offsetToPosition(input: string, offset: number): Position {
  let line = 1;
  let column = 1;
  const safeOffset = Math.max(0, Math.min(offset, input.length));

  for (let index = 0; index < safeOffset; index += 1) {
    if (input[index] === "\n") {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }

  return { line, column };
}

function tokenAt(input: string, error: ParseError) {
  const direct = input.slice(error.offset, error.offset + error.length).trim();
  if (direct) return JSON.stringify(direct);
  if (error.offset >= input.length) return "end of input";

  const scanner = createScanner(input, false);
  let previousToken = "";

  while (true) {
    const kind = scanner.scan();
    if (kind === SyntaxKind.EOF) break;

    const start = scanner.getTokenOffset();
    const end = start + scanner.getTokenLength();
    const raw = input.slice(start, end);

    if (start <= error.offset && error.offset < end) {
      return raw.trim() ? JSON.stringify(raw) : tokenName(kind);
    }

    if (start > error.offset) {
      return raw.trim() ? JSON.stringify(raw) : tokenName(kind);
    }

    if (raw.trim()) previousToken = JSON.stringify(raw);
  }

  return previousToken || "end of input";
}

function messageFor(code: ParseErrorCode, token: string) {
  switch (code) {
    case ParseErrorCode.InvalidSymbol:
      return `Invalid JSON token ${token}.`;
    case ParseErrorCode.InvalidNumberFormat:
      return `Invalid number ${token}.`;
    case ParseErrorCode.PropertyNameExpected:
      return `Expected a quoted property name, but found ${token}.`;
    case ParseErrorCode.ValueExpected:
      return `Expected a JSON value, but found ${token}.`;
    case ParseErrorCode.ColonExpected:
      return `Expected ':' after the property name, but found ${token}.`;
    case ParseErrorCode.CommaExpected:
      return `Expected ',' or a closing bracket, but found ${token}.`;
    case ParseErrorCode.CloseBraceExpected:
      return `Expected '}' before ${token}.`;
    case ParseErrorCode.CloseBracketExpected:
      return `Expected ']' before ${token}.`;
    case ParseErrorCode.EndOfFileExpected:
      return `Expected the document to end, but found ${token}.`;
    case ParseErrorCode.InvalidCommentToken:
      return `Comments are not valid JSON: found ${token}.`;
    case ParseErrorCode.UnexpectedEndOfComment:
      return "The block comment is not closed.";
    case ParseErrorCode.UnexpectedEndOfString:
      return "The string is not closed.";
    case ParseErrorCode.UnexpectedEndOfNumber:
      return "The number ended before it was complete.";
    case ParseErrorCode.InvalidUnicode:
      return `Invalid unicode escape in ${token}.`;
    case ParseErrorCode.InvalidEscapeCharacter:
      return `Invalid string escape in ${token}.`;
    case ParseErrorCode.InvalidCharacter:
      return `Invalid character ${token}.`;
    default:
      return `Invalid JSON near ${token}.`;
  }
}

function explanationFor(code: ParseErrorCode) {
  switch (code) {
    case ParseErrorCode.InvalidSymbol:
      return "JSON object keys must be double-quoted strings, and values must be objects, arrays, strings, numbers, true, false, or null.";
    case ParseErrorCode.InvalidNumberFormat:
      return "JSON numbers cannot have leading zeros, missing fraction digits, or malformed exponents.";
    case ParseErrorCode.PropertyNameExpected:
      return "Inside an object, the next token must be a double-quoted property name or '}' to close the object.";
    case ParseErrorCode.ValueExpected:
      return "After a colon, comma, or opening bracket, JSON needs a complete value: object, array, string, number, true, false, or null.";
    case ParseErrorCode.ColonExpected:
      return "A property name in an object must be followed by ':' before its value.";
    case ParseErrorCode.CommaExpected:
      return "After a value, JSON expects ',' to add another item or the matching closing '}' or ']' to end the container.";
    case ParseErrorCode.CloseBraceExpected:
      return "An object opened with '{' must be closed with '}' after its final property.";
    case ParseErrorCode.CloseBracketExpected:
      return "An array opened with '[' must be closed with ']' after its final item.";
    case ParseErrorCode.EndOfFileExpected:
      return "A JSON document may contain only one top-level value. Extra tokens after that value are not allowed.";
    case ParseErrorCode.InvalidCommentToken:
      return "The JSON RFC does not allow line comments or block comments. Remove the comment or use a JSONC parser.";
    case ParseErrorCode.UnexpectedEndOfComment:
      return "A block comment starts with '/*' and must end with '*/'. Comments are not valid strict JSON anyway.";
    case ParseErrorCode.UnexpectedEndOfString:
      return "A JSON string starts with a double quote and must end with another double quote on the same string value.";
    case ParseErrorCode.UnexpectedEndOfNumber:
      return "A JSON number must include the required digits after a sign, decimal point, or exponent marker.";
    case ParseErrorCode.InvalidUnicode:
      return "A unicode escape must be written as '\\u' followed by exactly four hexadecimal digits.";
    case ParseErrorCode.InvalidEscapeCharacter:
      return "JSON strings only allow these escapes: \\\", \\\\, \\/, \\b, \\f, \\n, \\r, \\t, and \\uXXXX.";
    case ParseErrorCode.InvalidCharacter:
      return "This character is not allowed in strict JSON at this position.";
    default:
      return "The parser could not match this token to the JSON grammar.";
  }
}

function tokenName(kind: SyntaxKind) {
  switch (kind) {
    case SyntaxKind.OpenBraceToken:
      return "'{'";
    case SyntaxKind.CloseBraceToken:
      return "'}'";
    case SyntaxKind.OpenBracketToken:
      return "'['";
    case SyntaxKind.CloseBracketToken:
      return "']'";
    case SyntaxKind.CommaToken:
      return "','";
    case SyntaxKind.ColonToken:
      return "':'";
    case SyntaxKind.LineBreakTrivia:
      return "line break";
    case SyntaxKind.Trivia:
      return "whitespace";
    case SyntaxKind.EOF:
      return "end of input";
    default:
      return "token";
  }
}
