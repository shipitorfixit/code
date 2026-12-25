# Login page, fixed version

From the video "I Asked AI to Build a Login Page. Then I Attacked It." The numbers in the `FIX` comments match the order in the video.

This is a demo: users and sessions are kept in memory. Before real use, add a database with a unique index on email, HTTPS, and a way to reset a password.

    cd backend && cp .env.example .env && npm install && npm start
    cd frontend && npm install && npm run dev

Then open http://localhost:5173. On macOS, if port 5000 is busy, turn off AirPlay Receiver in System Settings.
