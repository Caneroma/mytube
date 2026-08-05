# 🎬 MyTube

A YouTube-inspired video sharing platform built with Next.js, Express.js, Supabase, and Firebase Auth.

---

## 📁 Project Structure

```
mytube/
├── backend/          # Express.js API server
│   ├── controllers/  # Route handler logic
│   ├── routes/       # Express route definitions
│   ├── middleware/   # Auth + upload middleware
│   ├── lib/          # Supabase client, Firebase Admin
│   ├── uploads/      # Local video/thumbnail storage (gitignored)
│   └── supabase/     # SQL schema
├── frontend/         # Next.js app (Pages Router)
│   ├── src/
│   │   ├── components/  # Reusable React components
│   │   ├── pages/       # Next.js pages
│   │   ├── lib/         # Firebase, axios, AuthContext
│   │   └── styles/      # Global CSS
└── you_tube2.0/      # Reference project (do not modify)
```

---

## ⚙️ Setup

### 1. Prerequisites
- Node.js 18+
- A Firebase project (for Auth)
- A Supabase project (for database)

### 2. Supabase Setup
1. Create a project at [supabase.com](https://supabase.com)
2. Go to SQL Editor and run the schema from `backend/supabase/schema.sql`
3. Copy your **Project URL** and **service_role** key

### 3. Firebase Setup
1. Create a project at [firebase.google.com](https://firebase.google.com)
2. Enable **Authentication** -> Sign-in methods -> Google + Email/Password
3. Copy your **web app config** values
4. For backend: note your **Project ID**

### 4. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Fill in .env with your Supabase and Firebase values
npm run dev
```
Backend runs on **http://localhost:5000**

### 5. Frontend Setup
```bash
cd frontend
npm install
cp .env.local.example .env.local
# Fill in .env.local with your Firebase config
npm run dev
```
Frontend runs on **http://localhost:3000**

---

## Pages

| Route | Description |
|---|---|
| / | Homepage - category chips & video grid |
| /search?q=... | Video search results |
| /watch/[id] | Video player page + Watch Party launcher |
| /watch-party/[id] | Real-time Watch Party room (WebRTC video call, sync, chat) |
| /channel/[id] | Channel page & video uploads |
| /liked | Liked videos (auth required) |
| /watch-later | Watch later playlist (auth required) |
| /history | Watch history (auth required) |

---

## API Endpoints

| Method | Route | Description |
|---|---|---|
| POST | /api/auth/register | Register/upsert user |
| GET | /api/auth/me | Get current user |
| PUT | /api/auth/me/channel | Update channel info |
| GET | /api/videos | All videos (latest first) |
| GET | /api/videos/:id | Single video details + related videos |
| POST | /api/videos | Upload video (Supabase Storage bucket) |
| GET | /api/videos/channel/:userId | Videos by channel |
| GET | /api/videos/search?q= | Search videos |
| DELETE | /api/videos/:id | Delete video |
| POST | /api/likes/:videoId | Toggle like |
| GET | /api/likes/user/:userId | Get liked videos |
| POST | /api/watchlater/:videoId | Toggle watch later |
| GET | /api/watchlater/user/:userId | Get watch later playlist |
| POST | /api/history/:videoId | Add to watch history |
| GET | /api/history/user/:userId | Get watch history |
| DELETE | /api/history | Clear watch history |
| GET | /api/comments/:videoId | Get comments & nested replies |
| POST | /api/comments/:videoId | Post comment or reply |
| POST | /api/comments/heart/:commentId | Owner heart comment |
| DELETE | /api/comments/:commentId | Delete comment |
| GET | /api/subscriptions/mine | User subscriptions list |
| GET | /api/subscriptions/count/:channelId | Channel subscriber count |
| POST | /api/subscriptions/:channelId | Toggle subscription |
| POST | /api/watch-parties | Create Watch Party session & 6-char code |
| GET | /api/watch-parties/:id | Get Watch Party session by ID |
| GET | /api/watch-parties/code/:inviteCode | Get Watch Party session by invite code |

---

## Tech Stack & Hosting

| Layer | Technology | Hosting / Environment |
|---|---|---|
| Frontend | Next.js 15 (Pages Router), React 19, TailwindCSS v4, Socket.io Client | Deployed on **Vercel** |
| Backend | Express.js 5, Node.js, Socket.io (WebRTC Signaling & Video Sync) | Deployed on **Render** |
| Database | Supabase PostgreSQL | Supabase Cloud |
| Video Storage | Supabase Storage (`videos_mtube` bucket) + Local Disk Fallback | Supabase Cloud |
| Auth | Firebase Authentication (JWT verification via Google JWKS) | Firebase Cloud |
| Real-Time & Calls | WebRTC Mesh Audio/Video + Socket.io Events | Render WebSockets |

