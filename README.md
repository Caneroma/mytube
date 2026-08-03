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
| / | Homepage - all videos, latest first |
| /search?q=... | Search results |
| /watch/[id] | Video player page |
| /channel/[id] | Channel page |
| /liked | Liked videos (auth required) |
| /watch-later | Watch later list (auth required) |
| /history | Watch history (auth required) |

---

## API Endpoints

| Method | Route | Description |
|---|---|---|
| POST | /api/auth/register | Register/upsert user |
| GET | /api/auth/me | Get current user |
| PUT | /api/auth/me/channel | Update channel info |
| GET | /api/videos | All videos (latest first) |
| GET | /api/videos/:id | Single video |
| POST | /api/videos | Upload video |
| GET | /api/videos/channel/:userId | Videos by channel |
| GET | /api/videos/search?q= | Search videos |
| DELETE | /api/videos/:id | Delete video |
| POST | /api/likes/:videoId | Toggle like |
| GET | /api/likes/user/:userId | Get liked videos |
| POST | /api/watchlater/:videoId | Toggle watch later |
| GET | /api/watchlater/user/:userId | Get watch later |
| POST | /api/history/:videoId | Add to history |
| GET | /api/history/user/:userId | Get watch history |
| DELETE | /api/history | Clear history |
| GET | /api/comments/:videoId | Get comments |
| POST | /api/comments/:videoId | Post comment |
| PUT | /api/comments/:commentId | Edit comment |
| DELETE | /api/comments/:commentId | Delete comment |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15, React 19, TailwindCSS v4 |
| Backend | Express.js 4 |
| Database | Supabase (PostgreSQL) |
| Auth | Firebase Authentication |
| Video Storage | Local filesystem (multer) |
| Video Player | ReactPlayer |
