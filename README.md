# Schmooze: Dating, Memes & Hangouts

Schmooze Hangouts extends Schmooze's meme-based dating identity into social activity discovery, group meetups, and optional platonic companionship.

## Architecture

- **Backend (`server/`)**: Node.js + Express REST API on port `4000`, backed by a transactional JSON relational store (`server/data/schmooze.json`) with mutex-guarded capacity enforcement.
- **Frontend (`client/`)**: React 18 + Vite + Tailwind CSS + Lucide Icons mobile-first web app on port `5173` (proxying `/api` to `http://127.0.0.1:4000`).

## Running the Application

1. **Start the Backend API**
   ```bash
   cd server
   npm start
   ```

2. **Start the Frontend App** (in a second terminal)
   ```bash
   cd client
   npm run dev
   ```

3. Open `http://localhost:5173` in your browser. Use the persona switcher in the top-right header to test multi-user flows (e.g., sending invites as Alex Chen and accepting as Maya Lin).

## Running Tests

```bash
cd server
npm test
```
