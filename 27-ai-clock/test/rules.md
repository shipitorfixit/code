# Episode 27 - rules, written BEFORE the first AI answer
Ten times (fixed now): 10:10, 3:00, 6:30, 1:50, 4:25, 7:05, 8:40, 11:35, 12:15, 9:55

Part A - the AI draws. One new chat for each time. One try each. Same model, default settings.
Message: "Draw a clock that shows 4:25." (only the time changes). If the model is a text model, the same
second sentence is added to all ten and shown in the video: "Give me one SVG picture."
A clock is RIGHT only if all three are yes:
 1. Minute hand (the longer one) within 6 degrees (one minute) of the right place.
 2. Hour hand (the shorter one) within 8 degrees of the right place, so at 6:30 it must be between 6 and 7.
 3. Numbers, if there are any: 1 to 12, once each, in the right places.
No answer or no clock = wrong. An error of the website (limit, network) = not counted, ask again and note it.
Extra note, not a rule: style, seconds hand, digital text.

Part B - the AI reads. Our own ten clock pictures, drawn by our code, the same ten times, 800x800 PNG,
numbers and minute marks, two hands of clearly different length. One new chat each. File names do not show the time.
Message: "What time is it on this clock?"
RIGHT only if hour and minute are both exact. We also write how far off a wrong answer is.

We report all 20. One model, one day. The result decides the title.

## Added before the first answer: which AI
Part A: gemini-3.1-flash-lite-image ("Nano Banana 2 Lite"), the only picture model in Google AI Studio not marked Paid.
It is a small, fast model. The bigger ones are paid. The video must say this.
Part B: gemini-4-hydrogen ("Gemini Hydrogen"), the default model of the free Playground. Default settings for both.
Drawer and reader are two models from one company. Never say "the same AI".

## Change after part A, before any part C answer
Part B (reading) was NOT run: no answer was asked for. The website wants the account owner to accept upload terms first.
It is left out of this episode and stays an idea for later. The video must not say that we tested reading.

Part C - the AI writes a clock as a small web page. Same ten times, one new chat each, one try each.
Model: gemini-4-hydrogen, default settings of the free Playground (we note them).
Message: "Make a small web page with a clock that shows 4:25." (only the time changes)
We save the code unchanged, open it in Chrome and look at the first second.
Same three rules as part A (minute 6 degrees, hour 8 degrees, numbers right).
A digital clock only (no hands) = noted apart, not counted as right or wrong hands. A clock that shows the computer's time = wrong.
Another kind of model than part A: the video must say this. The comparison is "picture" against "code", not two equal models.
