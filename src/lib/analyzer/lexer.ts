export type TokenType =
  | 'KEYWORD'
  | 'IDENTIFIER'
  | 'NUMBER'
  | 'BOOLEAN_LITERAL'
  | 'STRING_LITERAL'
  | 'OPERATOR'
  | 'PUNCTUATION'
  | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  col: number;
}

const KEYWORDS = new Set([
  'int', 'float', 'boolean', 'string', 'void',
  'if', 'else', 'while', 'break', 'continue', 'return', 'function', 'var'
]);

export class Lexer {
  private pos: number = 0;
  private line: number = 1;
  private col: number = 1;

  constructor(private input: string) {}

  private peek(): string {
    return this.input[this.pos] || '';
  }

  private advance(): string {
    const char = this.input[this.pos++];
    if (char === '\n') {
      this.line++;
      this.col = 1;
    } else {
      this.col++;
    }
    return char;
  }

  private isWhitespace(char: string): boolean {
    return /\s/.test(char);
  }

  private isAlpha(char: string): boolean {
    return /[a-zA-Z_]/.test(char);
  }

  private isDigit(char: string): boolean {
    return /[0-9]/.test(char);
  }

  private skipWhitespace() {
    while (this.pos < this.input.length && this.isWhitespace(this.peek())) {
      this.advance();
    }
  }

  public nextToken(): Token {
    this.skipWhitespace();

    if (this.pos >= this.input.length) {
      return { type: 'EOF', value: '', line: this.line, col: this.col };
    }

    const startLine = this.line;
    const startCol = this.col;
    let char = this.peek();

    // Numbers
    if (this.isDigit(char)) {
      let value = '';
      let isFloat = false;
      while (this.pos < this.input.length && (this.isDigit(this.peek()) || this.peek() === '.')) {
        if (this.peek() === '.') {
          if (isFloat) break; // second dot
          isFloat = true;
        }
        value += this.advance();
      }
      return { type: 'NUMBER', value, line: startLine, col: startCol };
    }

    // Strings
    if (char === '"') {
      this.advance(); // consume opening quote
      let value = '';
      while (this.pos < this.input.length && this.peek() !== '"') {
        value += this.advance();
      }
      if (this.peek() !== '"') {
        throw new Error(`Unterminated string literal at line ${startLine}`);
      }
      this.advance(); // consume closing quote
      return { type: 'STRING_LITERAL', value, line: startLine, col: startCol };
    }

    // Identifiers and Keywords
    if (this.isAlpha(char)) {
      let value = '';
      while (this.pos < this.input.length && (this.isAlpha(this.peek()) || this.isDigit(this.peek()))) {
        value += this.advance();
      }
      if (value === 'true' || value === 'false') {
        return { type: 'BOOLEAN_LITERAL', value, line: startLine, col: startCol };
      }
      if (KEYWORDS.has(value)) {
        return { type: 'KEYWORD', value, line: startLine, col: startCol };
      }
      return { type: 'IDENTIFIER', value, line: startLine, col: startCol };
    }

    // Operators
    const twoCharOps = ['==', '!=', '<=', '>=', '&&', '||'];
    const potentialTwoChar = char + (this.input[this.pos + 1] || '');
    if (twoCharOps.includes(potentialTwoChar)) {
      this.advance();
      this.advance();
      return { type: 'OPERATOR', value: potentialTwoChar, line: startLine, col: startCol };
    }

    const operators = ['+', '-', '*', '/', '=', '<', '>', '!'];
    if (operators.includes(char)) {
      this.advance();
      return { type: 'OPERATOR', value: char, line: startLine, col: startCol };
    }

    // Punctuation
    const punctuation = ['(', ')', '{', '}', ';', ',', ':'];
    if (punctuation.includes(char)) {
      this.advance();
      return { type: 'PUNCTUATION', value: char, line: startLine, col: startCol };
    }

    throw new Error(`Unexpected character '${char}' at line ${startLine}, col ${startCol}`);
  }

  public tokenizeAll(): Token[] {
    const tokens: Token[] = [];
    let token = this.nextToken();
    while (token.type !== 'EOF') {
      tokens.push(token);
      token = this.nextToken();
    }
    tokens.push(token); // push EOF
    return tokens;
  }
}
