// Runs every test in RULES.md and writes results.json. The HTTP server is used, like a real page.
import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import pg from 'pg';
import { buyC, makeBank, couponBefore, couponAfter, usernameBefore, usernameAfter, wait } from './shop.js';

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 60 });
await db.query(await readFile(new URL('./db.sql', import.meta.url), 'utf8'));
const out = { started: new Date().toISOString() };

async function reset(tickets) {
  await db.query('TRUNCATE orders, payments RESTART IDENTITY');
  await db.query('UPDATE shows SET tickets_left = $1 WHERE id = 1', [tickets]);
}
async function state() {
  const q = async (s) => Number((await db.query(s)).rows[0].n);
  return {
    orders: await q('SELECT count(*) n FROM orders'),
    paid: await q("SELECT count(*) n FROM payments WHERE status = 'paid'"),
    refunded: await q("SELECT count(*) n FROM payments WHERE status = 'refunded'"),
    left: await q('SELECT tickets_left n FROM shows'),
  };
}
async function withServer(version, work) {
  const port = 4100 + version.charCodeAt(0);
  const p = spawn('node', ['server.js'], { cwd: new URL('.', import.meta.url), env: { ...process.env, VERSION: version, PORT: port } });
  await new Promise((r) => p.stdout.once('data', r));
  const press = async (buyer) => (await fetch(`http://localhost:${port}/api/buy?buyer=${buyer}`, { method: 'POST' })).json();
  // open the connections first, so that round 1 is not special
  await Promise.all([1, 2, 3, 4].map(() => fetch(`http://localhost:${port}/api/show`).then((r) => r.json())));
  try { return await work(press); } finally { p.kill(); }
}
const count = (list) => list.reduce((m, k) => ((m[k] = (m[k] || 0) + 1), m), {});

out.test1 = {};
for (const v of ['A', 'B', 'C']) {
  out.test1[v] = await withServer(v, async (press) => {
    const rounds = [];
    for (let i = 0; i < 100; i++) {
      await reset(1);
      const answers = await Promise.all([press('Mia'), press('Leo')]);
      const s = await state();
      const yes = answers.filter((a) => a.ok).length;
      rounds.push({ ...s, yes, pass: s.orders === 1 && s.paid === 1 && yes === 1 });
    }
    return { pass: rounds.filter((r) => r.pass).length, twoOrders: rounds.filter((r) => r.orders === 2).length,
      noOrder: rounds.filter((r) => r.orders === 0).length, kinds: count(rounds.map((r) => JSON.stringify(r))) };
  });
  console.log('Test 1', v, out.test1[v]);
}

out.test2 = await withServer('A', async (press) => {
  const table = {};
  for (const gap of [0, 100, 200, 250, 300, 350, 400, 500, 1000]) {
    let two = 0;
    for (let i = 0; i < 20; i++) {
      await reset(1);
      await Promise.all([press('Mia'), wait(gap).then(() => press('Leo'))]);
      if ((await state()).orders === 2) two++;
    }
    table[gap] = two;
  }
  return table;
});
console.log('Test 2, rounds with 2 orders out of 20', out.test2);

async function twice(fn, prefix) {
  let two = 0, one = 0, none = 0;
  for (let i = 0; i < 100; i++) {
    const n = (await Promise.all([fn(db, prefix + i, 'mia'), fn(db, prefix + i, 'leo')])).filter(Boolean).length;
    if (n === 2) two++; else if (n === 1) one++; else none++;
  }
  return { twice: two, once: one, never: none };
}
out.test3 = { before: await twice(couponBefore, 'SAVE20-'), after: await twice(couponAfter, 'SAVE20-') };
out.test4 = { before: await twice(usernameBefore, 'star'), after: await twice(usernameAfter, 'star') };
console.log('Test 3 coupon', out.test3, 'Test 4 username', out.test4);

const crowd = [];
const bank = makeBank(db);
for (let i = 0; i < 20; i++) {
  await reset(10);
  await Promise.all(Array.from({ length: 50 }, (_, n) => buyC(db, bank, 'buyer' + n)));
  crowd.push(await state());
}
await reset(1);
const strict = makeBank(db, { sayNoTo: ['Mia'] });
const first = await buyC(db, strict, 'Mia');
const between = await state();
const next = await buyC(db, strict, 'Leo');
out.test5 = { crowd: count(crowd.map((c) => JSON.stringify(c))), refused: { first, leftAfterNo: between.left, next, end: await state() } };
console.log('Test 5', JSON.stringify(out.test5));

out.finished = new Date().toISOString();
out.postgres = (await db.query('SHOW server_version')).rows[0].server_version;
out.isolation = (await db.query('SHOW default_transaction_isolation')).rows[0].default_transaction_isolation;
await writeFile(new URL('./results.json', import.meta.url), JSON.stringify(out, null, 2));
await db.end();
