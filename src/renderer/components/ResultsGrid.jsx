import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { ModuleRegistry, AllCommunityModule, themeQuartz } from 'ag-grid-community';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import './ResultsGrid.css';

// Register AG Grid modules
ModuleRegistry.registerModules([AllCommunityModule]);

function ResultsGrid({ results, selectedDatabase, tableName, onDataUpdate, queryEditorRef, currentQuery}) {
  // Detect system theme preference
  const [isDarkMode, setIsDarkMode] = useState(
    window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
  );

  // Listen for theme changes
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleThemeChange = (e) => setIsDarkMode(e.matches);

    mediaQuery.addEventListener('change', handleThemeChange);
    return () => mediaQuery.removeEventListener('change', handleThemeChange);
  }, []);

  // Create theme based on system preference
  const gridTheme = useMemo(() => {
    if (isDarkMode) {
      return themeQuartz.withParams({
        backgroundColor: '#1e1e1e',
        foregroundColor: '#ffffff',
        browserColorScheme: 'dark',
        headerBackgroundColor: '#252526',
        oddRowBackgroundColor: '#1e1e1e',
        rowHoverColor: '#2d2d2d',
        selectedRowBackgroundColor: '#37373d',
        borderColor: '#4a4a4a',
        cellHorizontalBorder: true,
      });
    } else {
      return themeQuartz.withParams({
        backgroundColor: '#ffffff',
        foregroundColor: '#000000',
        browserColorScheme: 'light',
        headerBackgroundColor: '#f5f5f5',
        oddRowBackgroundColor: '#ffffff',
        rowHoverColor: '#e5e5e5',
        selectedRowBackgroundColor: '#d1d1d6',
        borderColor: '#d1d1d6',
        cellHorizontalBorder: true,
      });
    }
  }, [isDarkMode]);
  const gridRef = useRef();
  const isRefreshing = useRef(false);
  const originalRowData = useRef({});
  const baseQuery = useRef('');
  const [rowData, setRowData] = useState([]);
  const [columnDefs, setColumnDefs] = useState([]);
  const [editedRows, setEditedRows] = useState(new Set());
  const [newRows, setNewRows] = useState(new Set());
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [currentSort, setCurrentSort] = useState([]);
  const [cellViewerModal, setCellViewerModal] = useState(null); // { value, rowIndex, colId, rowData }
  const [hiddenColumns, setHiddenColumns] = useState(new Set());
  const [columnContextMenu, setColumnContextMenu] = useState(null); // { x, y, colId }
  const [autoRefresh, setAutoRefresh] = useState(false); // OFF by default
  const [refreshInterval, setRefreshInterval] = useState(5); // seconds
  const [lastRefreshTime, setLastRefreshTime] = useState(null);

  // Load hidden columns from localStorage when table changes
  useEffect(() => {
    if (tableName && selectedDatabase) {
      const storageKey = `hiddenColumns_${selectedDatabase}_${tableName}`;
      const savedHiddenColumns = localStorage.getItem(storageKey);
      if (savedHiddenColumns) {
        try {
          const parsed = JSON.parse(savedHiddenColumns);
          setHiddenColumns(new Set(parsed));
        } catch (error) {
          console.error('Failed to parse hidden columns from localStorage:', error);
        }
      } else {
        setHiddenColumns(new Set());
      }
    }
  }, [tableName, selectedDatabase]);

  // Save hidden columns to localStorage whenever they change
  useEffect(() => {
    if (tableName && selectedDatabase) {
      const storageKey = `hiddenColumns_${selectedDatabase}_${tableName}`;
      localStorage.setItem(storageKey, JSON.stringify(Array.from(hiddenColumns)));
    }
  }, [hiddenColumns, tableName, selectedDatabase]);

  // Auto-refresh functionality
  useEffect(() => {
    if (!autoRefresh || !currentQuery || !queryEditorRef?.current) {
      return;
    }

    const interval = setInterval(() => {
      // Don't refresh if there are unsaved changes
      if (editedRows.size > 0 || newRows.size > 0) {
        console.log('[Auto-refresh] Skipping - unsaved changes detected');
        return;
      }

      console.log('[Auto-refresh] Refreshing data...');
      queryEditorRef.current.executeQuery();
      setLastRefreshTime(new Date());
    }, refreshInterval * 1000);

    return () => clearInterval(interval);
  }, [autoRefresh, refreshInterval, currentQuery, editedRows.size, newRows.size]);


  useEffect(() => {
    console.log('[ResultsGrid] Received results:', results);

    // Check if there are unsaved changes (skip if we're refreshing after save)
    if (!isRefreshing.current && (newRows.size > 0 || editedRows.size > 0)) {
      const unsavedCount = newRows.size + editedRows.size;
      const confirm = window.confirm(
        `You have ${unsavedCount} unsaved change(s). Do you want to discard them and load new data?`
      );

      if (!confirm) {
        // User wants to keep changes, don't update
        return;
      }
    }

    // Reset the refreshing flag
    isRefreshing.current = false;

    if (results && results.success && results.results !== undefined) {
      // Prepare column definitions
      const data = results.results;
      console.log('[ResultsGrid] Data:', data);

      // Get columns from fields or from first row if data exists
      let columns = null;
      if (results.fields && results.fields.length > 0) {
        // Use field definitions if available (works for empty results too)
        columns = results.fields.map(field => ({
          field: field.name,
          headerName: field.name,
          sortable: true,
          filter: 'agTextColumnFilter',
          filterParams: {
            filterOptions: ['equals', 'contains', 'notEqual', 'startsWith', 'endsWith'],
            defaultOption: 'equals',
            buttons: ['reset', 'apply'],
            closeOnApply: true,
            suppressAndOrCondition: false,
            maxNumConditions: 2
          },
          resizable: true,
          editable: true,
          hide: hiddenColumns.has(field.name),
          cellClassRules: {
            'cell-edited': (params) => editedRows.has(params.node.id)
          },
          valueFormatter: (params) => formatCellValue(params.value, false),
          cellRenderer: (params) => formatCellValue(params.value, true)
        }));
      } else if (data.length > 0) {
        // Fallback to first row keys if no field definitions
        columns = Object.keys(data[0]).map(key => ({
          field: key,
          headerName: key,
          sortable: true,
          filter: 'agTextColumnFilter',
          filterParams: {
            filterOptions: ['equals', 'contains', 'notEqual', 'startsWith', 'endsWith'],
            defaultOption: 'equals',
            buttons: ['reset', 'apply'],
            closeOnApply: true,
            suppressAndOrCondition: false,
            maxNumConditions: 2
          },
          resizable: true,
          editable: true,
          hide: hiddenColumns.has(key),
          cellClassRules: {
            'cell-edited': (params) => editedRows.has(params.node.id)
          },
          valueFormatter: (params) => formatCellValue(params.value, false),
          cellRenderer: (params) => formatCellValue(params.value, true)
        }));
      }

      if (columns) {
        // Add row number column at the beginning (checkbox is handled by gridOptions.rowSelection)
        const columnsWithRowNum = [
          {
            field: '__rowNum',
            headerName: '#',
            width: 60,
            maxWidth: 60,
            minWidth: 60,
            flex: 0,
            pinned: 'left',
            editable: false,
            sortable: false,
            filter: false,
            resizable: false,
            suppressMovable: true,
            valueGetter: (params) => params.node.rowIndex + 1,
            cellClass: 'row-number-cell'
          },
          ...columns
        ];

        setColumnDefs(columnsWithRowNum);
        setRowData(data);

        // Store original row data for UPDATE queries
        originalRowData.current = {};
        data.forEach((row, index) => {
          originalRowData.current[index] = { ...row };
        });
      }
    } else {
      setColumnDefs([]);
      setRowData([]);
      originalRowData.current = {};
    }

    // Clear tracking after loading new data
    setEditedRows(new Set());
    setNewRows(new Set());
  }, [results, Array.from(hiddenColumns).join(',')]);

  const formatCellValue = (value, isHTML) => {
    if (value === null) {
      return isHTML ? <span className="null-value">NULL</span> : 'NULL';
    }
    if (value === undefined) {
      return isHTML ? <span className="null-value">undefined</span> : 'undefined';
    }
    if (typeof value === 'boolean') {
      return value.toString();
    }
    if (typeof value === 'object') {
      try {
        const json = JSON.stringify(value, null, 2);
        return isHTML ? <span className="json-value" title={json}>{json}</span> : json;
      } catch {
        return String(value);
      }
    }
    if (value instanceof Date) {
      return value.toLocaleString();
    }
    // Check if it's a date string
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      try {
        const date = new Date(value);
        if (!isNaN(date.getTime())) {
          return date.toLocaleString();
        }
      } catch {
        // Not a valid date, return as-is
      }
    }
    return value;
  };

  const handleCellClicked = (params) => {
    // Don't open modal for special columns or if editing
    if (params.column.colId.startsWith('__')) return;

    // Open cell viewer modal
    setCellViewerModal({
      value: params.value,
      rowIndex: params.node.rowIndex,
      colId: params.column.colId,
      rowData: params.data
    });
  };

  const handleCellViewerSave = () => {
    if (!cellViewerModal) return;

    const { rowIndex, colId, value } = cellViewerModal;

    // Update the cell value
    const updatedData = [...rowData];
    updatedData[rowIndex][colId] = value;
    setRowData(updatedData);

    // Mark row as edited
    if (!newRows.has(rowIndex)) {
      const node = gridRef.current.api.getRowNode(rowIndex);
      if (node) {
        const newEditedRows = new Set(editedRows);
        newEditedRows.add(node.id);
        setEditedRows(newEditedRows);
      }
    }

    // Close modal
    setCellViewerModal(null);
  };

  const handleColumnHeaderContextMenu = (e, colId) => {
    e.preventDefault();
    e.stopPropagation();

    // Don't show context menu for special columns
    if (colId.startsWith('__')) return;

    setColumnContextMenu({
      x: e.clientX,
      y: e.clientY,
      colId: colId
    });
  };

  const handleHideColumn = (colId) => {
    const newHidden = new Set(hiddenColumns);
    newHidden.add(colId);
    setHiddenColumns(newHidden);
    setColumnContextMenu(null);
  };

  const handleShowColumn = (colId) => {
    const newHidden = new Set(hiddenColumns);
    newHidden.delete(colId);
    setHiddenColumns(newHidden);
  };

  const handleToggleColumn = (colId) => {
    if (hiddenColumns.has(colId)) {
      handleShowColumn(colId);
    } else {
      handleHideColumn(colId);
    }
  };

  const handleShowAllColumns = () => {
    setHiddenColumns(new Set());
  };

  const handleHideAllColumns = () => {
    // Get all non-special columns
    const allCols = columnDefs
      .filter(col => !col.field.startsWith('__'))
      .map(col => col.field);
    setHiddenColumns(new Set(allCols));
  };

  // Close context menu when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      setColumnContextMenu(null);
    };

    if (columnContextMenu) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [columnContextMenu]);

  // Add right-click listener for column headers
  useEffect(() => {
    const handleHeaderContextMenu = (e) => {
      // Check if the target is a column header cell
      const headerCell = e.target.closest('.ag-header-cell');
      if (headerCell) {
        const colId = headerCell.getAttribute('col-id');
        if (colId && !colId.startsWith('__')) {
          e.preventDefault();
          e.stopPropagation();
          handleColumnHeaderContextMenu(e, colId);
        }
      }
    };

    // Wait a bit for AG Grid to initialize
    const timer = setTimeout(() => {
      const gridContainer = document.querySelector('.ag-grid-container');
      if (gridContainer) {
        gridContainer.addEventListener('contextmenu', handleHeaderContextMenu);
      }
    }, 500);

    return () => {
      clearTimeout(timer);
      const gridContainer = document.querySelector('.ag-grid-container');
      if (gridContainer) {
        gridContainer.removeEventListener('contextmenu', handleHeaderContextMenu);
      }
    };
  }, [columnDefs]);

  const onCellValueChanged = (params) => {
    const rowIndex = params.node.rowIndex;

    // Store original row data if this is the first edit
    if (!originalRowData.current[rowIndex]) {
      originalRowData.current[rowIndex] = { ...params.data };
    }

    // Update the local rowData with the new value
    const updatedData = [...rowData];
    updatedData[rowIndex] = params.data;
    setRowData(updatedData);

    // Mark row as edited (only if not a new row)
    if (!newRows.has(rowIndex) && !params.data.__isNew) {
      const newEditedRows = new Set(editedRows);
      newEditedRows.add(params.node.id);
      setEditedRows(newEditedRows);
    }

    // Don't call onDataUpdate - that's for refreshing from backend
    // Local edits should only update local state
  };

  const onFilterTextChange = (e) => {
    const value = e.target.value;
    setFilterText(value);
    if (gridRef.current?.api) {
      gridRef.current.api.setGridOption('quickFilterText', value);
    }
  };

  const onSortChanged = async () => {
    if (!gridRef.current || !tableName || !queryEditorRef?.current) return;

    const sortModel = gridRef.current.api.getColumnState()
      .filter(col => col.sort != null)
      .map(col => ({
        colId: col.colId,
        sort: col.sort
      }));

    // Only proceed if sort actually changed
    if (JSON.stringify(sortModel) === JSON.stringify(currentSort)) return;
    setCurrentSort(sortModel);

    // Build new query with ORDER BY
    let newQuery = `SELECT * FROM \`${tableName}\``;

    if (sortModel.length > 0) {
      const orderBy = sortModel
        .filter(s => !s.colId.startsWith('__')) // Exclude special columns
        .map(s => `\`${s.colId}\` ${s.sort.toUpperCase()}`)
        .join(', ');

      if (orderBy) {
        newQuery += ` ORDER BY ${orderBy}`;
      }
    }

    // Add LIMIT
    newQuery += ' LIMIT 100';

    console.log('[ResultsGrid] Sort changed, new query:', newQuery);

    // Update query editor and execute
    isRefreshing.current = true;
    queryEditorRef.current.setQuery(newQuery);

    // Execute after a short delay to ensure query is set
    setTimeout(() => {
      queryEditorRef.current.executeQuery();
    }, 100);
  };

  const handleExportCSV = () => {
    // Get selected rows or all rows if none selected
    const selectedRows = gridRef.current.api.getSelectedRows();
    const dataToExport = selectedRows.length > 0 ? selectedRows : rowData;

    // Get visible columns only (not hidden, not system columns)
    const visibleColumns = columnDefs.filter(col =>
      !col.field.startsWith('__') && !hiddenColumns.has(col.field)
    );

    const csvData = dataToExport.map(row => {
      const newRow = {};
      visibleColumns.forEach(col => {
        newRow[col.field] = row[col.field];
      });
      return newRow;
    });

    const csv = convertToCSV(csvData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    saveAs(blob, `export_${new Date().getTime()}.csv`);
    setShowExportDialog(false);
  };

  const handleExportSQL = () => {
    if (!tableName) {
      alert('Cannot export SQL: table name is unknown');
      return;
    }

    // Get selected rows or all rows if none selected
    const selectedRows = gridRef.current.api.getSelectedRows();
    const dataToExport = selectedRows.length > 0 ? selectedRows : rowData;

    // Get visible columns only (not hidden, not system columns)
    const visibleColumns = columnDefs.filter(col =>
      !col.field.startsWith('__') && !hiddenColumns.has(col.field)
    );

    // Generate INSERT statements
    let sql = `-- Export from ${tableName}\n`;
    sql += `-- Date: ${new Date().toLocaleString()}\n`;
    sql += `-- Rows: ${dataToExport.length}\n\n`;

    dataToExport.forEach(row => {
      const columns = visibleColumns.map(col => `\`${col.field}\``).join(', ');
      const values = visibleColumns.map(col => {
        const value = row[col.field];
        if (value === null || value === undefined) return 'NULL';
        if (typeof value === 'number') return value;
        // Escape single quotes and wrap in quotes
        return `'${String(value).replace(/'/g, "''")}'`;
      }).join(', ');

      sql += `INSERT INTO \`${tableName}\` (${columns}) VALUES (${values});\n`;
    });

    const blob = new Blob([sql], { type: 'text/plain;charset=utf-8;' });
    saveAs(blob, `export_${tableName}_${new Date().getTime()}.sql`);
    setShowExportDialog(false);
  };

  const convertToCSV = (data) => {
    if (data.length === 0) return '';

    const headers = Object.keys(data[0]);
    const csvRows = [];

    // Add header row
    csvRows.push(headers.join(','));

    // Add data rows
    for (const row of data) {
      const values = headers.map(header => {
        const value = row[header];
        if (value === null || value === undefined) return '';
        const escaped = String(value).replace(/"/g, '""');
        return `"${escaped}"`;
      });
      csvRows.push(values.join(','));
    }

    return csvRows.join('\n');
  };

  const handleCopy = () => {
    if (!gridRef.current?.api) return;

    const selectedNodes = gridRef.current.api.getSelectedNodes();

    // If rows are selected, copy only selected rows
    if (selectedNodes.length > 0) {
      const selectedData = selectedNodes.map(node => {
        return columnDefs
          .filter(col => col.field !== '__rowNum')
          .map(col => node.data[col.field])
          .join('\t');
      }).join('\n');

      navigator.clipboard.writeText(selectedData);
      alert(`${selectedNodes.length} selected row(s) copied to clipboard`);
    } else {
      // No selection, copy all rows
      const allData = rowData.map(row => {
        return columnDefs
          .filter(col => col.field !== '__rowNum')
          .map(col => row[col.field])
          .join('\t');
      }).join('\n');

      navigator.clipboard.writeText(allData);
      alert(`All ${rowData.length} row(s) copied to clipboard`);
    }
  };

  const handleAddRow = () => {
    const newRow = { __isNew: true };
    columnDefs.forEach(col => {
      if (col.field !== '__rowNum' && col.field !== '__checkbox') {
        newRow[col.field] = null;
      }
    });
    const newRowIndex = rowData.length;
    setRowData([...rowData, newRow]);
    setNewRows(new Set([...newRows, newRowIndex]));
  };

  const handleDeleteSelected = () => {
    const selectedRows = gridRef.current.api.getSelectedRows();
    if (selectedRows.length === 0) {
      alert('Please select rows to delete');
      return;
    }

    if (confirm(`Delete ${selectedRows.length} selected row(s)?`)) {
      const selectedIds = new Set(selectedRows.map(row => JSON.stringify(row)));
      const newData = rowData.filter(row => !selectedIds.has(JSON.stringify(row)));
      setRowData(newData);
    }
  };

  const handleDiscardChanges = () => {
    if (confirm('Are you sure you want to discard all unsaved changes?')) {
      // Remove new rows from the grid
      const filteredData = rowData.filter((row, index) => !newRows.has(index) && !row.__isNew);
      setRowData(filteredData);
      setNewRows(new Set());
      setEditedRows(new Set());
    }
  };

  const handleSaveChanges = async () => {
    if (!selectedDatabase || !tableName) {
      alert('No table selected');
      return;
    }

    if (newRows.size === 0 && editedRows.size === 0) {
      alert('No changes to save');
      return;
    }

    setIsSaving(true);

    try {
      // Get the actual column names (excluding special columns)
      const actualColumns = columnDefs
        .filter(col => !col.field.startsWith('__'))
        .map(col => col.field);

      let insertCount = 0;
      let updateCount = 0;

      // Handle INSERT operations for new rows
      const rowsToInsert = [];
      rowData.forEach((row, index) => {
        if (newRows.has(index) || row.__isNew) {
          const rowValues = {};
          actualColumns.forEach(col => {
            rowValues[col] = row[col];
          });
          rowsToInsert.push(rowValues);
        }
      });

      for (const row of rowsToInsert) {
        const columns = Object.keys(row).filter(key => row[key] !== null);
        const values = columns.map(key => {
          const val = row[key];
          if (val === null) return 'NULL';
          if (typeof val === 'number') return val;
          return `'${String(val).replace(/'/g, "''")}'`;
        });

        const insertQuery = `INSERT INTO \`${tableName}\` (${columns.map(c => `\`${c}\``).join(', ')}) VALUES (${values.join(', ')})`;

        console.log('[ResultsGrid] Executing INSERT:', insertQuery);
        const result = await window.electronAPI.executeQuery(selectedDatabase, insertQuery);

        if (!result.success) {
          throw new Error(result.error);
        }
        insertCount++;
      }

      // Handle UPDATE operations for edited rows
      for (const nodeId of editedRows) {
        const node = gridRef.current.api.getRowNode(nodeId);
        if (!node) continue;

        const rowIndex = node.rowIndex;
        const currentRow = rowData[rowIndex];
        const originalRow = originalRowData.current[rowIndex];

        if (!originalRow) continue;

        // Build UPDATE query comparing original vs current values
        const updates = [];
        actualColumns.forEach(col => {
          if (currentRow[col] !== originalRow[col]) {
            const val = currentRow[col];
            let valueStr;
            if (val === null || val === undefined) {
              valueStr = 'NULL';
            } else if (typeof val === 'number') {
              valueStr = val;
            } else {
              valueStr = `'${String(val).replace(/'/g, "''")}'`;
            }
            updates.push(`\`${col}\` = ${valueStr}`);
          }
        });

        if (updates.length === 0) continue;

        // Build WHERE clause - prefer 'id' column if it exists, otherwise use all columns
        let whereClause;
        if (originalRow.id !== undefined) {
          // Use ID for simple, reliable WHERE clause
          whereClause = `\`id\` = ${originalRow.id}`;
        } else {
          // Fallback: use all columns (less reliable but works for tables without ID)
          const whereConditions = actualColumns.map(col => {
            const val = originalRow[col];
            if (val === null || val === undefined) {
              return `\`${col}\` IS NULL`;
            } else if (typeof val === 'number') {
              return `\`${col}\` = ${val}`;
            } else if (val instanceof Date) {
              // Format date as MySQL datetime string
              const mysqlDate = val.toISOString().slice(0, 19).replace('T', ' ');
              return `\`${col}\` = '${mysqlDate}'`;
            } else if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) {
              // Already a date string, use as-is
              return `\`${col}\` = '${val.replace(/'/g, "''")}'`;
            } else {
              return `\`${col}\` = '${String(val).replace(/'/g, "''")}'`;
            }
          }).join(' AND ');
          whereClause = whereConditions;
        }

        const updateQuery = `UPDATE \`${tableName}\` SET ${updates.join(', ')} WHERE ${whereClause} LIMIT 1`;

        console.log('[ResultsGrid] Executing UPDATE:', updateQuery);
        const result = await window.electronAPI.executeQuery(selectedDatabase, updateQuery);

        if (!result.success) {
          throw new Error(result.error);
        }
        updateCount++;
      }

      const messages = [];
      if (insertCount > 0) messages.push(`inserted ${insertCount} row(s)`);
      if (updateCount > 0) messages.push(`updated ${updateCount} row(s)`);
      alert(`Successfully ${messages.join(' and ')}`);

      // Clear the new rows tracking BEFORE refreshing
      setNewRows(new Set());
      setEditedRows(new Set());

      // Set flag to skip confirmation dialog during refresh
      isRefreshing.current = true;

      // Refresh the data by re-running the query
      if (onDataUpdate) {
        const refreshQuery = `SELECT * FROM \`${tableName}\` LIMIT 100`;
        const refreshResult = await window.electronAPI.executeQuery(selectedDatabase, refreshQuery);
        onDataUpdate(refreshResult);
      }

    } catch (error) {
      console.error('[ResultsGrid] Save error:', error);
      alert(`Error saving changes: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const defaultColDef = useMemo(() => ({
    flex: 1,
    minWidth: 100,
    filter: 'agTextColumnFilter',
    filterParams: {
      filterOptions: ['contains', 'equals', 'notEqual', 'startsWith', 'endsWith'],
      defaultOption: 'contains',
      buttons: ['reset', 'apply'],
      closeOnApply: true,
      suppressAndOrCondition: false,
      maxNumConditions: 2
    },
    sortable: true,
    resizable: true,
  }), []);

  const gridOptions = useMemo(() => ({
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true,
      enableClickSelection: false,
      checkboxColumnDef: {
        sortable: false,
        filter: false,
        resizable: false,
        suppressMovable: true,
        width: 50,
        maxWidth: 50,
        minWidth: 50
      }
    },
    animateRows: true,
    pagination: false,
    alwaysShowHorizontalScroll: true,
    alwaysShowVerticalScroll: true,
    // enableRangeSelection requires Enterprise license - disabled for Community version
    clipboardDelimiter: '\t'
  }), []);

  if (!results || !results.success || results.results === undefined || columnDefs.length === 0) {
    return (
      <div className="results-grid empty">
        <div className="empty-state">
          <div className="empty-icon">📊</div>
          <h3>No Results</h3>
          <p>Execute a query to see results here</p>
        </div>
      </div>
    );
  }

  return (
    <div className="results-grid">
      <div className="results-header">
        <div className="results-actions">
          <div className="filter-container">
            <input
              type="text"
              className="filter-input"
              placeholder="🔍 Filter..."
              value={filterText}
              onChange={onFilterTextChange}
            />
            {filterText && (
              <button
                className="filter-clear-btn"
                onClick={() => onFilterTextChange({ target: { value: '' } })}
                title="Clear filter"
              >
                ✕
              </button>
            )}
          </div>
          {(newRows.size > 0 || editedRows.size > 0) && (
            <>
              <button
                className="btn btn-primary btn-sm"
                onClick={handleSaveChanges}
                disabled={isSaving}
              >
                {isSaving ? '💾 Saving...' : '💾 Save Changes'}
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={handleDiscardChanges}
              >
                🗑️ Discard Changes
              </button>
            </>
          )}
          <button className="btn btn-secondary btn-sm" onClick={handleAddRow}>
            ➕ Add Row
          </button>
          <button className="btn btn-secondary btn-sm" onClick={handleDeleteSelected}>
            🗑️ Delete
          </button>
          <button className="btn btn-secondary btn-sm" onClick={handleCopy} title="Copy selected rows (or all if none selected)">
            📋 Copy
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowExportDialog(true)}>
            📥 Export
          </button>

          {/* Auto-refresh controls */}
          <div className="auto-refresh-controls">
            <button
              className={`btn btn-sm ${autoRefresh ? 'btn-success' : 'btn-secondary'}`}
              onClick={() => setAutoRefresh(!autoRefresh)}
              title={autoRefresh ? 'Auto-refresh ON' : 'Auto-refresh OFF'}
            >
              {autoRefresh ? '🔄 ON' : '⏸️ OFF'}
            </button>
            {autoRefresh && (
              <select
                className="refresh-interval-select"
                value={refreshInterval}
                onChange={(e) => setRefreshInterval(Number(e.target.value))}
                title="Refresh interval"
              >
                <option value={3}>3s</option>
                <option value={5}>5s</option>
                <option value={10}>10s</option>
                <option value={30}>30s</option>
                <option value={60}>1m</option>
              </select>
            )}
            {autoRefresh && lastRefreshTime && (
              <span className="last-refresh-time" title="Last refresh time">
                ⏱️ {lastRefreshTime.toLocaleTimeString()}
              </span>
            )}
          </div>

          {hiddenColumns.size > 0 && (
            <button
              className="btn btn-warning btn-sm btn-reset-view"
              onClick={handleShowAllColumns}
              title="Click to show all hidden columns"
            >
              ⚠️ Reset view {columnDefs.filter(c => !c.field.startsWith('__')).length - hiddenColumns.size}/{columnDefs.filter(c => !c.field.startsWith('__')).length}
            </button>
          )}
        </div>
      </div>

      <div className="ag-grid-container">
        <AgGridReact
          ref={gridRef}
          theme={gridTheme}
          rowData={rowData}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          gridOptions={gridOptions}
          onCellValueChanged={onCellValueChanged}
          onSortChanged={onSortChanged}
          onCellClicked={handleCellClicked}
          suppressCellFocus={false}
          enableCellTextSelection={true}
        />
      </div>

      <div className="results-footer">
        <div className="pagination-info">
          Showing {rowData.length} rows
        </div>
      </div>

      {/* Export Dialog */}
      {showExportDialog && (
        <div className="modal-overlay" onClick={() => setShowExportDialog(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Export Data</h3>
              <button
                className="modal-close"
                onClick={() => setShowExportDialog(false)}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <p>Choose export format:</p>
              <div className="export-options">
                <button className="export-option" onClick={handleExportCSV}>
                  <div className="export-icon">📄</div>
                  <div className="export-label">CSV</div>
                  <div className="export-desc">Comma-separated values</div>
                </button>
                <button className="export-option" onClick={handleExportSQL}>
                  <div className="export-icon">🗄️</div>
                  <div className="export-label">SQL</div>
                  <div className="export-desc">SQL INSERT statements</div>
                </button>
              </div>
            </div>
            <div className="modal-footer">
              <button
                className="btn btn-secondary"
                onClick={() => setShowExportDialog(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cell Viewer Modal */}
      {cellViewerModal && (
        <div className="modal-overlay" onClick={() => setCellViewerModal(null)}>
          <div className="modal-content cell-viewer-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                View/Edit Cell - <span className="cell-info">{cellViewerModal.colId}</span>
              </h3>
              <button className="modal-close" onClick={() => setCellViewerModal(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="cell-viewer-info">
                <span className="cell-meta">Row: {cellViewerModal.rowIndex + 1}</span>
                <span className="cell-meta">Column: {cellViewerModal.colId}</span>
              </div>
              <textarea
                className="cell-viewer-textarea"
                value={cellViewerModal.value || ''}
                onChange={(e) => setCellViewerModal({ ...cellViewerModal, value: e.target.value })}
                rows={15}
                placeholder="NULL"
              />
              <div className="cell-viewer-stats">
                <span>Length: {(cellViewerModal.value || '').length} characters</span>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setCellViewerModal(null)}>
                Cancel
              </button>
              <button className="btn-primary" onClick={handleCellViewerSave}>
                💾 Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Column Header Context Menu */}
      {columnContextMenu && (
        <div
          className="column-context-menu"
          style={{
            position: 'fixed',
            left: `${columnContextMenu.x}px`,
            top: `${columnContextMenu.y}px`,
            zIndex: 10000
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="context-menu-item"
            onClick={() => handleHideColumn(columnContextMenu.colId)}
          >
            👁️‍🗨️ Hide Column
          </button>
          <div className="context-menu-separator"></div>
          <div className="context-menu-submenu">
            <div className="context-menu-label">Show Hidden Columns:</div>
            {hiddenColumns.size > 0 ? (
              Array.from(hiddenColumns).map(colId => (
                <button
                  key={colId}
                  className="context-menu-item context-menu-subitem"
                  onClick={() => handleShowColumn(colId)}
                >
                  ✓ {colId}
                </button>
              ))
            ) : (
              <div className="context-menu-empty">No hidden columns</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ResultsGrid;
