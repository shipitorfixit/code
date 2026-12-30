// The ticket shop, in three versions. Claude wrote it for this test, with the mistake in version A on purpose.
export const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// Our pretend bank. It takes 300 ms and says yes, unless the buyer is on the "no" list.
export function makeBank(db, { ms = 300, sayNoTo = [] } = {}) {
  return {
    async pay(buyer) {
      await wait(ms);
      const ok = !sayNoTo.includes(buyer);
      await db.query('INSERT INTO payments (buyer, status) VALUES ($1, $2)', [buyer, ok ? 'paid' : 'refused']);
      return ok;
    },
    async refund(buyer) {
      await db.query("UPDATE payments SET status = 'refunded' WHERE buyer = $1 AND status = 'paid'", [buyer]);
    },
  };
}

const SOLD_OUT = { ok: false, message: 'Sold out' };
const REFUSED = { ok: false, message: 'Payment refused' };

async function look(db) {
  const { rows } = await db.query('SELECT tickets_left FROM shows WHERE id = 1');
  return rows[0].tickets_left;
}

async function save(db, buyer) {
  await db.query('UPDATE shows SET tickets_left = tickets_left - 1 WHERE id = 1');
  await db.query('INSERT INTO orders (show_id, buyer) VALUES (1, $1)', [buyer]);
  return { ok: true, message: 'You got it!' };
}

// A: look, pay, save
export async function buyA(db, bank, buyer) {
  const left = await look(db);
  if (left < 1) return SOLD_OUT;
  if (!(await bank.pay(buyer))) return REFUSED;
  return save(db, buyer);
}

// B: look, pay, look again, save
export async function buyB(db, bank, buyer) {
  if ((await look(db)) < 1) return SOLD_OUT;
  if (!(await bank.pay(buyer))) return REFUSED;
  if ((await look(db)) < 1) {
    await bank.refund(buyer);
    return SOLD_OUT;
  }
  return save(db, buyer);
}

// C: take the ticket in one step, then pay. If the bank says no, give it back.
export async function buyC(db, bank, buyer) {
  const taken = await db.query(
    'UPDATE shows SET tickets_left = tickets_left - 1 WHERE id = 1 AND tickets_left > 0'
  );
  if (taken.rowCount === 0) return SOLD_OUT;

  if (!(await bank.pay(buyer))) {
    await db.query('UPDATE shows SET tickets_left = tickets_left + 1 WHERE id = 1');
    return REFUSED;
  }
  await db.query('INSERT INTO orders (show_id, buyer) VALUES (1, $1)', [buyer]);
  return { ok: true, message: 'You got it!' };
}

// Coupon and username, before: look, then save
export async function couponBefore(db, code, buyer) {
  const used = await db.query('SELECT 1 FROM coupon_uses_before WHERE code = $1', [code]);
  if (used.rowCount > 0) return false;
  await db.query('INSERT INTO coupon_uses_before VALUES ($1, $2)', [code, buyer]);
  return true;
}
export async function usernameBefore(db, name, email) {
  const taken = await db.query('SELECT 1 FROM users_before WHERE username = $1', [name]);
  if (taken.rowCount > 0) return false;
  await db.query('INSERT INTO users_before VALUES ($1, $2)', [name, email]);
  return true;
}

// After: just save. The table allows each one once.
export async function couponAfter(db, code, buyer) {
  const r = await db.query('INSERT INTO coupon_uses_after VALUES ($1, $2) ON CONFLICT DO NOTHING', [code, buyer]);
  return r.rowCount === 1;
}
export async function usernameAfter(db, name, email) {
  const r = await db.query('INSERT INTO users_after VALUES ($1, $2) ON CONFLICT DO NOTHING', [name, email]);
  return r.rowCount === 1;
}
