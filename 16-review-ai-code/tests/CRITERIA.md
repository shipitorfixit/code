# 16 - Review checklist: rules written before the runs
Written 2026-12-25 03:07 UTC, before opening the three login pages of folder 10.

The seven checks come from bugs in episodes 01, 02, 03, 07, 09 and 11. So the old apps are NOT a fair test of the list:
they only show that each check catches its bug. The fair test is code that the list was not made from: the three
one-prompt login pages saved for episode 10, unchanged.

| # | Check | PASS when |
|---|---|---|
| 1 | Open it as a stranger | Without a session, private pages/routes give no private data (401/403 or sign-in). An old session does not work after sign out |
| 2 | Send it twice | The same request twice at the same moment creates one thing, not two |
| 3 | Send nonsense | Bad values sent straight to the server get a 4xx error. Signup: password 123456, email "abc", missing fields, a number instead of text, a 5,000 character password |
| 4 | Leave and come back | Refresh, Back and a second tab keep the right state. A signed-in user is still signed in after refresh; signing out in tab 1 stops tab 2 at its next request |
| 5 | Break the network | A request that fails or never answers gives a message, and the user can try again without losing the typed text (password may be cleared) |
| 6 | Put the mouse away | Every control can be reached with Tab, focus is visible, Enter/Space works |
| 7 | Read every promise | Each sentence or control on the page has code behind it (links, "remember me", "forgot password", "secure") |

A check that does not apply is marked N/A, not PASS. Mixed results are written in full. One result file per app.
