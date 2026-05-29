const { Client } = require('pg');
require('dotenv').config();

const databaseName = process.env.PGDATABASE_NAME || 'course_portal';
const maintenanceDb = process.env.PGMAINTENANCE_DB || 'postgres';
const useSsl = process.env.DB_SSL === 'true';

async function createDatabase() {
  const client = new Client({
    host: process.env.PGHOST || 'localhost',
    port: process.env.PGPORT || 5432,
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || 'postgres',
    database: maintenanceDb,
    ssl: useSsl ? { rejectUnauthorized: false } : false
  });

  try {
    await client.connect();
    const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [databaseName]);

    if (exists.rows.length > 0) {
      console.log(`База ${databaseName} уже существует`);
      return;
    }

    const safeName = databaseName.replace(/"/g, '');
    await client.query(`CREATE DATABASE "${safeName}"`);
    console.log(`База ${databaseName} создана`);
  } catch (error) {
    console.error('Ошибка создания базы данных');
    console.error(error.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

createDatabase();
