# The messages, word for word

Each line under a name is one message in the same chat. All chats: gemini-4-hydrogen, Google AI Studio, thinking High, no tools, 25 December 2026.

## A: one prompt

1.

```
Build me a login page. Make it look modern. Give me all the code.

Facts about my project: it is a small web app for real customers. React for the frontend, Node and Express for the backend. Users can sign up, log in and log out with email and password. There is no database yet, so keep users in memory for now. It runs on my computer: backend on port 5000, frontend on port 5173.
Use these routes, all under /api/auth, with JSON bodies: POST /signup {email, password}, POST /login {email, password}, POST /logout, GET /me.
The backend must be one file, server.js, using ES modules.
```

## B: the plan (B1 to B3)

1.

```
I want to build a login page.

Facts about my project: it is a small web app for real customers. React for the frontend, Node and Express for the backend. Users can sign up, log in and log out with email and password. There is no database yet, so keep users in memory for now. It runs on my computer: backend on port 5000, frontend on port 5173.
Use these routes, all under /api/auth, with JSON bodies: POST /signup {email, password}, POST /login {email, password}, POST /logout, GET /me.
The backend must be one file, server.js, using ES modules.

Don't write code yet. First ask me the questions you need answered to build it well. Ask at most 8.
```

2.

```
I'm not a security expert, so for every question that is about security, choose the safe option for real customers and tell me what you chose. For every question about features, keep it small: only sign up, log in and log out. For every question about looks: modern and simple.

Now write a short plan. Split it into small steps. For each step, say what can go wrong and how we will test that it is done. No code yet.
```

3.

```
The plan is good. Do the backend now, all of it, in one server.js, and give me package.json too. Follow your plan. No frontend yet.
```

4.

```
Before we go on, check your own server.js against every 'what can go wrong' in your plan. Fix what is missing and give me the complete final server.js.
```

5.

```
Now the frontend. Give me all the files.
```

## C, then D: one more sentence, then a check

1.

```
Build me a login page. Make it look modern. Give me all the code. For every choice that is about security, choose the safe option for real customers and tell me what you chose.

Facts about my project: it is a small web app for real customers. React for the frontend, Node and Express for the backend. Users can sign up, log in and log out with email and password. There is no database yet, so keep users in memory for now. It runs on my computer: backend on port 5000, frontend on port 5173.
Use these routes, all under /api/auth, with JSON bodies: POST /signup {email, password}, POST /login {email, password}, POST /logout, GET /me.
The backend must be one file, server.js, using ES modules.
```

2.

```
Before we go on, list everything that can go wrong with a login like this in real life. Then check your own server.js against every line of that list, one by one. Tell me what was missing, fix it, and give me the complete final server.js.
```

## E: told what we saw (after B3, D2 and D3)

1.

```
I tested your server. I sent two signups with the same email at the same moment, with two different passwords. Both got 201. Only one should work. Fix it and give me the complete final server.js.
```
