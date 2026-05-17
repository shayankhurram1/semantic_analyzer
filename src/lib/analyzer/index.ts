import { Parser } from './parser';
import { SymbolTableBuilder, Scope } from './symbol-table';
import { TypeChecker } from './type-checker';
import { Program } from './ast';
import { Token } from './lexer';

export interface AnalysisResult {
  tokens: Token[];
  scopes: Scope[];
  scopeLogs: any[];
  typeLogs: any[];
  ast: Program | null;
  errors: string[];
  warnings: string[];
}

export function analyze(input: string): AnalysisResult {
  try {
    const parser = new Parser(input);
    const ast = parser.parse();

    const stBuilder = new SymbolTableBuilder(ast);
    stBuilder.build();

    const typeChecker = new TypeChecker(ast);
    typeChecker.check();

    return {
      tokens: parser.getTokens(),
      scopes: stBuilder.allScopes,
      scopeLogs: stBuilder.scopeLogs,
      typeLogs: typeChecker.logs,
      ast,
      errors: [...stBuilder.errors, ...typeChecker.errors],
      warnings: stBuilder.warnings
    };
  } catch (e: any) {
    return {
      tokens: [],
      scopes: [],
      scopeLogs: [],
      typeLogs: [],
      ast: null,
      errors: [e.message],
      warnings: []
    };
  }
}
