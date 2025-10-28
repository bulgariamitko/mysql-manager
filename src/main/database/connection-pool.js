const mysql = require('mysql2/promise');
const { databases } = require('../../shared/database-config');

class ConnectionPool {
  constructor() {
    this.pools = {};
    this.databaseConfig = databases;
    this.initializePools();
  }

  initializePools() {
    Object.keys(databases).forEach(dbKey => {
      const config = databases[dbKey];
      console.log(`[ConnectionPool] Initializing pool for ${dbKey}:`, {
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password ? '***' + config.password.slice(-4) : 'EMPTY',
        database: config.database
      });
      this.pools[dbKey] = mysql.createPool({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        connectionLimit: config.connectionLimit,
        waitForConnections: true,
        queueLimit: 0,
        enableKeepAlive: true,
        keepAliveInitialDelay: 0
      });
    });
  }

  getPool(dbKey) {
    if (!this.pools[dbKey]) {
      throw new Error(`Database '${dbKey}' not found`);
    }
    return this.pools[dbKey];
  }

  async testConnection(dbKey) {
    try {
      console.log(`[ConnectionPool] Testing connection for ${dbKey}...`);
      const pool = this.getPool(dbKey);
      const connection = await pool.getConnection();
      await connection.ping();
      connection.release();
      console.log(`[ConnectionPool] ✅ ${dbKey} connection successful`);
      return { success: true, message: 'Connection successful' };
    } catch (error) {
      console.error(`[ConnectionPool] ❌ ${dbKey} connection failed:`, error.message);
      return { success: false, message: error.message };
    }
  }

  async getConnectionStatus() {
    const status = {};
    for (const dbKey of Object.keys(databases)) {
      const testResult = await this.testConnection(dbKey);
      status[dbKey] = {
        ...testResult,
        name: databases[dbKey].name,
        port: databases[dbKey].port,
        host: databases[dbKey].host,
        database: databases[dbKey].database
      };
    }
    return status;
  }

  async closeAll() {
    const promises = Object.values(this.pools).map(pool => pool.end());
    await Promise.all(promises);
  }
}

module.exports = ConnectionPool;
