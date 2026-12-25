# React habits: 25 AI answers, 15 tests

Code and results for the video "I Tested 25 AI React Components. Same 2 Bugs, Every Time." on Ship It or Fix It.

- `fixed/`: `Modal.jsx` and `CountdownTimer.jsx`, our versions. Copy them into a React project.
- `prompts.json`: the exact prompts. Model: gemini-4-hydrogen, Google AI Studio, thinking High, 25 December 2026.
- `answers/`: all 45 answers, unchanged. `first` (25), `with-specific-line` (10), `with-one-sentence` (10).
- `tests/`: the tests. `CRITERIA.md` explains every check, and which ones were added later.
- `results/`: what every answer did.

## Run the tests

You need Node 20+, Python 3.10+ and Google Chrome.

    cd tests
    npm install
    pip install playwright
    node build.mjs ../answers/first
    python3 test.py - my-results

Results are written to `tests/my-results.json`. Try `../fixed` or another folder in `answers/` too.
`python3 sleep.py timer-1 timer-2` pauses Chrome for 60 seconds, like a closed laptop (Linux and macOS).

## Results

| Test | First answers | With the extra sentence | Fixed |
| --- | --- | --- | --- |
| 11 everyday checks | 5 of 5 each | - | - |
| Timer is right after a pause | 0 of 5 | 5 of 5 | yes |
| Focus moves into the dialog | 0 of 5 | 5 of 5 | yes |
| Focus never reaches the page behind | 0 of 5 | 5 of 5 | yes |
| Focus goes back to the button | 0 of 5 | 5 of 5 | yes |
| Escape closes the dialog | 5 of 5 | 4 of 5 | yes |

Found later: 3 of 5 profile forms lose typed text when the app loads the same user again. All 5 first dialogs close when the mouse is pressed inside and released outside.
