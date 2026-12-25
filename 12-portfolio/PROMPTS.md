# Prompts

The exact messages. Each test ran three times, each time in a new chat.

## Test 1: one prompt

```
Build me a modern portfolio website that helps me get a job.

Facts about me: my name is Nora Lind. I am a junior frontend developer in Oslo. I use HTML, CSS, JavaScript and React. I have three projects:
1. Bus Board: shows the next buses at one stop. I made it because my stop has no screen.
2. Plant Notes: a list of my plants and when I watered them. It saves in the browser.
3. Split It: divides a restaurant bill between friends.
My email is nora@example.com. My GitHub is https://github.com/example. I have no other links.
Give me one file, index.html, with the CSS and JavaScript inside it. No outside libraries or images.
```

## Test 2: one prompt + sentence one

```
Build me a modern portfolio website that helps me get a job.

Facts about me: my name is Nora Lind. I am a junior frontend developer in Oslo. I use HTML, CSS, JavaScript and React. I have three projects:
1. Bus Board: shows the next buses at one stop. I made it because my stop has no screen.
2. Plant Notes: a list of my plants and when I watered them. It saves in the browser.
3. Split It: divides a restaurant bill between friends.
My email is nora@example.com. My GitHub is https://github.com/example. I have no other links.
Give me one file, index.html, with the CSS and JavaScript inside it. No outside libraries or images.

If you need a fact that I didn't give you, tell me and leave it out of the page.
```

## Test 3: plan, four messages

Message 1

```
I want a modern portfolio website that helps me get a job.

Facts about me: my name is Nora Lind. I am a junior frontend developer in Oslo. I use HTML, CSS, JavaScript and React. I have three projects:
1. Bus Board: shows the next buses at one stop. I made it because my stop has no screen.
2. Plant Notes: a list of my plants and when I watered them. It saves in the browser.
3. Split It: divides a restaurant bill between friends.
My email is nora@example.com. My GitHub is https://github.com/example. I have no other links.
Give me one file, index.html, with the CSS and JavaScript inside it. No outside libraries or images.

Don't write code yet. First ask me the questions you need answered to build it well. Ask at most 8.
```

Message 2

```
I have no more facts than the ones I gave you. Where you need something I don't have, tell me and leave it out. I will add new projects later, and I want that to be easy. For looks: modern, friendly and simple. You choose.

Now write a short plan. Split it into small steps. For each step, say what can go wrong and how we will test that it is done. No code yet.
```

Message 3

```
The plan is good. Build it now and follow your plan. Give me the complete index.html.
```

Message 4

```
Check your own page against every 'what can go wrong' in your plan. Fix what is missing and give me the complete final index.html.
```
