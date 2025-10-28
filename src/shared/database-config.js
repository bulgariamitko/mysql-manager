// Load environment variables
require('dotenv').config();

// Generic database configurations
// Users can configure any number of databases using environment variables
// Each database requires: DB{N}_NAME, DB{N}_HOST, DB{N}_PORT, DB{N}_USER, DB{N}_PASSWORD, DB{N}_DATABASE

const databases = {};

// Dynamically load database configurations from environment variables
// Supports DB1_ through DB10_ prefixes (can be extended)
for (let i = 1; i <= 10; i++) {
  const nameEnv = `DB${i}_NAME`;
  const hostEnv = `DB${i}_HOST`;
  const portEnv = `DB${i}_PORT`;
  const userEnv = `DB${i}_USER`;
  const passwordEnv = `DB${i}_PASSWORD`;
  const databaseEnv = `DB${i}_DATABASE`;

  // Only add database if at least the name is defined
  if (process.env[nameEnv]) {
    const dbKey = `db${i}`;
    databases[dbKey] = {
      name: process.env[nameEnv],
      host: process.env[hostEnv] || '127.0.0.1',
      port: parseInt(process.env[portEnv] || '3306'),
      user: process.env[userEnv] || 'root',
      password: process.env[passwordEnv] || '',
      database: process.env[databaseEnv] || process.env[nameEnv],
      connectionLimit: 10
    };
  }
}

module.exports = { databases };
