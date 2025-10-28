const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Database operations
  executeQuery: (dbName, query) => ipcRenderer.invoke('execute-query', dbName, query),
  getDatabases: (dbKey) => ipcRenderer.invoke('get-databases', dbKey),
  getTables: (dbName) => ipcRenderer.invoke('get-tables', dbName),
  getTableStructure: (dbName, tableName) => ipcRenderer.invoke('get-table-structure', dbName, tableName),
  getTableData: (dbName, tableName, page, limit) => ipcRenderer.invoke('get-table-data', dbName, tableName, page, limit),

  // Schema operations
  getViews: (dbKey) => ipcRenderer.invoke('get-views', dbKey),
  getProcedures: (dbKey) => ipcRenderer.invoke('get-procedures', dbKey),
  getFunctions: (dbKey) => ipcRenderer.invoke('get-functions', dbKey),
  getTriggers: (dbKey) => ipcRenderer.invoke('get-triggers', dbKey),
  getForeignKeys: (dbKey, tableName) => ipcRenderer.invoke('get-foreign-keys', dbKey, tableName),
  getAllForeignKeys: (dbKey) => ipcRenderer.invoke('get-all-foreign-keys', dbKey),
  getShowCreateTable: (dbKey, tableName) => ipcRenderer.invoke('get-show-create-table', dbKey, tableName),
  dropTable: (dbKey, tableName) => ipcRenderer.invoke('drop-table', dbKey, tableName),
  truncateTable: (dbKey, tableName) => ipcRenderer.invoke('truncate-table', dbKey, tableName),

  // Connection operations
  testConnection: (dbName) => ipcRenderer.invoke('test-connection', dbName),
  getConnectionStatus: () => ipcRenderer.invoke('get-connection-status'),

  // Query history
  getQueryHistory: (dbKey) => ipcRenderer.invoke('get-query-history', dbKey),
  clearQueryHistory: () => ipcRenderer.invoke('clear-query-history'),

  // Export operations
  exportData: (format, data, options) => ipcRenderer.invoke('export-data', format, data, options),

  // Utility
  platform: process.platform
});
