const ConnectionPool = require('./connection-pool');

class QueryExecutor {
  constructor(connectionPool) {
    this.connectionPool = connectionPool;
    this.queryHistory = [];
    this.maxHistorySize = 100;
  }

  async executeQuery(dbKey, query, options = {}) {
    console.log(`[QueryExecutor] executeQuery called for ${dbKey}:`, query.substring(0, 100));
    const startTime = Date.now();

    try {
      const pool = this.connectionPool.getPool(dbKey);
      console.log(`[QueryExecutor] Got pool, executing query...`);
      const [results, fields] = await pool.query(query);
      const executionTime = Date.now() - startTime;
      console.log(`[QueryExecutor] Query executed successfully. Rows: ${Array.isArray(results) ? results.length : 0}`);

      // Add to history
      this.addToHistory({
        dbKey,
        query,
        timestamp: new Date().toISOString(),
        executionTime,
        success: true,
        rowCount: Array.isArray(results) ? results.length : 0
      });

      const response = {
        success: true,
        results: Array.isArray(results) ? results : [results],
        fields: fields || [],
        executionTime,
        rowCount: Array.isArray(results) ? results.length : 0,
        affectedRows: results.affectedRows,
        insertId: results.insertId
      };
      console.log(`[QueryExecutor] Returning response:`, {success: response.success, rowCount: response.rowCount, fieldsCount: response.fields.length});
      return response;
    } catch (error) {
      const executionTime = Date.now() - startTime;

      // Add error to history
      this.addToHistory({
        dbKey,
        query,
        timestamp: new Date().toISOString(),
        executionTime,
        success: false,
        error: error.message
      });

      return {
        success: false,
        error: error.message,
        code: error.code,
        sqlState: error.sqlState,
        executionTime
      };
    }
  }

  async getTables(dbKey) {
    console.log(`[QueryExecutor] getTables called for: ${dbKey}`);
    try {
      const pool = this.connectionPool.getPool(dbKey);
      console.log(`[QueryExecutor] Got pool for ${dbKey}`);
      const [tables] = await pool.query('SHOW TABLES');
      console.log(`[QueryExecutor] SHOW TABLES returned ${tables.length} tables`);

      const tableName = Object.keys(tables[0])[0];
      const tableList = tables.map(row => row[tableName]);

      // Get row counts for each table
      const tableDetails = await Promise.all(
        tableList.map(async (table) => {
          try {
            const [countResult] = await pool.query(`SELECT COUNT(*) as count FROM \`${table}\``);
            return {
              name: table,
              rowCount: countResult[0].count
            };
          } catch (error) {
            return {
              name: table,
              rowCount: 0,
              error: error.message
            };
          }
        })
      );

      console.log(`[QueryExecutor] Returning ${tableDetails.length} tables with row counts`);
      return { success: true, tables: tableDetails };
    } catch (error) {
      console.error(`[QueryExecutor] Error in getTables:`, error);
      return { success: false, error: error.message };
    }
  }

  async getTableStructure(dbKey, tableName) {
    try {
      const pool = this.connectionPool.getPool(dbKey);
      const [columns] = await pool.query(`DESCRIBE \`${tableName}\``);
      const [indexes] = await pool.query(`SHOW INDEX FROM \`${tableName}\``);
      const [createTable] = await pool.query(`SHOW CREATE TABLE \`${tableName}\``);

      return {
        success: true,
        columns,
        indexes,
        createStatement: createTable[0]['Create Table']
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getTableData(dbKey, tableName, page = 1, limit = 50) {
    try {
      const offset = (page - 1) * limit;
      const pool = this.connectionPool.getPool(dbKey);

      // Get total count
      const [countResult] = await pool.query(`SELECT COUNT(*) as total FROM \`${tableName}\``);
      const total = countResult[0].total;

      // Get paginated data
      const [rows] = await pool.query(
        `SELECT * FROM \`${tableName}\` LIMIT ? OFFSET ?`,
        [limit, offset]
      );

      return {
        success: true,
        rows,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getDatabases(dbKey) {
    try {
      const pool = this.connectionPool.getPool(dbKey);
      const [databases] = await pool.query('SHOW DATABASES');
      return { success: true, databases: databases.map(db => db.Database) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  addToHistory(entry) {
    this.queryHistory.unshift(entry);
    if (this.queryHistory.length > this.maxHistorySize) {
      this.queryHistory = this.queryHistory.slice(0, this.maxHistorySize);
    }
  }

  getHistory(dbKey = null) {
    if (dbKey) {
      return this.queryHistory.filter(entry => entry.dbKey === dbKey);
    }
    return this.queryHistory;
  }

  clearHistory() {
    this.queryHistory = [];
  }

  async getViews(dbKey) {
    try {
      const pool = this.connectionPool.getPool(dbKey);
      const config = this.connectionPool.databaseConfig[dbKey];
      const [views] = await pool.query(
        `SELECT TABLE_NAME as name FROM information_schema.VIEWS WHERE TABLE_SCHEMA = ?`,
        [config.database]
      );
      return { success: true, views };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getProcedures(dbKey) {
    try {
      const pool = this.connectionPool.getPool(dbKey);
      const config = this.connectionPool.databaseConfig[dbKey];
      const [procedures] = await pool.query(
        `SELECT ROUTINE_NAME as name, ROUTINE_TYPE as type
         FROM information_schema.ROUTINES
         WHERE ROUTINE_SCHEMA = ? AND ROUTINE_TYPE = 'PROCEDURE'`,
        [config.database]
      );
      return { success: true, procedures };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getFunctions(dbKey) {
    try {
      const pool = this.connectionPool.getPool(dbKey);
      const config = this.connectionPool.databaseConfig[dbKey];
      const [functions] = await pool.query(
        `SELECT ROUTINE_NAME as name, ROUTINE_TYPE as type
         FROM information_schema.ROUTINES
         WHERE ROUTINE_SCHEMA = ? AND ROUTINE_TYPE = 'FUNCTION'`,
        [config.database]
      );
      return { success: true, functions };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getTriggers(dbKey) {
    try {
      const pool = this.connectionPool.getPool(dbKey);
      const config = this.connectionPool.databaseConfig[dbKey];
      const [triggers] = await pool.query(
        `SELECT TRIGGER_NAME as name, EVENT_MANIPULATION as event, EVENT_OBJECT_TABLE as table_name
         FROM information_schema.TRIGGERS
         WHERE TRIGGER_SCHEMA = ?`,
        [config.database]
      );
      return { success: true, triggers };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getForeignKeys(dbKey, tableName) {
    try {
      const pool = this.connectionPool.getPool(dbKey);
      const config = this.connectionPool.databaseConfig[dbKey];
      const [foreignKeys] = await pool.query(
        `SELECT
          CONSTRAINT_NAME as name,
          COLUMN_NAME as column,
          REFERENCED_TABLE_NAME as referenced_table,
          REFERENCED_COLUMN_NAME as referenced_column
         FROM information_schema.KEY_COLUMN_USAGE
         WHERE TABLE_SCHEMA = ?
           AND TABLE_NAME = ?
           AND REFERENCED_TABLE_NAME IS NOT NULL`,
        [config.database, tableName]
      );
      return { success: true, foreignKeys };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getAllForeignKeys(dbKey) {
    try {
      const pool = this.connectionPool.getPool(dbKey);
      const config = this.connectionPool.databaseConfig[dbKey];
      const [foreignKeys] = await pool.query(
        `SELECT
          TABLE_NAME as table_name,
          CONSTRAINT_NAME as name,
          COLUMN_NAME as column,
          REFERENCED_TABLE_NAME as referenced_table,
          REFERENCED_COLUMN_NAME as referenced_column
         FROM information_schema.KEY_COLUMN_USAGE
         WHERE TABLE_SCHEMA = ?
           AND REFERENCED_TABLE_NAME IS NOT NULL`,
        [config.database]
      );
      return { success: true, foreignKeys };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getShowCreateTable(dbKey, tableName) {
    try {
      const pool = this.connectionPool.getPool(dbKey);
      const [result] = await pool.query(`SHOW CREATE TABLE \`${tableName}\``);
      return { success: true, createStatement: result[0]['Create Table'] };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async dropTable(dbKey, tableName) {
    try {
      const pool = this.connectionPool.getPool(dbKey);
      await pool.query(`DROP TABLE \`${tableName}\``);
      return { success: true, message: `Table '${tableName}' dropped successfully` };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async truncateTable(dbKey, tableName) {
    try {
      const pool = this.connectionPool.getPool(dbKey);
      await pool.query(`TRUNCATE TABLE \`${tableName}\``);
      return { success: true, message: `Table '${tableName}' truncated successfully` };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

module.exports = QueryExecutor;
