# 10: One sentence, or a big plan? The AI's login servers

Files for the video "I Added One Sentence. The AI's Login Got Safer." on the YouTube channel Ship It or Fix It.

Gemini 4 Hydrogen (`gemini-4-hydrogen`) in Google AI Studio wrote all 18 servers on 25 December 2026. We changed nothing in them. **Most of them have a security hole. We leave it in, so that you can see it. Don't use them for a real login.** Passing our 8 checks does not make a login safe.

## Results: runs that failed a check

| Way | Folders | Clock leak | Double signup | 100 guesses | Long password |
| --- | --- | --- | --- | --- | --- |
| A: one prompt | `A1` to `A3` | 3 of 3 | 2 of 3 | 3 of 3 | 0 of 3 |
| C: one prompt and one sentence | `C1` to `C3` | 0 of 3 | 3 of 3 | 0 of 3 | 0 of 3 |
| B: a big plan | `B1` to `B3`, `-plan` | 0 of 3 | 3 of 3 | 0 of 3 | 1 of 3 |
| B after "check your own server" | `B1` to `B3`, `-plan-checked` | 0 of 3 | 1 of 3 | 0 of 3 | 0 of 3 |
| D: C after "check your own server" | `D1` to `D3` | 0 of 3 | 2 of 3 | 0 of 3 | 0 of 3 |
| E: B3, D2 and D3 after we told the AI what we saw | `E1` to `E3` | 0 of 3 | 0 of 3 | 0 of 3 | 0 of 3 |

The other four checks (sign out, weak password, normal use, session cookie) passed everywhere. One model, one day, three runs for each way: this shows what happened here, not what every AI does.

## Files

- `servers/`: the 18 servers. `A2` and `C1` came with npm commands only, so we ran those commands and added the `package.json` that they made (`D1` is the same chat as `C1`). If a later answer had no `package.json`, the one from the same chat is used
- `MESSAGES.md`: every message that we sent
- `test/`: the checks, written before each way was run, and the two scripts
- `results.json`: pass or fail for each server

We put this folder together on 31 December 2026 from the saved chats and ran every check again in Node 22. The table is the same as on 25 December. The times in milliseconds are different on each computer.

## Run it

Port 5000 must be free.

```
cd servers/A1-one-prompt
npm install
cd ..
node ../test/check.mjs A1-one-prompt
```

Claude helped make the video and the tests. Not affiliated with Google.
