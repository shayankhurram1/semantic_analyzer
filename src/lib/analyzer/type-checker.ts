import * as AST from './ast';

export interface TypeLog {
  action: string;
  details: string;
  result: string;
  isError: boolean;
}

export class TypeChecker {
  public errors: string[] = [];
  public logs: TypeLog[] = [];

  constructor(private program: AST.Program) {}

  public check(): void {
    this.visitProgram(this.program);
  }

  private reportError(msg: string) {
    this.errors.push(msg);
  }

  private log(action: string, details: string, result: string, isError: boolean = false) {
    this.logs.push({ action, details, result, isError });
  }

  private isAssignable(target: AST.Type, source: AST.Type): boolean {
    if (source === 'unknown' || target === 'unknown') return true;
    return target === source;
  }

  private visitProgram(node: AST.Program) {
    for (const stmt of node.body) {
      this.visitStatement(stmt);
    }
  }

  private visitStatement(node: AST.Statement) {
    switch (node.type) {
      case 'FunctionDeclaration':
        this.visitBlockStatement((node as AST.FunctionDeclaration).body);
        break;
      case 'VariableDeclaration':
        const varNode = node as AST.VariableDeclaration;
        this.visitExpression(varNode.init);
        if (!this.isAssignable(varNode.varType, varNode.init.resolvedType!)) {
          const errMsg = `Cannot assign type '${varNode.init.resolvedType}' to variable '${varNode.name.name}' of type '${varNode.varType}'`;
          this.reportError(`Type Checking Error: ${errMsg}`);
          this.log('Variable Assignment', `Assigning to '${varNode.name.name}' (${varNode.varType})`, `Error: ${errMsg}`, true);
        } else {
          this.log('Variable Assignment', `Assigning to '${varNode.name.name}' (${varNode.varType})`, `Valid (${varNode.varType})`);
        }
        break;
      case 'BlockStatement':
        this.visitBlockStatement(node as AST.BlockStatement);
        break;
      case 'IfStatement':
        const ifNode = node as AST.IfStatement;
        this.visitExpression(ifNode.condition);
        this.visitBlockStatement(ifNode.consequent);
        if (ifNode.alternate) this.visitBlockStatement(ifNode.alternate);
        break;
      case 'WhileStatement':
        const whileNode = node as AST.WhileStatement;
        this.visitExpression(whileNode.condition);
        this.visitBlockStatement(whileNode.body);
        break;
      case 'ExpressionStatement':
        this.visitExpression((node as AST.ExpressionStatement).expression);
        break;
    }
  }

  private visitBlockStatement(node: AST.BlockStatement) {
    let isDeadCode = false;
    for (const stmt of node.body) {
      if (isDeadCode) {
        const errMsg = `Unreachable statement found after return, break, or continue`;
        this.reportError(`Dead Code Error: ${errMsg}`);
        this.log('Dead Code Check', `Unreachable ${stmt.type}`, `Error: ${errMsg}`, true);
        break; // Report once per block to avoid spam
      }
      this.visitStatement(stmt);
      if (stmt.type === 'ReturnStatement' || stmt.type === 'BreakStatement' || stmt.type === 'ContinueStatement') {
        isDeadCode = true;
      }
    }
  }

  private visitExpression(node: AST.Expression) {
    switch (node.type) {
      case 'AssignmentExpression':
        this.visitExpression(node.right);
        if (node.left.declarationNode) {
          const decl = node.left.declarationNode as AST.VariableDeclaration | AST.Parameter;
          const targetType = decl.type === 'VariableDeclaration' ? decl.varType : decl.paramType;
          node.left.resolvedType = targetType;
          
          if (!this.isAssignable(targetType, node.right.resolvedType!)) {
            const errMsg = `Cannot assign type '${node.right.resolvedType}' to '${node.left.name}' (type '${targetType}')`;
            this.reportError(`Type Checking Error: ${errMsg}`);
            this.log('Assignment', `Assigning to '${node.left.name}'`, `Error: ${errMsg}`, true);
          } else {
            this.log('Assignment', `Assigning to '${node.left.name}'`, `Valid (${targetType})`);
          }
          node.resolvedType = targetType;
        } else {
          node.left.resolvedType = 'unknown';
          node.resolvedType = 'unknown';
          this.log('Assignment', `Assigning to unknown identifier '${node.left.name}'`, `Unknown`, true);
        }
        break;

      case 'BinaryExpression':
        this.visitExpression(node.left);
        this.visitExpression(node.right);
        
        const lt = node.left.resolvedType!;
        const rt = node.right.resolvedType!;
        
        if (node.operator === '+') {
          if (lt === 'string' && rt === 'string') {
            node.resolvedType = 'string';
            this.log('Binary Operation (+)', `String Concatenation`, `Valid (string)`);
          } else if (lt === 'int' && rt === 'int') {
            node.resolvedType = 'int';
            this.log('Binary Operation (+)', `Integer Addition`, `Valid (int)`);
          } else if (lt !== 'unknown' && rt !== 'unknown') {
            const errMsg = `Illogical operation, cannot apply operator '+' to types '${lt}' and '${rt}'`;
            this.reportError(`Type Checking Error: ${errMsg}`);
            this.log('Binary Operation (+)', `Adding '${lt}' and '${rt}'`, `Error: ${errMsg}`, true);
            node.resolvedType = 'unknown';
          } else {
            node.resolvedType = 'unknown';
          }
        } else if (['-', '*', '/'].includes(node.operator)) {
          if (lt === 'int' && rt === 'int') {
            node.resolvedType = 'int';
            this.log(`Binary Operation (${node.operator})`, `Math operation`, `Valid (int)`);
          } else if (lt !== 'unknown' && rt !== 'unknown') {
            const errMsg = `Operator '${node.operator}' cannot be applied to types '${lt}' and '${rt}'`;
            this.reportError(`Type Checking Error: ${errMsg}`);
            this.log(`Binary Operation (${node.operator})`, `Applying to '${lt}' and '${rt}'`, `Error: ${errMsg}`, true);
            node.resolvedType = 'unknown';
          } else {
            node.resolvedType = 'unknown';
          }
        } else if (['<', '<=', '>', '>=', '==', '!='].includes(node.operator)) {
          if (lt !== rt && lt !== 'unknown' && rt !== 'unknown') {
            const errMsg = `Cannot compare types '${lt}' and '${rt}'`;
            this.reportError(`Type Checking Error: ${errMsg}`);
            this.log(`Comparison (${node.operator})`, `Comparing '${lt}' with '${rt}'`, `Error: ${errMsg}`, true);
          } else if (lt !== 'unknown' && rt !== 'unknown') {
            this.log(`Comparison (${node.operator})`, `Comparing '${lt}' with '${rt}'`, `Valid (boolean)`);
          }
          node.resolvedType = 'boolean';
        }
        break;

      case 'UnaryExpression':
        this.visitExpression(node.argument);
        node.resolvedType = node.argument.resolvedType;
        break;

      case 'FunctionCall':
        if (node.callee.declarationNode) {
          const fnDecl = node.callee.declarationNode as AST.FunctionDeclaration;
          node.callee.resolvedType = fnDecl.returnType;
          node.resolvedType = fnDecl.returnType;

          let hasError = false;
          if (fnDecl.params.length !== node.args.length) {
            const errMsg = `Function '${fnDecl.name.name}' requires exactly ${fnDecl.params.length} arguments, but was called with ${node.args.length}`;
            this.reportError(`Function Arguments Error: ${errMsg}`);
            this.log('Function Call', `Calling '${fnDecl.name.name}'`, `Error: ${errMsg}`, true);
            hasError = true;
          }

          for (let i = 0; i < node.args.length; i++) {
            this.visitExpression(node.args[i]);
            if (i < fnDecl.params.length) {
              const paramType = fnDecl.params[i].paramType;
              if (!this.isAssignable(paramType, node.args[i].resolvedType!)) {
                const errMsg = `Argument ${i+1} of '${fnDecl.name.name}' expects type '${paramType}', but got '${node.args[i].resolvedType}'`;
                this.reportError(`Function Arguments Error: ${errMsg}`);
                this.log('Function Call Arg', `Checking argument ${i+1}`, `Error: ${errMsg}`, true);
                hasError = true;
              }
            }
          }
          
          if (!hasError) {
            this.log('Function Call', `Calling '${fnDecl.name.name}'`, `Valid (Returns ${fnDecl.returnType})`);
          }

        } else {
          node.callee.resolvedType = 'unknown';
          node.resolvedType = 'unknown';
          for (const arg of node.args) {
            this.visitExpression(arg);
          }
          this.log('Function Call', `Calling unknown function '${node.callee.name}'`, `Unknown`, true);
        }
        break;

      case 'Identifier':
        if (node.declarationNode) {
          const decl = node.declarationNode as AST.VariableDeclaration | AST.Parameter;
          node.resolvedType = decl.type === 'VariableDeclaration' ? decl.varType : decl.paramType;
        } else {
          node.resolvedType = 'unknown';
        }
        break;

      case 'Literal':
        node.resolvedType = node.valueType;
        break;
    }
  }
}
