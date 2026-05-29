const fs = require('fs');
const path = require('path');
const pool = require('../db');

async function init() {
  try {
    const sql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
    await pool.query(sql);
    console.log('База данных успешно подготовлена');
  } catch (error) {
    console.error('Ошибка подготовки базы данных');
    console.error(error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

init();
