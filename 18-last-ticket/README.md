# 18: Two people, one last ticket

A small ticket shop with one ticket left. Two buyers press Buy at the same moment. Who gets it?

Claude, an AI, wrote this shop and the tests for the video. The mistake in version A was put in on purpose, because we wanted to measure it. This is not a test of what an AI writes by itself. Mia, Leo, the band and the bank are invented. Every number comes from a real run on 29 December 2026.

## Results: rounds that went wrong

| Test | First run (in the video) | Second run, from a clean folder |
| --- | --- | --- |
| A: look, pay, save | 100 of 100 | 100 of 100 |
| B: look, pay, look again, save | 93 of 100 | 87 of 100 |
| C: take the ticket in one step, then pay | 0 of 100 | 0 of 100 |
| Coupon for one use, before / after the fix | 99 / 0 of 100 | 98 / 0 of 100 |
| Same username, before / after the fix | 98 / 0 of 100 | 99 / 0 of 100 |
| C: 50 buyers, 10 tickets, 20 rounds | 0 of 20 | 0 of 20 |

Version A, the second buyer presses later: up to 0.3 seconds later, both buyers got the ticket in 100 of 100 rounds (first run) and in 99 of 100 (second run). From 0.35 seconds on: 0 of 80, both times. Our pretend bank takes 0.3 seconds. A real bank was not measured.

Version B, the second buyer presses about 0.001 seconds later: 29 of 40 and 27 of 40 wrong. From 0.005 seconds on: 0 of 200, both times.

## The fix

```sql
UPDATE shows SET tickets_left = tickets_left - 1
WHERE id = 1 AND tickets_left > 0
```

If this changes one row, you have the ticket. If it changes zero rows, it is sold out. For a coupon or a username, let the table allow each one only once (`PRIMARY KEY` or `UNIQUE`).

## Not in this demo

- A time limit for a ticket that somebody took and never paid for
- What happens if the server stops between "take" and "pay"
- Login, real payments, and a check of the buyer's name

Don't use it as a real shop.

## Run it

You need Node 22 and an empty PostgreSQL database. `db.sql` deletes and creates its tables, so don't use a database with your own data.

```
npm install
export DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/DATABASE
node test.js          # about 3 minutes, writes results.json
node test-b-gaps.js
VERSION=A node server.js   # open http://localhost:4000/?buyer=Mia and ?buyer=Leo
```

The rules were written before the first run: `RULES.md`. Test 6 was added later, and the file says so.
