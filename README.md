# SapiensCampus

**Discover yourself. Find your people.**

Monorepo for the SapiensCampus interest-discovery experience:

| App | Stack | Role |
|---|---|---|
| `web/` | Vite + React | Student quiz + waitlist signup |
| `admin/` | Vite + React + Google Sign-In | Manage questions & view waitlist (`sapienscampus.in@gmail.com`) |
| `functions/` | Firebase Functions (Express) | `/api/questions`, `/api/waitlist`, admin APIs |
| `shared/questions.template.json` | JSON | Import/export template for quiz content |

Firebase project: `sapienscampus-97b6a`

- Web hosting: https://sapienscampus-97b6a.web.app  
- Admin hosting: https://sapienscampus-admin.web.app  

Student web includes **Firebase Analytics** + **Performance Monitoring**. Key funnel events: `get_started_click`, `invite_unlocked`, `sign_in_google_*`, `profile_completed`, `quiz_started`, `quiz_milestone`, `quiz_completed`, `results_view`, `whatsapp_join_click`, `retake_quiz_click`, plus `screen_view` per step.

---

## Firestore collections

| Collection | Purpose |
|---|---|
| `questions/{id}` | Quiz prompts (`area`, `title`, `cue`, `icon`, `scene`, `sortOrder`, `active`) |
| `quizMeta/config` | Shared `areas`, `pairs`, `anchors`, `roleMap`, `boosts`, `whatsappUrl`, `version` |
| `inviteCodes/{code}` | Invite codes (`maxLimit`, `consumption`, `active`, `label`) |
| `colleges/{id}` | Independent college names (`name`, `active`) |
| `departments/{id}` | Independent department names (`name`, `active`) |
| `users/{uid}` | Student profiles + discovery answers/scores/roles |
| `waitlist/{id}` | Legacy signup emails + optional answers/scores |
| `admins/{email}` | Allowlisted admin emails |
| `roadmapPrivate/{id}` | Owner enrolment, attempts, notes, and operation ids. Cloud Functions only. |
| `roadmapCounts/{id}` | Anonymous per-version step counts. Cloud Functions only. |
| `publicProfiles/{uid}` | XP, weekly XP, streak, daily quest progress and the league opt-in. Only opted-in students appear in league or search, with name, college, role, XP and streak. Cloud Functions only. |
| `follows/{from}_{to}` | One-way follow between students. Cloud Functions only. |
| `tribes/{id}` | 4-week mentorship batch for one role: dates, seats, signup flag, mentors with student slots, weekly goal, pass criteria and learning items. Cloud Functions only. |
| `enrollments/{tribeId_uid}` | One student's application and place in a tribe: path, reason, status and the proof sent for each weekly goal. Cloud Functions only. |

Roadmap counts use the existing Cloud Firestore Native `(default)` database in `asia-south1` through the Admin SDK. The web client cannot read or write these documents. Notes are not included in admin or public responses.

Client SDK access is denied by rules — all reads/writes go through Cloud Functions.

---

## Local development

```bash
# API (uses deployed project by default via Vite proxy)
cd functions && npm install

# Student app
cd web && npm install && npm run dev

# Admin app
cd admin && npm install && npm run dev
```

Seed questions + admin allowlist (requires Application Default Credentials / `firebase login`):

```bash
cd functions
ADMIN_EMAIL=sapienscampus.in@gmail.com npm run seed
```

Admin uses **Google Sign-In**. The allowlisted account is `sapienscampus.in@gmail.com` (also hardcoded in Cloud Functions). After enabling Google in Auth, make sure `sapienscampus-admin.web.app` and `localhost` are under Authentication → Settings → Authorized domains.

---

## Deploy

```bash
cd web && npm run build
cd ../admin && npm run build
firebase deploy --only firestore,functions,hosting
```

---

## Public API

- `GET /api/questions` — active questions + roleMap/boosts  
- `POST /api/invites/check` — validate invite without consuming  
- `GET /api/colleges` — active colleges + departments  
- `GET /api/colleges/:id/stats` — signed-up count  
- `GET /api/me`, `POST /api/me/profile`, `POST /api/me/discovery` — student Bearer token
- `GET /api/roadmaps` and `GET /api/roadmaps/:roleId` — published trail content
- `GET /api/roadmaps/:roleId/counts` — anonymous per-step counts for one version
- `GET /api/me/roadmap`, `POST /api/me/roadmap/start|switch|checklist|complete|undo|notes|restart` — owner progress and private notes. Trails with `units` unlock per unit: lessons in order, skill units after the Try it unit.
- `GET /api/me/social`, `POST /api/me/social/visibility|chest` — XP, streak, daily quests and the league opt-in (+10 XP a lesson, +20 for the quiz, IST days)
- `GET /api/league?scope=college|campus|friends`, `GET /api/classmates?q=`, `POST /api/follow|unfollow`, `GET /api/users/:uid/public` — weekly league and friends
- `GET /api/admin/roadmaps`, `POST /api/admin/roadmaps/reconcile` — catalog check and count repair, never student notes  
- `GET /api/me/program`, `POST /api/me/program/apply`, `POST /api/me/program/:tribeId/goals/:week` (link) and `.../file` (PDF or image, 10 MB) — mentorship program. Once any tribe has opened signup, the student app shows My Program instead of the lesson path, quests and league. Files need Cloud Storage enabled; they are stored under `submissions/{uid}/`.
- `POST /api/waitlist` — legacy `{ email, consent, company?, answers?, scores? }`  

## Admin API (Bearer Firebase ID token)

- `GET|POST /api/admin/questions`
- `PUT|DELETE /api/admin/questions/:id`
- `GET /api/admin/questions/export`
- `POST /api/admin/questions/import`
- `GET|POST /api/admin/invites`, `PUT|DELETE /api/admin/invites/:code`
- `GET|POST /api/admin/colleges`, `PUT /api/admin/colleges/:id`
- `POST /api/admin/departments`, `PUT /api/admin/departments/:id`
- `GET|PUT /api/admin/campus`
- `GET|POST /api/admin/tribes`, `PUT /api/admin/tribes/:id` — signup opens only with 4 complete weeks, seats within mentor slots, and one open tribe per role
- `GET /api/admin/tribes/:id/applications`, `POST /api/admin/tribes/:id/applications/:uid` (`approved` or `declined`)
- `GET /api/admin/users` — paginated directory with scores and join dates
- `GET /api/admin/users/:uid` — full student profile
- `GET /api/admin/users/:uid/roadmap` — trail progress only (notes stay private)
