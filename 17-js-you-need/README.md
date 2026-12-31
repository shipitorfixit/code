# 17: Seven JavaScript surprises

Files for the video "Good Email. Bad Email. Same Email. 7 JavaScript Surprises." on the YouTube channel Ship It or Fix It.

Each file shows the problem ("before") and the fix ("after"). We wrote this code for the video, and Claude, an AI, helped. It does not come from the AI answers that the video talks about.

| File | Before | After the fix |
| --- | --- | --- |
| `1-empty-box.mjs` | An empty price is 0 | Refused |
| `2-cheapest-shop.mjs` | 10.00 is cheaper than 9.50 | Shop B, 9.50 |
| `3-same-email.mjs` | true, false, true, false | true, four times |
| `4-missing-word.mjs` | The catch does not run | "Please try again" |
| `5-three-emails.mjs` | We only see that email 2 failed. 1 and 3 finish later | One result for each email |
| `6-the-copy.mjs` | The date is text, the note is gone, the tags are empty, the total is null | All four are kept |
| `7-in-the-cart.mjs` | false | true |

## Run it

You need Node 22. No install.

```
node 1-empty-box.mjs
```

The video shows the run of 25 December 2026. These files are the same seven tests in an easier form, written and run on 31 December 2026 in Node 22, with the same results.
