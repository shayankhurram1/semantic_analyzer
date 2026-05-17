import * as AST from './ast';

export class SymbolInfo {
  constructor(
    public name: string,
    public type: AST.Type,
    public declarationNode: AST.ASTNode,
    public isFunction: boolean = false,
    public paramTypes?: AST.Type[],
    public usageCount: number = 0
  ) {}
}

export class Scope {
  public symbols: Map<string, SymbolInfo> = new Map();

  constructor(public id: number, public parent: Scope | null, public scopeType: string) {}

  public define(symbol: SymbolInfo): void {
    if (this.symbols.has(symbol.name)) {
      throw new Error(`Redeclaration of '${symbol.name}' in the same scope`);
    }
    this.symbols.set(symbol.name, symbol);
  }

  public resolve(name: string): SymbolInfo | null {
    if (this.symbols.has(name)) {
      return this.symbols.get(name)!;
    }
    if (this.parent) {
      return this.parent.resolve(name);
    }
    return null;
  }
}

export interface ScopeLog {
  action: string;
  scopeId: number;
  details: string;
  isError: boolean;
}

export class SymbolTableBuilder {
  private currentScope: Scope | null = null;
  private scopeCounter: number = 0;
  private program: AST.Program;
  
  public errors: string[] = [];
  public warnings: string[] = [];
  public allScopes: Scope[] = [];
  public scopeLogs: ScopeLog[] = [];

  constructor(program: AST.Program) {
    this.program = program;
  }

  private log(action: string, scopeId: number, details: string, isError: boolean = false) {
    this.scopeLogs.push({ action, scopeId, details, isError });
  }

  private enterScope(scopeType: string): void {
    const newScope = new Scope(this.scopeCounter++, this.currentScope, scopeType);
    this.allScopes.push(newScope);
    this.currentScope = newScope;
    this.log('Enter Scope', newScope.id, `Created ${scopeType} Scope (Parent: ${newScope.parent ? newScope.parent.id : 'None'})`);
  }

  private exitScope(): void {
    if (this.currentScope) {
      this.log('Exit Scope', this.currentScope.id, `Closing ${this.currentScope.scopeType} Scope`);
      this.currentScope = this.currentScope.parent;
    }
  }

  public build(): void {
    this.enterScope('Global'); // Global scope
    this.visitProgram(this.program);
    this.exitScope();

    // Check for unused variables
    for (const scope of this.allScopes) {
      scope.symbols.forEach(sym => {
        if (!sym.isFunction && sym.usageCount === 0) {
          this.warnings.push(`Unused Variable Warning: Variable '${sym.name}' is declared but never used.`);
        }
      });
    }
  }

  private visitProgram(node: AST.Program) {
    node.scopeId = this.currentScope!.id;
    for (const stmt of node.body) {
      this.visitStatement(stmt);
    }
  }

  private visitStatement(node: AST.Statement) {
    node.scopeId = this.currentScope!.id;
    switch (node.type) {
      case 'FunctionDeclaration':
        this.visitFunctionDeclaration(node);
        break;
      case 'VariableDeclaration':
        this.visitVariableDeclaration(node);
        break;
      case 'BlockStatement':
        this.visitBlockStatement(node, 'Block');
        break;
      case 'IfStatement':
        this.visitExpression(node.condition);
        this.visitBlockStatement(node.consequent, 'If Block');
        if (node.alternate) this.visitBlockStatement(node.alternate, 'Else Block');
        break;
      case 'WhileStatement':
        this.visitExpression(node.condition);
        this.visitBlockStatement(node.body, 'While Block');
        break;
      case 'ReturnStatement':
        if (node.argument) this.visitExpression(node.argument);
        break;
      case 'ExpressionStatement':
        this.visitExpression(node.expression);
        break;
      case 'BreakStatement':
      case 'ContinueStatement':
        // Nothing to declare or resolve here
        break;
    }
  }

  private visitFunctionDeclaration(node: AST.FunctionDeclaration) {
    try {
      const paramTypes = node.params.map(p => p.paramType);
      this.currentScope!.define(new SymbolInfo(node.name.name, node.returnType, node, true, paramTypes));
      this.log('Declare', this.currentScope!.id, `Function '${node.name.name}' visible in Scope ${this.currentScope!.id}`);
    } catch (e: any) {
      this.errors.push(e.message);
      this.log('Error', this.currentScope!.id, e.message, true);
    }

    this.enterScope('Function');
    node.body.scopeId = this.currentScope!.id;

    for (const param of node.params) {
      param.scopeId = this.currentScope!.id;
      try {
        this.currentScope!.define(new SymbolInfo(param.name.name, param.paramType, param));
        this.log('Declare', this.currentScope!.id, `Parameter '${param.name.name}' visible in Scope ${this.currentScope!.id}`);
      } catch (e: any) {
        this.errors.push(e.message);
        this.log('Error', this.currentScope!.id, e.message, true);
      }
    }

    for (const stmt of node.body.body) {
      this.visitStatement(stmt);
    }
    
    this.exitScope();
  }

  private visitVariableDeclaration(node: AST.VariableDeclaration) {
    this.visitExpression(node.init);
    try {
      this.currentScope!.define(new SymbolInfo(node.name.name, node.varType, node));
      this.log('Declare', this.currentScope!.id, `Variable '${node.name.name}' visible in Scope ${this.currentScope!.id}`);
    } catch (e: any) {
      this.errors.push(e.message);
      this.log('Error', this.currentScope!.id, e.message, true);
    }
  }

  private visitBlockStatement(node: AST.BlockStatement, scopeType: string) {
    this.enterScope(scopeType);
    node.scopeId = this.currentScope!.id;
    for (const stmt of node.body) {
      this.visitStatement(stmt);
    }
    this.exitScope();
  }

  private visitExpression(node: AST.Expression) {
    node.scopeId = this.currentScope!.id;
    switch (node.type) {
      case 'AssignmentExpression':
        this.resolveIdentifier(node.left);
        this.visitExpression(node.right);
        break;
      case 'BinaryExpression':
        this.visitExpression(node.left);
        this.visitExpression(node.right);
        break;
      case 'UnaryExpression':
      case 'TypeCast':
        this.visitExpression((node as any).argument || (node as AST.TypeCast).expression);
        break;
      case 'FunctionCall':
        this.resolveIdentifier(node.callee);
        for (const arg of node.args) {
          this.visitExpression(arg);
        }
        break;
      case 'Identifier':
        this.resolveIdentifier(node);
        break;
      case 'Literal':
        break;
    }
  }

  private resolveIdentifier(node: AST.Identifier) {
    node.scopeId = this.currentScope!.id;
    
    // Custom resolution trace logic
    let resolvedScope: Scope | null = null;
    let curr: Scope | null = this.currentScope;
    while (curr) {
      if (curr.symbols.has(node.name)) {
        resolvedScope = curr;
        break;
      }
      curr = curr.parent;
    }

    if (!resolvedScope) {
      const errMsg = `Undeclared Variable Error: Variable or function '${node.name}' is used before declaration (or completely undeclared)`;
      this.errors.push(errMsg);
      this.log('Resolve', this.currentScope!.id, `Attempted to resolve '${node.name}', but found nothing.`, true);
    } else {
      const symbol = resolvedScope.symbols.get(node.name)!;
      symbol.usageCount++;
      node.declarationNode = symbol.declarationNode;
      this.log('Resolve', this.currentScope!.id, `Resolved '${node.name}' to Scope ${resolvedScope.id} (${resolvedScope.scopeType})`);
    }
  }
}
