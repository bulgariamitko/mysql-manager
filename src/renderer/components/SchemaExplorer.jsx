import React, { useState, useEffect, useRef } from 'react';
import './SchemaExplorer.css';

function SchemaExplorer({ selectedDatabase, selectedTable, onTableSelect, onQueryInsert }) {
  const [tables, setTables] = useState([]);
  const [views, setViews] = useState([]);
  const [procedures, setProcedures] = useState([]);
  const [functions, setFunctions] = useState([]);
  const [triggers, setTriggers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expandedTable, setExpandedTable] = useState(null);
  const [tableStructure, setTableStructure] = useState({});
  const [contextMenu, setContextMenu] = useState(null);
  const [showCreateDialog, setShowCreateDialog] = useState(null);
  const [showExportDialog, setShowExportDialog] = useState(null);
  const [expandedSections, setExpandedSections] = useState({
    tables: true,
    views: false,
    procedures: false,
    functions: false,
    triggers: false
  });
  const contextMenuRef = useRef(null);

  useEffect(() => {
    if (selectedDatabase) {
      loadAllSchemaObjects();
    } else {
      setTables([]);
      setViews([]);
      setProcedures([]);
      setFunctions([]);
      setTriggers([]);
    }
  }, [selectedDatabase]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(event.target)) {
        setContextMenu(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadAllSchemaObjects = async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadTables(),
        loadViews(),
        loadProcedures(),
        loadFunctions(),
        loadTriggers()
      ]);
    } catch (error) {
      console.error('Failed to load schema objects:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTables = async () => {
    try {
      console.log('[SchemaExplorer] Loading tables for:', selectedDatabase);
      const result = await window.electronAPI.getTables(selectedDatabase);
      console.log('[SchemaExplorer] getTables result:', result);
      if (result && result.success) {
        console.log('[SchemaExplorer] Setting tables:', result.tables?.length || 0);
        setTables(result.tables || []);
      } else {
        console.error('[SchemaExplorer] Failed to load tables:', result?.error || 'Unknown error');
        setTables([]);
      }
    } catch (error) {
      console.error('[SchemaExplorer] Exception loading tables:', error, 'Type:', typeof error, 'Keys:', Object.keys(error));
      setTables([]);
    }
  };

  const loadViews = async () => {
    try {
      const result = await window.electronAPI.getViews(selectedDatabase);
      if (result && result.success) {
        setViews(result.views || []);
      } else {
        setViews([]);
      }
    } catch (error) {
      console.error('Failed to load views:', error);
      setViews([]);
    }
  };

  const loadProcedures = async () => {
    try {
      const result = await window.electronAPI.getProcedures(selectedDatabase);
      if (result && result.success) {
        setProcedures(result.procedures || []);
      } else {
        setProcedures([]);
      }
    } catch (error) {
      console.error('Failed to load procedures:', error);
      setProcedures([]);
    }
  };

  const loadFunctions = async () => {
    try {
      const result = await window.electronAPI.getFunctions(selectedDatabase);
      if (result && result.success) {
        setFunctions(result.functions || []);
      } else {
        setFunctions([]);
      }
    } catch (error) {
      console.error('Failed to load functions:', error);
      setFunctions([]);
    }
  };

  const loadTriggers = async () => {
    try {
      const result = await window.electronAPI.getTriggers(selectedDatabase);
      if (result && result.success) {
        setTriggers(result.triggers || []);
      } else {
        setTriggers([]);
      }
    } catch (error) {
      console.error('Failed to load triggers:', error);
      setTriggers([]);
    }
  };

  const loadTableStructure = async (tableName) => {
    try {
      const result = await window.electronAPI.getTableStructure(selectedDatabase, tableName);
      if (result.success) {
        setTableStructure(prev => ({
          ...prev,
          [tableName]: result
        }));
      }
    } catch (error) {
      console.error('Failed to load table structure:', error);
    }
  };

  const handleTableClick = (tableName) => {
    if (expandedTable === tableName) {
      setExpandedTable(null);
    } else {
      setExpandedTable(tableName);
      if (!tableStructure[tableName]) {
        loadTableStructure(tableName);
      }
      // Also execute the saved query for this table
      if (onTableSelect) {
        onTableSelect(tableName);
      }
    }
  };

  const handleViewData = (tableName) => {
    // Same behavior as handleSelectAll - clear, set, and execute
    if (onTableSelect) {
      onTableSelect(tableName);
    }
  };

  const handleInsertTableName = (tableName) => {
    if (onQueryInsert) {
      onQueryInsert(`\`${tableName}\``);
    }
  };

  const handleInsertColumnName = (tableName, columnName) => {
    if (onQueryInsert) {
      onQueryInsert(`\`${tableName}\`.\`${columnName}\``);
    }
  };

  const handleContextMenu = (event, tableName) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({
      x: event.clientX,
      y: event.clientY,
      tableName
    });
  };

  const handleShowCreateStatement = async (tableName) => {
    try {
      const result = await window.electronAPI.getShowCreateTable(selectedDatabase, tableName);
      if (result.success) {
        setShowCreateDialog({
          tableName,
          statement: result.createStatement
        });
      }
    } catch (error) {
      console.error('Failed to get CREATE statement:', error);
      alert('Failed to get CREATE statement: ' + error.message);
    }
    setContextMenu(null);
  };

  const handleExportTable = (tableName) => {
    setShowExportDialog(tableName);
    setContextMenu(null);
  };

  const handleExportOption = async (exportType) => {
    const tableName = showExportDialog;
    if (!tableName) return;

    try {
      let sqlContent = `-- Export of table '${tableName}' from database '${selectedDatabase}'\n`;
      sqlContent += `-- Generated on ${new Date().toLocaleString()}\n\n`;

      // Get schema if requested
      if (exportType === 'schema' || exportType === 'both') {
        const schemaResult = await window.electronAPI.getShowCreateTable(selectedDatabase, tableName);
        if (schemaResult.success) {
          sqlContent += `-- Table structure for ${tableName}\n`;
          sqlContent += `DROP TABLE IF EXISTS \`${tableName}\`;\n`;
          sqlContent += schemaResult.createStatement + ';\n\n';
        }
      }

      // Get data if requested
      if (exportType === 'data' || exportType === 'both') {
        const dataResult = await window.electronAPI.executeQuery(selectedDatabase, `SELECT * FROM \`${tableName}\``);
        if (dataResult.success && dataResult.results.length > 0) {
          sqlContent += `-- Dumping data for table ${tableName}\n\n`;

          for (const row of dataResult.results) {
            const columns = Object.keys(row).filter(k => row[k] !== undefined);
            const values = columns.map(col => {
              const val = row[col];
              if (val === null) return 'NULL';
              if (typeof val === 'number') return val;
              if (typeof val === 'string') return `'${val.replace(/'/g, "''")}'`;
              return `'${String(val).replace(/'/g, "''")}'`;
            });

            sqlContent += `INSERT INTO \`${tableName}\` (${columns.map(c => `\`${c}\``).join(', ')}) VALUES (${values.join(', ')});\n`;
          }
          sqlContent += '\n';
        }
      }

      // Create and download the file
      const blob = new Blob([sqlContent], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${tableName}_${exportType}_${Date.now()}.sql`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setShowExportDialog(null);
    } catch (error) {
      console.error('Failed to export table:', error);
      alert('Failed to export table: ' + error.message);
    }
  };

  const handleDropTable = async (tableName) => {
    if (confirm(`Are you sure you want to DROP table "${tableName}"? This action cannot be undone!`)) {
      try {
        const result = await window.electronAPI.dropTable(selectedDatabase, tableName);
        if (result.success) {
          alert(result.message);
          loadTables();
        } else {
          alert('Failed to drop table: ' + result.error);
        }
      } catch (error) {
        console.error('Failed to drop table:', error);
        alert('Failed to drop table: ' + error.message);
      }
    }
    setContextMenu(null);
  };

  const handleTruncateTable = async (tableName) => {
    if (confirm(`Are you sure you want to TRUNCATE table "${tableName}"? All data will be deleted!`)) {
      try {
        const result = await window.electronAPI.truncateTable(selectedDatabase, tableName);
        if (result.success) {
          alert(result.message);
          loadTables();
        } else {
          alert('Failed to truncate table: ' + result.error);
        }
      } catch (error) {
        console.error('Failed to truncate table:', error);
        alert('Failed to truncate table: ' + error.message);
      }
    }
    setContextMenu(null);
  };

  const handleCopyTableName = (tableName) => {
    navigator.clipboard.writeText(tableName);
    setContextMenu(null);
  };

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const getColumnIcon = (column) => {
    if (column.Key === 'PRI') return '🔑';
    if (column.Key === 'MUL') return '🔗';
    if (column.Key === 'UNI') return '⭐';
    return '📄';
  };

  const getTypeColor = (type) => {
    if (type.includes('int')) return 'type-number';
    if (type.includes('varchar') || type.includes('text')) return 'type-string';
    if (type.includes('date') || type.includes('time')) return 'type-date';
    if (type.includes('decimal') || type.includes('float')) return 'type-decimal';
    return 'type-other';
  };

  if (!selectedDatabase) {
    return (
      <div className="schema-explorer">
        <div className="explorer-header">
          <h3>📁 Schema Explorer</h3>
        </div>
        <div className="empty-state">
          <p>Select a database to view tables</p>
        </div>
      </div>
    );
  }

  return (
    <div className="schema-explorer">
      <div className="explorer-header">
        <h3>📁 Schema Explorer</h3>
        <button
          className="btn-icon"
          onClick={loadAllSchemaObjects}
          disabled={loading}
          title="Refresh"
        >
          {loading ? '⏳' : '🔄'}
        </button>
      </div>

      {loading && tables.length === 0 ? (
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Loading schema...</p>
        </div>
      ) : (
        <div className="schema-sections">
          {/* TABLES SECTION */}
          <div className="schema-section">
            <div
              className="section-header clickable"
              onClick={() => toggleSection('tables')}
            >
              <span className="expand-icon">
                {expandedSections.tables ? '▼' : '▶'}
              </span>
              <span className="section-title">📊 Tables</span>
              <span className="section-count">{tables.length}</span>
            </div>

            {expandedSections.tables && (
              <div className="section-content">
                {tables.map((table) => (
                  <div key={table.name} className={`table-item ${table.error ? 'table-error' : ''} ${selectedTable === table.name ? 'table-selected' : ''}`}>
                    <div
                      className={`table-header ${selectedTable === table.name ? 'selected' : ''}`}
                      onClick={() => {
                        if (table.error) {
                          alert(`❌ Cannot access table/view: ${table.name}\n\nError:\n${table.error}\n\nThis usually means:\n• The view references deleted tables/columns\n• You lack permissions to access the underlying tables\n• The view definition is invalid`);
                        } else {
                          handleTableClick(table.name);
                        }
                      }}
                      onContextMenu={(e) => !table.error && handleContextMenu(e, table.name)}
                      style={{ cursor: table.error ? 'help' : 'pointer', opacity: table.error ? 0.5 : 1 }}
                      title={table.error ? 'Click to see error details' : ''}
                    >
                      <div className="table-info">
                        <span className="expand-icon">
                          {table.error ? '⚠️' : (expandedTable === table.name ? '▼' : '▶')}
                        </span>
                        <span className="table-icon">{table.error ? '🚫' : '📋'}</span>
                        <span className="table-name">{table.name}</span>
                        {table.error && <span className="error-badge" title={table.error}>BROKEN</span>}
                      </div>
                      <span className="table-rows" title={table.error ? 'Cannot count rows' : 'Row count'}>
                        {table.error ? '❌' : table.rowCount.toLocaleString()}
                      </span>
                    </div>

                    {expandedTable === table.name && (
                      <div className="table-details">
                        <div className="table-actions">
                          <button
                            className="btn-action"
                            onClick={() => handleInsertTableName(table.name)}
                            title="Insert table name"
                          >
                            ➕ Insert
                          </button>
                          <button
                            className="btn-action"
                            onClick={() => handleShowCreateStatement(table.name)}
                            title="Show CREATE statement"
                          >
                            📜 CREATE
                          </button>
                          <button
                            className="btn-action"
                            onClick={() => handleExportTable(table.name)}
                            title="Export table to SQL file"
                          >
                            💾 Export
                          </button>
                        </div>

                        {tableStructure[table.name] ? (
                          <div className="columns-list">
                            <div className="columns-header">Columns</div>
                            {tableStructure[table.name].columns.map((column) => (
                              <div
                                key={column.Field}
                                className="column-item"
                                onClick={() => handleInsertColumnName(table.name, column.Field)}
                                title={`Click to insert ${table.name}.${column.Field}`}
                              >
                                <span className="column-icon">
                                  {getColumnIcon(column)}
                                </span>
                                <span className="column-name">{column.Field}</span>
                                <span className={`column-type ${getTypeColor(column.Type)}`}>
                                  {column.Type}
                                </span>
                                {column.Null === 'NO' && (
                                  <span className="column-badge">NOT NULL</span>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="loading-columns">
                            <div className="spinner-small"></div>
                            Loading columns...
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* VIEWS SECTION */}
          {views.length > 0 && (
            <div className="schema-section">
              <div
                className="section-header clickable"
                onClick={() => toggleSection('views')}
              >
                <span className="expand-icon">
                  {expandedSections.views ? '▼' : '▶'}
                </span>
                <span className="section-title">👁️ Views</span>
                <span className="section-count">{views.length}</span>
              </div>

              {expandedSections.views && (
                <div className="section-content">
                  {views.map((view) => (
                    <div key={view.name} className="object-item">
                      <span className="object-icon">👁️</span>
                      <span className="object-name">{view.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PROCEDURES SECTION */}
          {procedures.length > 0 && (
            <div className="schema-section">
              <div
                className="section-header clickable"
                onClick={() => toggleSection('procedures')}
              >
                <span className="expand-icon">
                  {expandedSections.procedures ? '▼' : '▶'}
                </span>
                <span className="section-title">⚙️ Procedures</span>
                <span className="section-count">{procedures.length}</span>
              </div>

              {expandedSections.procedures && (
                <div className="section-content">
                  {procedures.map((proc) => (
                    <div key={proc.name} className="object-item">
                      <span className="object-icon">⚙️</span>
                      <span className="object-name">{proc.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* FUNCTIONS SECTION */}
          {functions.length > 0 && (
            <div className="schema-section">
              <div
                className="section-header clickable"
                onClick={() => toggleSection('functions')}
              >
                <span className="expand-icon">
                  {expandedSections.functions ? '▼' : '▶'}
                </span>
                <span className="section-title">🔧 Functions</span>
                <span className="section-count">{functions.length}</span>
              </div>

              {expandedSections.functions && (
                <div className="section-content">
                  {functions.map((func) => (
                    <div key={func.name} className="object-item">
                      <span className="object-icon">🔧</span>
                      <span className="object-name">{func.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TRIGGERS SECTION */}
          {triggers.length > 0 && (
            <div className="schema-section">
              <div
                className="section-header clickable"
                onClick={() => toggleSection('triggers')}
              >
                <span className="expand-icon">
                  {expandedSections.triggers ? '▼' : '▶'}
                </span>
                <span className="section-title">⚡ Triggers</span>
                <span className="section-count">{triggers.length}</span>
              </div>

              {expandedSections.triggers && (
                <div className="section-content">
                  {triggers.map((trigger) => (
                    <div key={trigger.name} className="object-item">
                      <span className="object-icon">⚡</span>
                      <span className="object-name">{trigger.name}</span>
                      <span className="trigger-event">{trigger.event} on {trigger.table_name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* CONTEXT MENU */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="context-menu"
          style={{
            position: 'fixed',
            left: contextMenu.x,
            top: contextMenu.y
          }}
        >
          <button
            className="context-menu-item"
            onClick={() => {
              handleSelectAll(contextMenu.tableName);
              setContextMenu(null);
            }}
          >
            📝 SELECT *
          </button>
          <button
            className="context-menu-item"
            onClick={() => {
              handleViewData(contextMenu.tableName);
              setContextMenu(null);
            }}
          >
            👁️ View Data
          </button>
          <button
            className="context-menu-item"
            onClick={() => handleShowCreateStatement(contextMenu.tableName)}
          >
            📜 Show CREATE
          </button>
          <button
            className="context-menu-item"
            onClick={() => {
              handleCopyTableName(contextMenu.tableName);
            }}
          >
            📋 Copy Name
          </button>
          <div className="context-menu-separator"></div>
          <button
            className="context-menu-item"
            onClick={() => handleTruncateTable(contextMenu.tableName)}
          >
            🗑️ Truncate Table
          </button>
          <button
            className="context-menu-item danger"
            onClick={() => handleDropTable(contextMenu.tableName)}
          >
            ❌ Drop Table
          </button>
        </div>
      )}

      {/* CREATE STATEMENT DIALOG */}
      {showCreateDialog && (
        <div className="modal-overlay" onClick={() => setShowCreateDialog(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>CREATE TABLE Statement</h3>
              <button
                className="modal-close"
                onClick={() => setShowCreateDialog(null)}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <h4>{showCreateDialog.tableName}</h4>
              <pre className="create-statement">
                {showCreateDialog.statement}
              </pre>
            </div>
            <div className="modal-footer">
              <button
                className="btn-secondary"
                onClick={() => {
                  navigator.clipboard.writeText(showCreateDialog.statement);
                  alert('CREATE statement copied to clipboard');
                }}
              >
                📋 Copy
              </button>
              <button
                className="btn-primary"
                onClick={() => setShowCreateDialog(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showExportDialog && (
        <div className="modal-overlay" onClick={() => setShowExportDialog(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Export Table: {showExportDialog}</h3>
              <button
                className="modal-close"
                onClick={() => setShowExportDialog(null)}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <p>Choose what to export:</p>
              <div className="export-options">
                <button className="export-option" onClick={() => handleExportOption('schema')}>
                  <div className="export-icon">📋</div>
                  <div className="export-label">Schema Only</div>
                  <div className="export-desc">Export CREATE TABLE statement</div>
                </button>
                <button className="export-option" onClick={() => handleExportOption('data')}>
                  <div className="export-icon">📊</div>
                  <div className="export-label">Data Only</div>
                  <div className="export-desc">Export INSERT statements</div>
                </button>
                <button className="export-option" onClick={() => handleExportOption('both')}>
                  <div className="export-icon">💾</div>
                  <div className="export-label">Schema + Data</div>
                  <div className="export-desc">Export complete table</div>
                </button>
              </div>
            </div>
            <div className="modal-footer">
              <button
                className="btn-secondary"
                onClick={() => setShowExportDialog(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SchemaExplorer;
