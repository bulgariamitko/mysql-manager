import React, { useState, useEffect, useRef } from 'react';
import './App.css';
import DatabaseSelector from './components/DatabaseSelector';
import QueryEditor from './components/QueryEditor';
import ResultsGrid from './components/ResultsGrid';
import SchemaExplorer from './components/SchemaExplorer';

function App() {
  const [selectedDatabase, setSelectedDatabase] = useState(null);
  const [queryResults, setQueryResults] = useState(null);
  const [selectedTable, setSelectedTable] = useState(null);
  const [currentQuery, setCurrentQuery] = useState('');
  const queryEditorRef = useRef(null);
  const [databases, setDatabases] = useState([]);

  const handleQueryInsert = (text) => {
    if (queryEditorRef.current) {
      queryEditorRef.current.insertText(text);
    }
  };

  const handleTableSelect = async (tableName) => {
    setSelectedTable(tableName);
    if (queryEditorRef.current) {
      // Try to load the last query for this table from localStorage
      const storageKey = `lastQuery_${selectedDatabase}_${tableName}`;
      const savedQuery = localStorage.getItem(storageKey);

      // Use saved query if exists, otherwise use default SELECT * query
      const query = savedQuery || `SELECT * FROM \`${tableName}\` LIMIT 100;`;

      setCurrentQuery(query);
      queryEditorRef.current.setQuery(query);
      // Wait a bit for the query to be set, then execute it
      setTimeout(() => {
        if (queryEditorRef.current) {
          queryEditorRef.current.executeQuery();
        }
      }, 150);
    }
  };

  const handleResultsUpdate = (results) => {
    // Get current query from editor when results are updated
    if (queryEditorRef.current) {
      const query = queryEditorRef.current.getQuery();
      setCurrentQuery(query);

      // Save the query to localStorage if it's a SELECT query for the current table
      if (selectedTable && selectedDatabase && query.trim().toUpperCase().startsWith('SELECT')) {
        const storageKey = `lastQuery_${selectedDatabase}_${selectedTable}`;
        localStorage.setItem(storageKey, query);
      }
    }
    setQueryResults(results);
  };

  useEffect(() => {
    // Load database list and test connection status
    const loadDatabases = async () => {
      if (window.electronAPI) {
        try {
          const status = await window.electronAPI.getConnectionStatus();

          // Convert status object to database array
          const dbList = Object.entries(status).map(([key, info]) => ({
            key,
            name: info.name || key.toUpperCase(),
            port: info.port || 3306,
            status: info.success ? 'connected' : 'disconnected'
          }));

          setDatabases(dbList);
        } catch (error) {
          console.error('Failed to load databases:', error);
        }
      }
    };

    loadDatabases();
    // Check every 30 seconds
    const interval = setInterval(loadDatabases, 30000);

    return () => clearInterval(interval);
  }, []);

  const handleDatabaseSelect = (dbKey) => {
    setSelectedDatabase(dbKey);
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-title">
          <h1>🔗 Database Manager</h1>
          <span className="app-subtitle">Manage your MySQL databases</span>
        </div>
        <DatabaseSelector
          databases={databases}
          selected={selectedDatabase}
          onSelect={handleDatabaseSelect}
        />
      </header>

      <main className="app-content">
        {!selectedDatabase ? (
          <div className="welcome-screen">
            <div className="welcome-content">
              <div className="welcome-icon">🚀</div>
              <h2>Welcome to Database Manager</h2>
              <p>Select a database from the dropdown above to get started</p>
              <div className="features-grid">
                <div className="feature-card">
                  <div className="feature-icon">📊</div>
                  <h3>Query Editor</h3>
                  <p>Execute SQL queries with syntax highlighting</p>
                </div>
                <div className="feature-card">
                  <div className="feature-icon">📋</div>
                  <h3>Data Browser</h3>
                  <p>View and edit table data inline</p>
                </div>
                <div className="feature-card">
                  <div className="feature-icon">🔄</div>
                  <h3>Export & Backup</h3>
                  <p>Export data and backup databases</p>
                </div>
                <div className="feature-card">
                  <div className="feature-icon">🗺️</div>
                  <h3>ER Diagrams</h3>
                  <p>Visualize database relationships</p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="database-workspace">
            <div className="workspace-container">
              <div className="sidebar">
                <SchemaExplorer
                  selectedDatabase={selectedDatabase}
                  selectedTable={selectedTable}
                  onTableSelect={handleTableSelect}
                  onQueryInsert={handleQueryInsert}
                />
              </div>
              <div className="workspace-split">
                <div className="query-section">
                  <QueryEditor
                    ref={queryEditorRef}
                    selectedDatabase={selectedDatabase}
                    selectedTable={selectedTable}
                    onResultsUpdate={handleResultsUpdate}
                  />
                </div>
                <div className="results-section">
                  <ResultsGrid
                    results={queryResults}
                    selectedDatabase={selectedDatabase}
                    tableName={selectedTable}
                    onDataUpdate={setQueryResults}
                    queryEditorRef={queryEditorRef}
                    currentQuery={currentQuery}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="app-footer">
        <div className="footer-left">
          <span className="status-indicator status-connected"></span>
          <span>Ready</span>
        </div>
        <div className="footer-right">
          <span>Database Manager v1.0.0</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
