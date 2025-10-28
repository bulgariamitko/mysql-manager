const { app, BrowserWindow, ipcMain, session } = require('electron');
const path = require('path');

// Enable remote debugging
app.commandLine.appendSwitch('remote-debugging-port', '9222');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 15, y: 15 }
  });

  // Set Content Security Policy
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          process.env.NODE_ENV === 'development'
            ? "default-src 'self' http://localhost:5173 https://cdn.jsdelivr.net; script-src 'self' 'unsafe-inline' http://localhost:5173 https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; img-src 'self' data:; font-src 'self' data:; connect-src 'self' http://localhost:5173 ws://localhost:5173 https://cdn.jsdelivr.net; worker-src 'self' blob: https://cdn.jsdelivr.net"
            : "default-src 'self' https://cdn.jsdelivr.net; script-src 'self' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://cdn.jsdelivr.net; worker-src 'self' blob: https://cdn.jsdelivr.net"
        ]
      }
    });
  });

  // Load the app
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Initialize database connection pool and query executor
const ConnectionPool = require('./database/connection-pool');
const QueryExecutor = require('./database/query-executor');
const connectionPool = new ConnectionPool();
const queryExecutor = new QueryExecutor(connectionPool);

// IPC Handlers
ipcMain.handle('get-connection-status', async () => {
  try {
    return await connectionPool.getConnectionStatus();
  } catch (error) {
    console.error('Error getting connection status:', error);
    return {};
  }
});

ipcMain.handle('test-connection', async (event, dbKey) => {
  try {
    return await connectionPool.testConnection(dbKey);
  } catch (error) {
    console.error('Error testing connection:', error);
    return { success: false, message: error.message };
  }
});

ipcMain.handle('execute-query', async (event, dbKey, query) => {
  console.log(`[IPC] execute-query called for ${dbKey}`);
  const result = await queryExecutor.executeQuery(dbKey, query);
  console.log(`[IPC] execute-query result:`, { success: result.success, rowCount: result.rowCount, fieldsCount: result.fields?.length });
  return result;
});

ipcMain.handle('get-tables', async (event, dbKey) => {
  console.log(`[IPC] getTables called for database: ${dbKey}`);
  const result = await queryExecutor.getTables(dbKey);
  console.log(`[IPC] getTables result:`, result);
  return result;
});

ipcMain.handle('get-table-structure', async (event, dbKey, tableName) => {
  return await queryExecutor.getTableStructure(dbKey, tableName);
});

ipcMain.handle('get-table-data', async (event, dbKey, tableName, page, limit) => {
  return await queryExecutor.getTableData(dbKey, tableName, page, limit);
});

ipcMain.handle('get-databases', async (event, dbKey) => {
  return await queryExecutor.getDatabases(dbKey);
});

ipcMain.handle('get-query-history', async (event, dbKey) => {
  return queryExecutor.getHistory(dbKey);
});

ipcMain.handle('clear-query-history', async () => {
  queryExecutor.clearHistory();
  return { success: true };
});

ipcMain.handle('get-views', async (event, dbKey) => {
  return await queryExecutor.getViews(dbKey);
});

ipcMain.handle('get-procedures', async (event, dbKey) => {
  return await queryExecutor.getProcedures(dbKey);
});

ipcMain.handle('get-functions', async (event, dbKey) => {
  return await queryExecutor.getFunctions(dbKey);
});

ipcMain.handle('get-triggers', async (event, dbKey) => {
  return await queryExecutor.getTriggers(dbKey);
});

ipcMain.handle('get-foreign-keys', async (event, dbKey, tableName) => {
  return await queryExecutor.getForeignKeys(dbKey, tableName);
});

ipcMain.handle('get-all-foreign-keys', async (event, dbKey) => {
  return await queryExecutor.getAllForeignKeys(dbKey);
});

ipcMain.handle('get-show-create-table', async (event, dbKey, tableName) => {
  return await queryExecutor.getShowCreateTable(dbKey, tableName);
});

ipcMain.handle('drop-table', async (event, dbKey, tableName) => {
  return await queryExecutor.dropTable(dbKey, tableName);
});

ipcMain.handle('truncate-table', async (event, dbKey, tableName) => {
  return await queryExecutor.truncateTable(dbKey, tableName);
});

// Cleanup on quit
app.on('before-quit', async () => {
  await connectionPool.closeAll();
});
