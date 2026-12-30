// Test 6: version B, with a small gap between the two buyers
import { writeFile } from 'node:fs/promises';
import pg from 'pg';
import { buyB, makeBank, wait } from './shop.js';
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
await Promise.all([1, 2, 3, 4].map(() => db.query('SELECT pg_sleep(0.05)')));
const bank = makeBank(db);
const table = {};
for (const gap of [1, 5, 10, 20, 50, 100]) {
  let two = 0;
  for (let i = 0; i < 40; i++) {
    await db.query('TRUNCATE orders, payments');
    await db.query('UPDATE shows SET tickets_left = 1 WHERE id = 1');
    await Promise.all([buyB(db, bank, 'Mia'), wait(gap).then(() => buyB(db, bank, 'Leo'))]);
    if ((await db.query('SELECT 1 FROM orders')).rowCount === 2) two++;
  }
  table[gap] = two;
}
console.log('Test 6, version B, rounds with 2 orders out of 40', table);
await writeFile(new URL('./results-b-gaps.json', import.meta.url), JSON.stringify(table, null, 2));
await db.end();
