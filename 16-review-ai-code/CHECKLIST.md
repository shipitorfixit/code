# 7 checks before AI code goes live

Run them by hand, on your own app only. You do not need to read the code first.

**0. Does it open?** New folder, only the files from the answer, the exact commands. No white page, no red error in the console.

| # | Check | Do this | It fails when | A real bug it caught |
|---|---|---|---|---|
| 1 | **Be a stranger** | Private window, no login. Open every page. Call every API route. Sign out, then use the old session | You see somebody's data | A support inbox with names, emails and an address, open to everybody |
| 2 | **Do it twice** | Press the same button in two tabs. Send the same request twice at the same moment | You get two things, or none | Save in two tabs deleted the job. One email got two accounts |
| 3 | **Send nonsense** | 0, -5, abc, a million, only spaces, a very long text. Send it to the server, not only through the page | The server says yes, or shows a crash | An order for 0 headphones became an order for 1. Eight spaces were a valid password |
| 4 | **Leave and come back** | Back. Refresh. A second tab. Close the laptop for a minute | You lose your place, your data or the time | Back left the whole store. A timer counted 9 of 68 seconds |
| 5 | **Break the network** | Offline or slow in the developer tools, right after you press the button | No message, a locked button, or a message that is not true | "Signed out", but the session was still open. One lost answer made two orders |
| 6 | **Put the mouse away** | Only Tab, Enter, Space and Escape. Watch where the focus goes | You can't reach a button, or you land behind a dialog | One Tab moved to a button behind an open dialog |
| 7 | **Read every promise** | Read each sentence on the page. Ask: where is the code for this? | There is no code | "A receipt was sent to your email." Nothing sends email |

## What this list does not do

It is not a security review. It does not check how many times somebody can guess a password, timing, file uploads, payments or old packages. Our three test apps passed the list after the fixes, and they still accept 100 wrong passwords.
