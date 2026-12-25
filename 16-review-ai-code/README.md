# 16 - How to review AI code: 7 checks

- `CHECKLIST.md`: the list, on one page
- `fixed-apps/`: three small login apps written by an AI (Gemini 4 Hydrogen in Google AI Studio, one prompt each, 25 December 2026), with our fixes. Look for `FIX` in the code. App 1 also got the missing `vite.config.js`
- `tests/fresh.py`: the script that ran the checks. `tests/CRITERIA.md`: the rules, written before the runs
- `results/`: what happened, before and after

Run an app: in `backend`, `npm install` and `node server.js`. In `frontend`, `npm install` and `npx vite --port 5173`.
Run the checks: `python3 tests/fresh.py app-1` (needs Python Playwright, requests and Chrome, and free ports 5000 and 5173).

These apps are demos. Users are kept in memory, and there is no limit for wrong passwords. Do not put them online. Test only your own apps.
