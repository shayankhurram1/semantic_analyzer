import { Token, Lexer } from './lexer';
import * as AST from './ast';

export class Parser {
  private tokens: Token[];
  private pos: number = 0;

  constructor(input: string) {
    const lexer = new Lexer(input);
    this.tokens = lexer.tokenizeAll();
  }

  public getTokens(): Token[] {
    return this.tokens;
  }

  private peek(): Token {
    return this.tokens[this.pos];
  }

  private check(type: string, value?: string): boolean {
    const token = this.peek();
    if (token.type !== type) return false;
    if (value !== undefined && token.value !== value) return false;
    return true;
  }

  private match(type: string, value?: string): boolean {
    if (this.check(type, value)) {
      this.pos++;
      return true;
    }
    return false;
  }

  private consume(type: string, value?: string, errorMessage?: string): Token {
    const token = this.peek();
    if (this.check(type, value)) {
      this.pos++;
      return token;
    }
    throw new Error(errorMessage || `Expected ${value || type} but got ${token.value || token.type} at line ${token.line}`);
  }

  public parse(): AST.Program {
    const body: AST.Statement[] = [];
    while (!this.check('EOF')) {
      body.push(this.parseTopLevel());
    }
    return { type: 'Program', body };
  }

  private parseTopLevel(): AST.Statement {
    if (this.check('KEYWORD', 'function')) {
      return this.parseFunctionDeclaration();
    }
    if (this.check('KEYWORD', 'var')) {
      return this.parseVariableDeclaration();
    }
    throw new Error(`Unexpected token ${this.peek().value} at top level (line ${this.peek().line})`);
  }

  private parseFunctionDeclaration(): AST.FunctionDeclaration {
    this.consume('KEYWORD', 'function');
    const nameToken = this.consume('IDENTIFIER', undefined, 'Expected function name');
    this.consume('PUNCTUATION', '(');
    
    const params: AST.Parameter[] = [];
    if (!this.check('PUNCTUATION', ')')) {
      do {
        const paramName = this.consume('IDENTIFIER');
        this.consume('PUNCTUATION', ':');
        const paramTypeToken = this.consume('KEYWORD'); // Should be int/float/boolean
        params.push({
          type: 'Parameter',
          name: { type: 'Identifier', name: paramName.value },
          paramType: paramTypeToken.value as AST.Type
        });
      } while (this.match('PUNCTUATION', ','));
    }
    this.consume('PUNCTUATION', ')');
    this.consume('PUNCTUATION', ':');
    const returnTypeToken = this.consume('KEYWORD'); // int/float/boolean/void

    const body = this.parseBlockStatement();

    return {
      type: 'FunctionDeclaration',
      name: { type: 'Identifier', name: nameToken.value },
      params,
      returnType: returnTypeToken.value as AST.Type,
      body
    };
  }

  private parseVariableDeclaration(): AST.VariableDeclaration {
    this.consume('KEYWORD', 'var');
    const nameToken = this.consume('IDENTIFIER');
    this.consume('PUNCTUATION', ':');
    const varTypeToken = this.consume('KEYWORD');
    this.consume('OPERATOR', '=');
    const init = this.parseExpression();
    this.consume('PUNCTUATION', ';');

    return {
      type: 'VariableDeclaration',
      name: { type: 'Identifier', name: nameToken.value },
      varType: varTypeToken.value as AST.Type,
      init
    };
  }

  private parseStatement(): AST.Statement {
    if (this.check('PUNCTUATION', '{')) return this.parseBlockStatement();
    if (this.check('KEYWORD', 'var')) return this.parseVariableDeclaration();
    if (this.check('KEYWORD', 'if')) return this.parseIfStatement();
    if (this.check('KEYWORD', 'while')) return this.parseWhileStatement();
    if (this.check('KEYWORD', 'break')) {
      this.consume('KEYWORD', 'break');
      this.consume('PUNCTUATION', ';');
      return { type: 'BreakStatement' };
    }
    if (this.check('KEYWORD', 'continue')) {
      this.consume('KEYWORD', 'continue');
      this.consume('PUNCTUATION', ';');
      return { type: 'ContinueStatement' };
    }
    if (this.check('KEYWORD', 'return')) return this.parseReturnStatement();
    
    // Expression statement or Assignment
    const expr = this.parseExpression();
    this.consume('PUNCTUATION', ';');
    return { type: 'ExpressionStatement', expression: expr };
  }

  private parseBlockStatement(): AST.BlockStatement {
    this.consume('PUNCTUATION', '{');
    const body: AST.Statement[] = [];
    while (!this.check('PUNCTUATION', '}') && !this.check('EOF')) {
      body.push(this.parseStatement());
    }
    this.consume('PUNCTUATION', '}');
    return { type: 'BlockStatement', body };
  }

  private parseIfStatement(): AST.IfStatement {
    this.consume('KEYWORD', 'if');
    this.consume('PUNCTUATION', '(');
    const condition = this.parseExpression();
    this.consume('PUNCTUATION', ')');
    const consequent = this.parseBlockStatement();
    let alternate: AST.BlockStatement | undefined;
    if (this.match('KEYWORD', 'else')) {
      alternate = this.parseBlockStatement();
    }
    return { type: 'IfStatement', condition, consequent, alternate };
  }

  private parseWhileStatement(): AST.WhileStatement {
    this.consume('KEYWORD', 'while');
    this.consume('PUNCTUATION', '(');
    const condition = this.parseExpression();
    this.consume('PUNCTUATION', ')');
    const body = this.parseBlockStatement();
    return { type: 'WhileStatement', condition, body };
  }

  private parseReturnStatement(): AST.ReturnStatement {
    this.consume('KEYWORD', 'return');
    if (this.match('PUNCTUATION', ';')) {
      return { type: 'ReturnStatement' };
    }
    const argument = this.parseExpression();
    this.consume('PUNCTUATION', ';');
    return { type: 'ReturnStatement', argument };
  }

  private parseExpression(): AST.Expression {
    return this.parseAssignment();
  }

  private parseAssignment(): AST.Expression {
    const left = this.parseLogicalOr();
    if (this.match('OPERATOR', '=')) {
      if (left.type !== 'Identifier') {
        throw new Error('Invalid left-hand side in assignment');
      }
      const right = this.parseAssignment();
      return { type: 'AssignmentExpression', left: left as AST.Identifier, right };
    }
    return left;
  }

  private parseLogicalOr(): AST.Expression {
    let expr = this.parseLogicalAnd();
    while (this.check('OPERATOR', '||')) {
      const op = this.consume('OPERATOR').value;
      const right = this.parseLogicalAnd();
      expr = { type: 'BinaryExpression', operator: op, left: expr, right };
    }
    return expr;
  }

  private parseLogicalAnd(): AST.Expression {
    let expr = this.parseEquality();
    while (this.check('OPERATOR', '&&')) {
      const op = this.consume('OPERATOR').value;
      const right = this.parseEquality();
      expr = { type: 'BinaryExpression', operator: op, left: expr, right };
    }
    return expr;
  }

  private parseEquality(): AST.Expression {
    let expr = this.parseRelational();
    while (this.check('OPERATOR', '==') || this.check('OPERATOR', '!=')) {
      const op = this.consume('OPERATOR').value;
      const right = this.parseRelational();
      expr = { type: 'BinaryExpression', operator: op, left: expr, right };
    }
    return expr;
  }

  private parseRelational(): AST.Expression {
    let expr = this.parseAdditive();
    while (['<', '<=', '>', '>='].includes(this.peek().value) && this.check('OPERATOR')) {
      const op = this.consume('OPERATOR').value;
      const right = this.parseAdditive();
      expr = { type: 'BinaryExpression', operator: op, left: expr, right };
    }
    return expr;
  }

  private parseAdditive(): AST.Expression {
    let expr = this.parseMultiplicative();
    while (['+', '-'].includes(this.peek().value) && this.check('OPERATOR')) {
      const op = this.consume('OPERATOR').value;
      const right = this.parseMultiplicative();
      expr = { type: 'BinaryExpression', operator: op, left: expr, right };
    }
    return expr;
  }

  private parseMultiplicative(): AST.Expression {
    let expr = this.parseUnary();
    while (['*', '/'].includes(this.peek().value) && this.check('OPERATOR')) {
      const op = this.consume('OPERATOR').value;
      const right = this.parseUnary();
      expr = { type: 'BinaryExpression', operator: op, left: expr, right };
    }
    return expr;
  }

  private parseUnary(): AST.Expression {
    if (['+', '-', '!'].includes(this.peek().value) && this.check('OPERATOR')) {
      const op = this.consume('OPERATOR').value;
      const argument = this.parseUnary();
      return { type: 'UnaryExpression', operator: op, argument };
    }
    if (this.check('OPERATOR', '<')) {
      // Typecast <type>expr
      this.consume('OPERATOR', '<');
      const targetType = this.consume('KEYWORD').value as AST.Type;
      this.consume('OPERATOR', '>');
      const expr = this.parseUnary();
      return { type: 'TypeCast', targetType, expression: expr };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): AST.Expression {
    if (this.match('PUNCTUATION', '(')) {
      const expr = this.parseExpression();
      this.consume('PUNCTUATION', ')');
      return expr;
    }

    if (this.check('BOOLEAN_LITERAL')) {
      const token = this.consume('BOOLEAN_LITERAL');
      return { type: 'Literal', value: token.value === 'true', valueType: 'boolean' };
    }

    if (this.check('STRING_LITERAL')) {
      const token = this.consume('STRING_LITERAL');
      return { type: 'Literal', value: token.value, valueType: 'string' };
    }

    if (this.check('NUMBER')) {
      const token = this.consume('NUMBER');
      const isFloat = token.value.includes('.');
      return { 
        type: 'Literal', 
        value: Number(token.value), 
        valueType: isFloat ? 'float' : 'int' 
      };
    }

    if (this.check('IDENTIFIER')) {
      const token = this.consume('IDENTIFIER');
      if (this.match('PUNCTUATION', '(')) {
        // Function call
        const args: AST.Expression[] = [];
        if (!this.check('PUNCTUATION', ')')) {
          do {
            args.push(this.parseExpression());
          } while (this.match('PUNCTUATION', ','));
        }
        this.consume('PUNCTUATION', ')');
        return { type: 'FunctionCall', callee: { type: 'Identifier', name: token.value }, args };
      }
      return { type: 'Identifier', name: token.value };
    }

    throw new Error(`Unexpected token in expression: ${this.peek().value} at line ${this.peek().line}`);
  }
}
