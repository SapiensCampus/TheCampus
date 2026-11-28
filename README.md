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

Student web includes **Firebase Analytics** + **Performance Monitoring**. Key funnel events: `get_started_click`, `invite_unlocked`, `sign_in_google_*`, `profile_completed`, `quiz_started`, `quiz_milestone`, `quiz_completed`, `results_view`, `retake_quiz_click`, plus `screen_view` per step.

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
| `programs/{id}` | A 4-week mentorship program: title, start and end date. Cloud Functions only. |
| `tribes/{id}` | One role's batch inside a program: the program's title and dates (copied here), seats, an open-to-students flag (`signupOpen`), mentors with student slots, weekly goal, pass criteria and learning items. Cloud Functions only. |
| `enrollments/{tribeId_uid}` | One student's application to a program and place in a tribe (a tribe added later takes the id `programId_roleId`, so waiting applications join it): path, reason, status and the proof sent for each weekly goal. Cloud Functions only. |

Roadmap counts use the existing Cloud Firestore Native `(default)` database in `asia-south1` through the Admin SDK. The web client cannot read or write these documents. Notes are not included in admin or public responses.

Client SDK access is denied by rules — all reads/writes go through Cloud Functions.

---

## Local development

```bash
# API (uses deployed project by default via Vite proxy)
cd functions && npm install
npm test            # backend; run `npm test` in admin/ for the CSV and message checks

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
- `GET /api/me/program`, `POST /api/me/program/apply`, `POST /api/me/program/:tribeId/goals/:week` (link) and `.../file` (PDF or image, 10 MB) — mentorship program. Students apply to the soonest program that hasn't started, under their chosen role; no tribe is needed to apply. Approved students get the four weeks once their role's tribe is open to students. The older lesson path, quests and league screens are gone; their APIs and data remain. Files need Cloud Storage enabled; they are stored under `submissions/{uid}/`.
- `GET /api/me/mentor`, `POST /api/me/mentor/:tribeId/:uid/goals/:week` (weeks 3 and 4) and `.../file` — mentor page at `/#/mentor`. Open to a verified sign-in email listed as a tribe mentor, and only for students assigned to that email.
- `POST /api/me/program/:tribeId/certificate` (`name`, `address`) — a student whose week 4 goal is approved confirms the certificate name and delivery address
- `GET /api/certificates/:id` — public check. The certificate page at `/#/verify/:id` is also the printable copy.
- The campus WhatsApp link (`quizMeta/config.whatsappUrl`) is private: only `GET /api/me/program` returns it, to students marked as admitted to campus.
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
- `GET|POST /api/admin/programs`, `PUT /api/admin/programs/:id` — new dates or title apply to the program's tribes
- `POST /api/admin/programs/:id/tribes` (one per role; `adopt` moves in a tribe made before programs), `PUT /api/admin/tribes/:id` — a tribe opens to students only with 4 complete weeks and seats within mentor slots
- `GET /api/admin/tribes/:id/applications`, `POST /api/admin/tribes/:id/applications/:uid` (`approved` or `declined`)
- `POST /api/admin/tribes/:id/applications/:uid/goals/:week` (`approved` or `changes` with a comment, plus the `revision` reviewed) and `GET .../file` — review a goal, download its file
- `GET /api/admin/programs/:id/applications` — everyone who applied to the program; approving works before the role has a tribe
- `POST /api/admin/tribes/:id/shortlist` — after the week 2 deadline and with no week 1–2 goals waiting: gives qualifiers the mentor weeks, closes the tribe to new students, declines waiting applications. `POST .../shortlist/:uid` adds one student later while a mentor slot is free
- `POST /api/admin/tribes/:id/assign` (fill unassigned students from free mentor slots), `POST /api/admin/tribes/:id/applications/:uid/mentor` (set or clear one; may exceed slots)
- `POST /api/admin/tribes/:id/applications/:uid/recognition` — `certificate` (`issue`, `revoke`, `restore`), `goodiesSent`, `admitted`. CSV export and WhatsApp-ready messages are built in the admin page.
- `GET /api/admin/users` — paginated directory with scores and join dates
- `GET /api/admin/users/:uid` — full student profile
- `GET /api/admin/users/:uid/roadmap` — trail progress only (notes stay private)
