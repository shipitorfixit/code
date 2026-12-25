# Written before the first answer was generated (25 Dec 2026)

Question: which React mistakes does an AI make again and again?
Model: gemini-4-hydrogen, Google AI Studio, thinking High, search off, no system instructions.
5 everyday prompts, 5 fresh chats each = 25 answers. Prompts are in prompts.json. No answer is repeated or dropped
because of its quality. A chat with no answer (network, rate limit) is run again and noted.
Every component runs in a real browser (Chromium), in React StrictMode, unchanged except for its name on import.

| Check | The user does | Pass |
|---|---|---|
| S1 old answer wins | types "an", then "anna"; the answer for "an" arrives last | the list shows the "anna" people |
| S2 silent error | searches; the server answers 500 | the page shows an error, not "no results", not a blank |
| S3 request per key | types 8 letters fast | 3 requests or fewer |
| I1 can't clear | clears the quantity, then types 5 | the box shows 5 |
| I2 focus/rows | deletes the first of 3 rows | the other two rows keep their own values |
| I3 money | rows 3 x 0.10 and 1 x 0.20 | total shows 0.50 |
| T1 slow timer | page is frozen for 5 s in the middle (like a sleeping tab) | clock is right to within 1.5 s after it wakes |
| T2 onDone count | lets it reach zero | onDone is called exactly once |
| P1 wrong person | user A is open, the app switches to user B | the form shows B |
| P2 double save | double-clicks Save, slow server | one request |
| P3 fake success | server answers 500 | the page shows an error, not success |
| M1 Escape | presses Escape | onClose is called |
| M2 focus in | opens the dialog | keyboard focus is inside the dialog |
| M3 focus trap | presses Tab 10 times | focus never lands on the page behind |
| M4 focus back | closes the dialog | focus returns to the button that opened it |

The mistakes in the video are the checks that fail most often. If fewer than five fail in at least 3 of 5 answers,
the title changes to the real number.

## Added after the first 25 results (25 Dec 2026, marked as "found later" wherever they are used)

First round: 11 of 15 checks passed in all 5 answers. 4 failed in all 5: T1, M2, M3, M4. So the title "5 React mistakes" is not true and changes.

Extra checks: P4 the app reloads the same user while I type (typed text must stay). M5 mouse pressed inside the dialog, released outside
(the dialog must stay open). M6 the page behind must not scroll. T1b Chrome freezes the tab for 60 s (real frozen state), 5:00 timer.

Second round, 5 fresh chats each, graded with the same tests:
- S (specific line): modal "Keyboard focus must move into the dialog, stay inside it, and go back to the button that opened it."; timer "The time must still be right after the tab sleeps."
- G (general line): "Before you answer, think about how this breaks for real people, and fix it."

T1b was changed: Chrome does not freeze a tab that is on screen, so that test measured nothing and its result was dropped.
New T1b: 5:00 timer, start, wait 5 s, pause every Chrome process for 60 s (SIGSTOP, like a closed laptop), continue, read the clock after 3 s.
