import React, { useState, useRef, useImperativeHandle, forwardRef, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { format } from 'sql-formatter';
import './QueryEditor.css';

const QueryEditor = forwardRef(({ selectedDatabase, selectedTable, onQueryExecute, onResultsUpdate }, ref) => {
  const [tabs, setTabs] = useState([
    { id: 1, name: 'Query 1', query: '-- Write your SQL query here\nSELECT * FROM table_name LIMIT 10;', isModified: false }
  ]);
  const [activeTabId, setActiveTabId] = useState(1);
  const [nextTabId, setNextTabId] = useState(2);
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionResult, setExecutionResult] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [queryHistory, setQueryHistory] = useState([]);
  const [tables, setTables] = useState([]);
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const isSettingQueryProgrammatically = useRef(false);

  const activeTab = tabs.find(tab => tab.id === activeTabId);

  // Load query history when database changes
  useEffect(() => {
    if (selectedDatabase) {
      loadQueryHistory();
      loadTablesForAutocomplete();
    }
  }, [selectedDatabase]);

  const loadQueryHistory = async () => {
    try {
      const result = await window.electronAPI.getQueryHistory(selectedDatabase);
      setQueryHistory(result || []);
    } catch (error) {
      console.error('Failed to load query history:', error);
      setQueryHistory([]);
    }
  };

  const loadTablesForAutocomplete = async () => {
    try {
      const result = await window.electronAPI.getTables(selectedDatabase);
      if (result && result.success) {
        setTables(result.tables.map(t => t.name));
      } else {
        setTables([]);
      }
    } catch (error) {
      console.error('Failed to load tables:', error);
      setTables([]);
    }
  };

  // Expose methods to parent component
  useImperativeHandle(ref, () => ({
    setQuery: (newQuery) => {
      isSettingQueryProgrammatically.current = true;

      // Update the tab state
      setTabs(tabs.map(tab =>
        tab.id === activeTabId
          ? { ...tab, query: newQuery, isModified: true }
          : tab
      ));

      // Also directly set the editor value to prevent stacking
      if (editorRef.current) {
        const editor = editorRef.current;
        const model = editor.getModel();
        if (model) {
          model.setValue(newQuery);
        }
      }

      // Reset flag after a short delay
      setTimeout(() => {
        isSettingQueryProgrammatically.current = false;
      }, 100);
    },
    executeQuery: async () => {
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab && activeTab.query.trim()) {
        await executeQuery(activeTab.query);
      }
    },
    insertText: (text) => {
      if (editorRef.current) {
        const editor = editorRef.current;
        const position = editor.getPosition();
        editor.executeEdits('', [{
          range: {
            startLineNumber: position.lineNumber,
            startColumn: position.column,
            endLineNumber: position.lineNumber,
            endColumn: position.column
          },
          text: text
        }]);
        editor.focus();
      }
    },
    getQuery: () => activeTab?.query || ''
  }));

  const handleEditorDidMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Configure SQL language features with dynamic table names
    monaco.languages.registerCompletionItemProvider('sql', {
      provideCompletionItems: (model, position) => {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn
        };

        const suggestions = [
          // SQL Keywords
          { label: 'SELECT', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'SELECT ', range },
          { label: 'FROM', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'FROM ', range },
          { label: 'WHERE', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'WHERE ', range },
          { label: 'INSERT INTO', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'INSERT INTO ', range },
          { label: 'UPDATE', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'UPDATE ', range },
          { label: 'DELETE FROM', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'DELETE FROM ', range },
          { label: 'ORDER BY', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'ORDER BY ', range },
          { label: 'GROUP BY', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'GROUP BY ', range },
          { label: 'HAVING', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'HAVING ', range },
          { label: 'JOIN', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'JOIN ', range },
          { label: 'LEFT JOIN', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'LEFT JOIN ', range },
          { label: 'RIGHT JOIN', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'RIGHT JOIN ', range },
          { label: 'INNER JOIN', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'INNER JOIN ', range },
          { label: 'OUTER JOIN', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'OUTER JOIN ', range },
          { label: 'ON', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'ON ', range },
          { label: 'AND', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'AND ', range },
          { label: 'OR', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'OR ', range },
          { label: 'NOT', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'NOT ', range },
          { label: 'IN', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'IN ', range },
          { label: 'LIKE', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'LIKE ', range },
          { label: 'BETWEEN', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'BETWEEN ', range },
          { label: 'LIMIT', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'LIMIT ', range },
          { label: 'OFFSET', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'OFFSET ', range },
          { label: 'AS', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'AS ', range },
          { label: 'DISTINCT', kind: monaco.languages.CompletionItemKind.Keyword, insertText: 'DISTINCT ', range },
          { label: 'COUNT', kind: monaco.languages.CompletionItemKind.Function, insertText: 'COUNT()', range },
          { label: 'SUM', kind: monaco.languages.CompletionItemKind.Function, insertText: 'SUM()', range },
          { label: 'AVG', kind: monaco.languages.CompletionItemKind.Function, insertText: 'AVG()', range },
          { label: 'MAX', kind: monaco.languages.CompletionItemKind.Function, insertText: 'MAX()', range },
          { label: 'MIN', kind: monaco.languages.CompletionItemKind.Function, insertText: 'MIN()', range },

          // Add table names
          ...tables.map(table => ({
            label: table,
            kind: monaco.languages.CompletionItemKind.Table,
            insertText: `\`${table}\``,
            detail: 'Table',
            range
          }))
        ];
        return { suggestions };
      }
    });

    // Add keyboard shortcut for execution (Cmd/Ctrl + Enter)
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      handleExecuteQuery();
    });

    // Add keyboard shortcut for running selected text (Cmd/Ctrl + Shift + Enter)
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => {
      handleExecuteSelected();
    });
  };

  const updateTabQuery = (tabId, newQuery) => {
    setTabs(tabs.map(tab =>
      tab.id === tabId
        ? { ...tab, query: newQuery, isModified: true }
        : tab
    ));
  };

  const handleAddTab = () => {
    const newTab = {
      id: nextTabId,
      name: `Query ${nextTabId}`,
      query: '-- New query\nSELECT * FROM table_name LIMIT 10;',
      isModified: false
    };
    setTabs([...tabs, newTab]);
    setActiveTabId(nextTabId);
    setNextTabId(nextTabId + 1);
  };

  const handleCloseTab = (tabId, e) => {
    e.stopPropagation();

    if (tabs.length === 1) {
      // Don't close the last tab, just clear it
      setTabs([{ id: tabs[0].id, name: 'Query 1', query: '', isModified: false }]);
      return;
    }

    const tabIndex = tabs.findIndex(t => t.id === tabId);
    const newTabs = tabs.filter(t => t.id !== tabId);
    setTabs(newTabs);

    if (activeTabId === tabId) {
      // Switch to the tab before the closed one, or the first tab
      const newActiveTab = newTabs[Math.max(0, tabIndex - 1)];
      setActiveTabId(newActiveTab.id);
    }
  };

  const handleExecuteQuery = async () => {
    if (!selectedDatabase) {
      setExecutionResult({ success: false, error: 'Please select a database first' });
      return;
    }

    const query = activeTab?.query?.trim();
    if (!query) {
      setExecutionResult({ success: false, error: 'Query cannot be empty' });
      return;
    }

    await executeQuery(query);
  };

  const handleExecuteSelected = async () => {
    if (!selectedDatabase) {
      setExecutionResult({ success: false, error: 'Please select a database first' });
      return;
    }

    const editor = editorRef.current;
    if (!editor) return;

    const selection = editor.getSelection();
    const selectedText = editor.getModel().getValueInRange(selection).trim();

    if (!selectedText) {
      // If nothing selected, execute entire query
      await handleExecuteQuery();
      return;
    }

    await executeQuery(selectedText);
  };

  const executeQuery = async (query) => {
    setIsExecuting(true);
    setExecutionResult(null);

    try {
      console.log('[QueryEditor] Executing query:', query.substring(0, 100));
      const result = await window.electronAPI.executeQuery(selectedDatabase, query);
      console.log('[QueryEditor] Got result:', { success: result.success, rowCount: result.rowCount, fieldsCount: result.fields?.length });
      setExecutionResult(result);

      if (result.success && onResultsUpdate) {
        console.log('[QueryEditor] Calling onResultsUpdate with result');
        onResultsUpdate(result);
      } else {
        console.log('[QueryEditor] NOT calling onResultsUpdate:', { success: result.success, hasCallback: !!onResultsUpdate });
      }

      if (onQueryExecute) {
        onQueryExecute({ query, result });
      }

      // Reload history after execution
      loadQueryHistory();
    } catch (error) {
      console.error('[QueryEditor] Query execution error:', error);
      setExecutionResult({
        success: false,
        error: error.message || 'Failed to execute query'
      });
    } finally {
      setIsExecuting(false);
    }
  };

  const handleFormatQuery = () => {
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (!activeTab || !activeTab.query.trim()) return;

    try {
      const formattedQuery = format(activeTab.query, {
        language: 'mysql',
        uppercase: true,
        indent: '  '
      });
      updateTabQuery(activeTabId, formattedQuery);
    } catch (error) {
      console.error('Failed to format query:', error);
      alert('Failed to format SQL query. Please check your syntax.');
    }
  };

  const handleClearQuery = async () => {
    // If a table is selected, reset to default SELECT query for that table
    // Otherwise, just clear the query
    const defaultQuery = selectedTable
      ? `SELECT * FROM \`${selectedTable}\` LIMIT 100;`
      : '';

    updateTabQuery(activeTabId, defaultQuery);
    setExecutionResult(null);

    // If there's a default query (table is selected), execute it
    if (defaultQuery) {
      // Small delay to ensure the editor updates
      setTimeout(() => {
        executeQuery(defaultQuery);
      }, 100);
    } else if (onResultsUpdate) {
      onResultsUpdate(null);
    }
  };

  const handleRunFromHistory = async (historyQuery) => {
    updateTabQuery(activeTabId, historyQuery);
    setShowHistory(false);
    // Small delay to ensure editor updates
    setTimeout(() => executeQuery(historyQuery), 100);
  };

  const handleClearHistory = async () => {
    if (confirm('Are you sure you want to clear all query history?')) {
      try {
        await window.electronAPI.clearQueryHistory();
        setQueryHistory([]);
      } catch (error) {
        console.error('Failed to clear history:', error);
      }
    }
  };

  const getExecutionStatusMessage = () => {
    if (!executionResult) return null;

    if (executionResult.success) {
      const { executionTime, rowCount, affectedRows } = executionResult;
      if (affectedRows !== undefined) {
        return `✅ Query executed successfully in ${executionTime}ms. ${affectedRows} rows affected.`;
      }
      return `✅ Query executed successfully in ${executionTime}ms. ${rowCount} rows returned.`;
    } else {
      return `❌ Error: ${executionResult.error}`;
    }
  };

  return (
    <div className="query-editor">
      {/* Tab Bar */}
      <div className="tab-bar">
        <div className="tabs">
          {tabs.map(tab => (
            <div
              key={tab.id}
              className={`tab ${tab.id === activeTabId ? 'active' : ''}`}
              onClick={() => setActiveTabId(tab.id)}
            >
              <span className="tab-name">
                {tab.name}
                {tab.isModified && <span className="modified-indicator">●</span>}
              </span>
              <button
                className="tab-close"
                onClick={(e) => handleCloseTab(tab.id, e)}
                title="Close tab"
              >
                ✕
              </button>
            </div>
          ))}
          <button className="tab-add" onClick={handleAddTab} title="New query tab">
            +
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="editor-toolbar">
        <div className="toolbar-left">
          <button
            className="btn btn-primary"
            onClick={handleExecuteQuery}
            disabled={isExecuting || !selectedDatabase}
            title="Run entire query (⌘+Enter)"
          >
            {isExecuting ? '⏳ Executing...' : '▶️ Run'}
          </button>
          <button
            className="btn btn-secondary"
            onClick={handleExecuteSelected}
            disabled={isExecuting || !selectedDatabase}
            title="Run selected query (⌘+Shift+Enter)"
          >
            ⚡ Run Selected
          </button>
          <button
            className="btn btn-secondary"
            onClick={handleFormatQuery}
            disabled={isExecuting}
            title="Format SQL"
          >
            ✨ Format
          </button>
          <button
            className="btn btn-secondary"
            onClick={handleClearQuery}
            disabled={isExecuting}
            title="Clear query"
          >
            🗑️ Clear
          </button>
          <button
            className={`btn btn-secondary ${showHistory ? 'active' : ''}`}
            onClick={() => setShowHistory(!showHistory)}
            title="Query history"
          >
            📜 History ({queryHistory.length})
          </button>
        </div>
      </div>

      {/* Query History Panel */}
      {showHistory && (
        <div className="query-history-panel">
          <div className="history-header">
            <h4>Query History</h4>
            <button
              className="btn-clear-history"
              onClick={handleClearHistory}
              disabled={queryHistory.length === 0}
            >
              🗑️ Clear All
            </button>
          </div>
          <div className="history-list">
            {queryHistory.length === 0 ? (
              <div className="history-empty">No query history</div>
            ) : (
              queryHistory.map((item, index) => (
                <div
                  key={index}
                  className={`history-item ${item.success ? 'success' : 'error'}`}
                  onClick={() => handleRunFromHistory(item.query)}
                >
                  <div className="history-query">{item.query}</div>
                  <div className="history-meta">
                    <span className="history-time">
                      {new Date(item.timestamp).toLocaleString()}
                    </span>
                    <span className="history-duration">{item.executionTime}ms</span>
                    {item.success ? (
                      <span className="history-status success">✓</span>
                    ) : (
                      <span className="history-status error">✗</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Editor Container */}
      <div className="editor-container">
        <Editor
          height="100%"
          defaultLanguage="sql"
          value={activeTab?.query || ''}
          onChange={(value) => {
            // Ignore onChange events triggered by programmatic setQuery calls
            if (!isSettingQueryProgrammatically.current) {
              updateTabQuery(activeTabId, value || '');
            }
          }}
          onMount={handleEditorDidMount}
          theme="vs-dark"
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            lineNumbers: 'on',
            rulers: [],
            wordWrap: 'on',
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            suggestOnTriggerCharacters: true,
            quickSuggestions: true,
            formatOnPaste: true,
            formatOnType: true
          }}
        />
      </div>

      {/* Execution Status */}
      {executionResult && (
        <div className={`execution-status ${executionResult.success ? 'success' : 'error'}`}>
          {getExecutionStatusMessage()}
        </div>
      )}
    </div>
  );
});

QueryEditor.displayName = 'QueryEditor';

export default QueryEditor;
