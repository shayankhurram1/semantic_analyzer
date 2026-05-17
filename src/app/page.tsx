'use client';

import { useState } from 'react';
import { analyze, AnalysisResult } from '@/lib/analyzer';

const DEFAULT_CODE = `// 1. Detailed Error Detection
function evaluateLogic(): int {
    var a: int = 10;
    
    // Undeclared Variable Detection:
    var result: int = b + 5; // Error: 'b' is completely undeclared
    
    // Unused Variable Warning:
    var unusedCounter: int = 0; // Warning: declared but never used!

    if (a == 10) {
        return a;
        // Dead Code Detection:
        a = 20; // Error: Unreachable statement after return
    }
    
    return 0;
}

// 2. Type Checking
var num: int = 10;
var text: string = "hello";
var invalidSum: int = num + text; // Cannot add integer to a string

// 3. Scope Analysis
function doSomething(): void {
    var scopedVar: int = 42;
    if (scopedVar == 42) {
        var blockVar: int = 100;
    }
    // Scope Resolution Error:
    var x: int = blockVar; // Error: blockVar is out of scope here
}
`;

export default function Home() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<'errors' | 'tokens' | 'scopelogs' | 'scopes' | 'typecheck'>('errors');

  const handleAnalyze = () => {
    // Simple filter to strip comments for the lexer
    const codeWithoutComments = code.replace(/\/\/.*$/gm, '');
    const res = analyze(codeWithoutComments);
    setResult(res);
    setActiveTab(res.errors.length > 0 || (res.warnings && res.warnings.length > 0) ? 'errors' : 'scopelogs');
  };

  return (
    <main>
      <div className="layout">
        <div className="editor-container glass-panel">
          <h1 className="title">Semantic Analyzer</h1>
          <p className="subtitle">
            Demonstrating essential logical validations: Detailed Error Detection, Scope Analysis, and Type Checking.
          </p>
          
          <textarea 
            className="textarea" 
            value={code} 
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
          />
          <button className="btn" onClick={handleAnalyze}>
            Analyze Code Pipeline
          </button>

          <div className="description-panel">
            <h3>Compiler Pipeline Visualization:</h3>
            <ul>
              <li><span className="badge">Detailed Detection</span> Catches dead code, undeclared usage, and unused variables.</li>
              <li><span className="badge">Scope Tracking</span> Enters/exits blocks, resolving variables inside-out.</li>
              <li><span className="badge">Type Checker</span> Analyzes AST nodes, resolving types and catching logical errors!</li>
            </ul>
          </div>
        </div>

        <div className="output-container glass-panel">
          <h2 style={{ marginBottom: '16px', color: 'var(--text-primary)', fontWeight: 600 }}>Pipeline Visualizer</h2>
          
          {!result && (
            <div style={{ color: 'var(--text-secondary)', fontStyle: 'italic', textAlign: 'center', marginTop: '40px' }}>
              Click 'Analyze Code Pipeline' to visualize how the compiler parses and analyzes this code!
            </div>
          )}

          {result && (
            <>
              <div className="tabs-container">
                <button 
                  className={`tab-btn ${activeTab === 'errors' ? 'active' : ''}`}
                  onClick={() => setActiveTab('errors')}>
                  Diagnostics ({result.errors.length + (result.warnings?.length || 0)})
                </button>
                <button 
                  className={`tab-btn ${activeTab === 'tokens' ? 'active' : ''}`}
                  onClick={() => setActiveTab('tokens')}>
                  Tokens
                </button>
                <button 
                  className={`tab-btn ${activeTab === 'scopelogs' ? 'active' : ''}`}
                  onClick={() => setActiveTab('scopelogs')}>
                  Scope Analysis Logs
                </button>
                <button 
                  className={`tab-btn ${activeTab === 'scopes' ? 'active' : ''}`}
                  onClick={() => setActiveTab('scopes')}>
                  Symbol Tables
                </button>
                <button 
                  className={`tab-btn ${activeTab === 'typecheck' ? 'active' : ''}`}
                  onClick={() => setActiveTab('typecheck')}>
                  Type Checking Logs
                </button>
              </div>

              {activeTab === 'errors' && (
                <div>
                  {result.errors.length > 0 ? (
                    <div className="errors-panel">
                      <strong>Semantic Errors Caught ({result.errors.length}):</strong>
                      <ul className="errors-list">
                        {result.errors.map((err, i) => (
                          <li key={i}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="success-panel">
                      <span>✓ Analysis complete. All logical rules pass!</span>
                    </div>
                  )}

                  {result.warnings && result.warnings.length > 0 && (
                    <div className="warnings-panel">
                      <strong>Warnings ({result.warnings.length}):</strong>
                      <ul className="warnings-list">
                        {result.warnings.map((warn, i) => (
                          <li key={i}>{warn}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'tokens' && (
                <div style={{ overflowX: 'auto', maxHeight: '500px' }}>
                  <div style={{ color: 'var(--text-secondary)', marginBottom: '12px', fontSize: '14px' }}>
                    The Lexer turned the text into {result.tokens.length} tokens:
                  </div>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Token Type</th>
                        <th>Lexeme Value</th>
                        <th>Line:Col</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.tokens.map((t, i) => (
                        <tr key={i}>
                          <td style={{ color: 'var(--text-secondary)' }}>{i + 1}</td>
                          <td><strong style={{ color: 'var(--primary)' }}>{t.type}</strong></td>
                          <td>{t.value ? `"${t.value}"` : 'EOF'}</td>
                          <td style={{ color: 'var(--text-secondary)' }}>{t.line}:{t.col}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'scopelogs' && (
                <div style={{ overflowX: 'auto', maxHeight: '500px' }}>
                  <div style={{ color: 'var(--text-secondary)', marginBottom: '12px', fontSize: '14px' }}>
                    Audit Log of Scope Entry, Exit, and Variable Resolutions:
                  </div>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Action</th>
                        <th>Active Scope ID</th>
                        <th>Event Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.scopeLogs && result.scopeLogs.map((log, i) => (
                        <tr key={i} style={{ background: log.isError ? 'rgba(255, 59, 48, 0.05)' : 'transparent' }}>
                          <td>
                            <strong style={{ 
                              color: log.action.includes('Enter') ? 'var(--success-color)' : 
                                     log.action.includes('Exit') ? 'var(--text-secondary)' : 
                                     'var(--primary)' 
                            }}>
                              {log.action}
                            </strong>
                          </td>
                          <td>Scope {log.scopeId}</td>
                          <td style={{ color: log.isError ? 'var(--error-color)' : 'var(--text-primary)' }}>
                            {log.details}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'scopes' && (
                <div style={{ overflowX: 'auto', maxHeight: '500px' }}>
                  <div style={{ color: 'var(--text-secondary)', marginBottom: '12px', fontSize: '14px' }}>
                    Symbol Tables generated per scope block:
                  </div>
                  {result.scopes.map((s, idx) => {
                    const symbols: any[] = [];
                    s.symbols.forEach((val, key) => symbols.push({ key, ...val }));

                    return (
                      <div key={idx} style={{ marginBottom: '32px' }}>
                        <h4 style={{ marginBottom: '12px', color: 'var(--text-primary)' }}>
                          Scope {s.id} [{s.scopeType}] {s.parent ? `(Child of Scope ${s.parent.id})` : '(Root)'}
                        </h4>
                        {symbols.length === 0 ? (
                          <div style={{ color: 'var(--text-secondary)', fontStyle: 'italic', padding: '12px 16px', background: 'rgba(120,120,128,0.05)', borderRadius: '12px' }}>
                            No identifiers declared in this scope.
                          </div>
                        ) : (
                          <table className="data-table">
                            <thead>
                              <tr>
                                <th>Identifier Name</th>
                                <th>Type</th>
                                <th>Category</th>
                                <th>Params</th>
                              </tr>
                            </thead>
                            <tbody>
                              {symbols.map((sym, i) => (
                                <tr key={i}>
                                  <td><strong>{sym.key}</strong></td>
                                  <td><span style={{ color: 'var(--primary)', fontWeight: 500 }}>{sym.type}</span></td>
                                  <td>{sym.isFunction ? 'Function' : 'Variable/Parameter'}</td>
                                  <td style={{ color: 'var(--text-secondary)' }}>
                                    {sym.isFunction && sym.paramTypes ? `(${sym.paramTypes.join(', ')})` : '-'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'typecheck' && (
                <div style={{ overflowX: 'auto', maxHeight: '500px' }}>
                  <div style={{ color: 'var(--text-secondary)', marginBottom: '12px', fontSize: '14px' }}>
                    Audit Log from the Type Checker's bottom-up AST traversal:
                  </div>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Action Evaluated</th>
                        <th>Details</th>
                        <th>Resolution</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.typeLogs && result.typeLogs.map((log, i) => (
                        <tr key={i} style={{ background: log.isError ? 'rgba(255, 59, 48, 0.05)' : 'transparent' }}>
                          <td><strong style={{ color: 'var(--text-primary)' }}>{log.action}</strong></td>
                          <td style={{ color: 'var(--text-secondary)' }}>{log.details}</td>
                          <td>
                            {log.isError ? (
                              <span style={{ color: 'var(--error-color)', fontWeight: 500 }}>{log.result}</span>
                            ) : (
                              <span style={{ color: 'var(--success-color)', fontWeight: 500 }}>{log.result}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  
                  {(!result.typeLogs || result.typeLogs.length === 0) && (
                    <div style={{ color: 'var(--text-secondary)', fontStyle: 'italic', padding: '12px 16px', background: 'rgba(120,120,128,0.05)', borderRadius: '12px' }}>
                      No type logs generated.
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
