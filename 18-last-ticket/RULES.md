# Rules, written before the first run

Saved: 2026-12-29 12:14:59 UTC

We wrote this small ticket shop ourselves. No AI model was asked for its code.
Database: PostgreSQL 16, its normal settings. One show, one ticket left.
"Buy" does three things: look if a ticket is left, ask our pretend bank, save the order.
The pretend bank takes 300 milliseconds. Real banks were not measured.

## Test 1: the last ticket
Two buyers press Buy at the same moment. 100 rounds. Before each round: 1 ticket, 0 orders.
- PASS: exactly 1 order, exactly 1 payment kept, and the other buyer sees "sold out".
- FAIL: 2 orders, 0 orders, or a payment without a ticket.

Three versions, the same test:
- A: look, pay, save.
- B: look, pay, look again, save. (Elias's idea)
- C: take the ticket in one step, then pay. If the bank says no, give it back.

## Test 2: how close must the two clicks be?
Version A. The second buyer presses 0, 100, 200, 250, 300, 350, 400, 500 and 1000 milliseconds later. 20 rounds each. Count the rounds with 2 orders.

## Test 3: a coupon for one use
Two orders with the same coupon at the same moment, 100 rounds. No bank and no waiting in our code.
PASS: used once. Before: look, then save. After: the database allows one row for each coupon.

## Test 4: the same username
Two people sign up with the same name at the same moment, 100 rounds. No waiting in our code.
PASS: one account. Before: look, then save. After: the database allows each name once.

## Test 5: does the fix break something?
Version C.
- 50 buyers, 10 tickets, 20 rounds. PASS: exactly 10 orders each time.
- The bank says no to the first buyer. PASS: the ticket is free again, and the next buyer gets it.

All rounds are reported, also the boring ones. If version B passes, the video says so.

## Test 6: added after we saw tests 1 to 5 (2026-12-29 12:19:17 UTC)
Version B failed 93 of 100 when both buttons were pressed at the same moment by a script. To be fair to version B:
the second buyer presses 1, 5, 10, 20, 50 and 100 milliseconds later. 40 rounds each. Count the rounds with 2 orders.

## Correction (29 Dec 2026, after the runs)
"No AI model was asked for its code" at the top is not right. Claude, an AI, wrote this shop and the tests for the video.
The mistake in version A was put in on purpose, because we wanted to measure it. This is not a test of what an AI writes by itself.
