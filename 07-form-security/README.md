# Support form, fixed version

From the video on Ship It or Fix It. You need Node 22 or newer.

Terminal 1:

    cd backend
    npm install
    TEAM_PASSWORD=choose-your-own npm start

Terminal 2:

    cd frontend
    npm install
    npm run dev

Open http://localhost:5173. The team inbox is at http://localhost:5173/inbox.

On Windows PowerShell, set the password first: `$env:TEAM_PASSWORD="choose-your-own"; npm start`

## What changed

Look for `FIX 1` to `FIX 5` in `backend/server.js`.

1. The inbox, the files and the status button need a sign in.
2. Files are checked by their first bytes, get a random name, and open in a sandbox. Only PNG, JPG and PDF.
3. A save finishes completely or does not happen. A broken file shows an error.
4. Five messages in ten minutes for each visitor, and ten sign in tries in fifteen minutes.
5. File names work in any language.

## Before you use it for real

- Use HTTPS and set `NODE_ENV=production`, so the cookie is only sent over HTTPS.
- Give every person their own account. This demo has one team password.
- Behind a proxy, set Express `trust proxy` correctly. Without it, all visitors share one limit.
- Keep uploads on a separate address, and scan them for viruses.
- Use a database when more than one server is running.
