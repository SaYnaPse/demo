const { Pool } = require('pg');
require('dotenv').config();

function buildConnectionString() {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }

  const host = process.env.PGHOST || 'localhost';
  const port = process.env.PGPORT || '5432';
  const user = process.env.PGUSER || 'postgres';
  const password = process.env.PGPASSWORD || 'postgres';
  const database = process.env.PGDATABASE_NAME || 'course_portal';

  return `postgres://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${database}`;
}

const useSsl = process.env.DB_SSL === 'true' || (process.env.DATABASE_URL || '').includes('sslmode=require');

const pool = new Pool({
  connectionString: buildConnectionString(),
  ssl: useSsl ? { rejectUnauthorized: false } : false
});

module.exports = pool;
