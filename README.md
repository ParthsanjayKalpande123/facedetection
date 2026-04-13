# Interview Stress Detector (Production-Ready Starter)

Full-stack web app with:
- User login/register with encrypted password storage in MongoDB
- Role-based admin dashboard
- Camera-based stress session capture and confidence logging
- Session history for users + platform metrics for admins
- Security middleware (helmet, rate-limit, input sanitize, JWT auth)

## Tech Stack
- Frontend: React + Vite + React Router + Axios
- Backend: Node.js + Express + MongoDB (Mongoose)

## Folder Structure
- `client` - React frontend
- `server` - API + auth + DB models

## 1) Backend Setup
```bash
cd server
cp .env.example .env
```

Set values in `.env`:
- `MONGO_URI`
- `JWT_SECRET` (long random string)
- `CLIENT_URL` (frontend URL)
- optional: `ADMIN_REGISTRATION_SECRET`

Run backend:
```bash
npm install
npm run dev
```

## 2) Frontend Setup
```bash
cd client
cp .env.example .env
npm install
npm run dev
```

## Auth + Roles
- `/auth/register` creates normal users
- Send `adminSecret` in register payload to create admin (must match `ADMIN_REGISTRATION_SECRET`)
- Admin-only route: `/api/admin/dashboard`

## Security Controls Included
- Password hashing with `bcryptjs` (12 salt rounds)
- JWT-based protected APIs
- CORS restricted by `CLIENT_URL`
- Rate limiting
- Helmet headers
- Mongo sanitize + HPP
- Request body size limits

## Camera + Session Guidelines
- Use good front lighting
- Keep face centered and stable
- Avoid background distractions
- Keep internet online for immediate session save
- If offline, run detection and retry saving once online

## Failure and End Conditions Handled
- Camera permission denied -> clear status shown
- Network offline -> warning + retriable save
- API/server failure -> non-crashing error message
- Component/page close -> camera tracks are stopped cleanly
- Empty timeline -> no invalid save call

## Important Accuracy Note
Current web detector engine uses lightweight frame-motion/brightness heuristics for real-time browser compatibility.
For medical-grade or interview-grade accuracy, integrate a proper landmark model (MediaPipe Face Mesh / TensorFlow face landmarks) and recalibration logic like your Python pipeline.

## Production Hardening Next Steps
- Add refresh token rotation + HTTP-only secure cookies
- Add CSRF protection
- Add audit logs and SIEM hooks
- Add server-side validation with Zod/Joi
- Add Redis rate-limit store for horizontal scale
- Add CI tests (unit + API + E2E)
