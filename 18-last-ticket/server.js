// The page for two phones. Start: VERSION=A node server.js   (A, B or C)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { buyA, buyB, buyC, makeBank } from './shop.js';

const VERSION = process.env.VERSION || 'A';
const buy = { A: buyA, B: buyB, C: buyC }[VERSION];
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
const bank = makeBank(db);

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const json = (data) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(data)); };
  try {
    if (url.pathname === '/api/show') return json((await db.query('SELECT * FROM shows WHERE id = 1')).rows[0]);
    if (url.pathname === '/api/buy' && req.method === 'POST') return json(await buy(db, bank, url.searchParams.get('buyer')));
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(await readFile(new URL('./page.html', import.meta.url)));
  } catch (error) {
    res.statusCode = 500; json({ ok: false, message: 'Something went wrong' });
  }
}).listen(process.env.PORT || 4000, () => console.log('Version', VERSION, 'is ready'));
