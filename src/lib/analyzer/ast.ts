export type Type = 'int' | 'float' | 'boolean' | 'string' | 'void' | 'unknown';

export interface ASTNode {
  type: string;
  resolvedType?: Type;
  scopeId?: number;
}

export interface Program extends ASTNode {
  type: 'Program';
  body: Statement[];
}

export type Statement =
  | FunctionDeclaration
  | VariableDeclaration
  | BlockStatement
  | IfStatement
  | WhileStatement
  | BreakStatement
  | ContinueStatement
  | ReturnStatement
  | ExpressionStatement;

export interface FunctionDeclaration extends ASTNode {
  type: 'FunctionDeclaration';
  name: Identifier;
  params: Parameter[];
  returnType: Type;
  body: BlockStatement;
}

export interface Parameter extends ASTNode {
  type: 'Parameter';
  name: Identifier;
  paramType: Type;
}

export interface VariableDeclaration extends ASTNode {
  type: 'VariableDeclaration';
  name: Identifier;
  varType: Type;
  init: Expression;
}

export interface BlockStatement extends ASTNode {
  type: 'BlockStatement';
  body: Statement[];
}

export interface IfStatement extends ASTNode {
  type: 'IfStatement';
  condition: Expression;
  consequent: BlockStatement;
  alternate?: BlockStatement;
}

export interface WhileStatement extends ASTNode {
  type: 'WhileStatement';
  condition: Expression;
  body: BlockStatement;
}

export interface BreakStatement extends ASTNode {
  type: 'BreakStatement';
}

export interface ContinueStatement extends ASTNode {
  type: 'ContinueStatement';
}

export interface ReturnStatement extends ASTNode {
  type: 'ReturnStatement';
  argument?: Expression;
}

export interface ExpressionStatement extends ASTNode {
  type: 'ExpressionStatement';
  expression: Expression;
}

export type Expression =
  | BinaryExpression
  | UnaryExpression
  | Identifier
  | Literal
  | TypeCast
  | FunctionCall
  | AssignmentExpression;

export interface BinaryExpression extends ASTNode {
  type: 'BinaryExpression';
  operator: string;
  left: Expression;
  right: Expression;
}

export interface UnaryExpression extends ASTNode {
  type: 'UnaryExpression';
  operator: string;
  argument: Expression;
}

export interface Identifier extends ASTNode {
  type: 'Identifier';
  name: string;
  declarationNode?: ASTNode;
}

export interface Literal extends ASTNode {
  type: 'Literal';
  value: any;
  valueType: Type; // Note: 'type' is 'Literal', so we use valueType for the language type
}

export interface TypeCast extends ASTNode {
  type: 'TypeCast';
  targetType: Type;
  expression: Expression;
}

export interface FunctionCall extends ASTNode {
  type: 'FunctionCall';
  callee: Identifier;
  args: Expression[];
}

export interface AssignmentExpression extends ASTNode {
  type: 'AssignmentExpression';
  left: Identifier;
  right: Expression;
}
