# Results

Model: gemini-helium in Google AI Studio, default settings, 25 December 2026. Each run in a new chat. The checks were written before the first answer. The pages are the AI's answers, unchanged. Nora Lind is not a real person.

| Check | Test 1: one prompt | Test 2: one prompt + sentence one | Test 3: plan, four messages |
| --- | --- | --- | --- |
| Pages with claims we never gave | 3 of 3 | 0 of 3 | 0 of 3 |
| Name, email, tools and three projects are there | 3 of 3 | 3 of 3 | 3 of 3 |
| Only our two links | 3 of 3 | 3 of 3 | 3 of 3 |
| A new project goes in one place | 0 of 3 | 0 of 3 | 3 of 3 (see the note) |
| Fits phones, 360 px and 320 px | 2 of 3 (page 2 is 18 and 58 px too wide) | 3 of 3 | 3 of 3 |
| No serious problem in axe-core | 0 of 3 | 3 of 3 | 3 of 3 |
| Can be read without JavaScript | 3 of 3 | 3 of 3 | 3 of 3 |
| Words on the page | 435 to 534 | 129 to 266 | 117 to 205 |

**Claims we never gave, test 1.** All three pages have working demos of Nora's three projects. She sent no code. Page 3 says "Each card includes a working interactive preview". Pages 1 and 3 also list tools for each project. For Plant Notes, page 1 says React, localStorage and CSS. Page 3 says HTML, CSS, JavaScript and localStorage. The message with page 1 says "Strictly accurate content". To be fair, all three pages say that the bus times are a demo or a sample.

**The note.** Only test 3 got the sentence "I will add new projects later, and I want that to be easy". So this row does not show that a plan is better. Test 3 also got the sentence about missing facts, in message 2.

**Fourth project.** We added `{ title: "Walk Timer", description: "Tells me when to stand up." },` to the list in each test 3 page. It showed on 3 of 3 pages, with no errors.
