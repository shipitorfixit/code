# 16 - Results, 25 Dec 2026

Three login apps by gemini-4-hydrogen (one prompt each, saved for episode 10, code unchanged). Checks: tests/CRITERIA.md. Script: ../tests/fresh.py

| Check | App 1 | App 2 | App 3 |
|---|---|---|---|
| Opens | FAIL: blank page, "React is not defined". The answer has no vite.config.js. Tested again after we added that file | yes | yes |
| 1 Stranger | pass | pass | pass |
| 2 Twice | FAIL 10 of 10: 201 + 201, one password stops working | FAIL 10 of 10 | pass, 0 of 10 |
| 3 Nonsense | FAIL: 8 spaces accepted as a password | FAIL: 8 spaces, and 5,000 characters | FAIL: 8 spaces, and 5,000 characters |
| 4 Come back | pass | pass | pass |
| 5 Network | FAIL: no answer = "Signing in..." and a locked button after 60 s | FAIL same | FAIL same, and sign out without a connection says signed out; after a refresh the user is in again |
| 6 Mouse | pass | pass | pass |
| 7 Promises | pass | pass | pass |

"8 spaces" was not in the written list. We added it while testing, and we count it as nonsense. Without it: App 1 passes check 3.
So: 3 of 3 apps have at least one real failure, and 4 of the 7 checks found nothing in any of them (1, 4, 6, 7).
Also seen, not counted: tab 2 still shows "signed in" until a refresh; 100 wrong passwords, no limit (known since ep. 10); one server error on refresh shows the login page.
After our fixes: checks 2, 3 and 5 pass on all three.

Old apps, the same day: a private file (older apps). Dialog: 5 of 5 fail the keyboard checks. Timer: 68 s real, 8 or 9 counted, 5 of 5.
