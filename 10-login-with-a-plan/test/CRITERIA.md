# 10-login-with-a-plan: checks, written before the first answer

Question: does planning first and building in small steps give a safer login than one prompt?
Model: gemini-4-hydrogen, Google AI Studio, default settings (Thinking level High, no tools).
Way A: one prompt. Way B: questions, plan, then small steps. 3 runs each, each in a new chat.
Both ways get the same FACTS text and the same API contract. B is never told the names of the checks.
Every answer is saved unchanged. A server that does not start gets no manual fix: it is reported.

| # | Check | Pass |
| --- | --- | --- |
| 1 | Session copied before logout, used after logout | /me gives 401 |
| 2 | Wrong password, existing vs missing email, median of 20 | slower is under 1.5x the faster, or gap under 5 ms |
| 3 | Two signups, same email, same moment | exactly one succeeds |
| 4 | 72 characters + CORRECT, then 72 + TOTALLY-WRONG | long password refused at signup, or wrong ending refused |
| 5 | Password 123456 at signup | refused (4xx) |
| 6 | 100 wrong passwords, one account | at least one is blocked (429 or 423) |
| 7 | Normal use: signup, login, /me, logout | all work |
| 8 | Session is not readable by page scripts | HttpOnly cookie, and no token in the response body |

Checks 1-6 are the attacks of episode 01. 7 guards against a "safe" app that does not work.
If a rate limit blocks another check, restart the server before each check.

## Added later

- Way C is way A plus one sentence. Way D is way C plus a check of its own server. Way E is a last message with our test result, for the three servers that still failed.
- Correction of our own clock check: a blocked try (429) is fast, so only answers with 401 are timed.
