# 02 - AI online store, fixed version

The same store with the five bugs from the video fixed. Look for `FIX 1` to `FIX 5` in `frontend/src/App.jsx` and `backend/server.js`.

    cd backend && npm install && npm start
    cd frontend && npm install && npm run dev

Use two terminals, then open http://localhost:5173

Still a demo: orders are kept in memory, there is no stock count and no payment. Do not use it as a real store.

The product photos load from Unsplash, as in the AI's version.

macOS: if port 5000 is busy, turn off AirPlay Receiver in System Settings.
