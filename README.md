# SapiensCampus

**Discover yourself. Find your people.**

Monorepo for the SapiensCampus interest-discovery experience:

| App | Stack | Role |
|---|---|---|
| `web/` | Vite + React | Student quiz and 4-week mentorship program |
| `admin/` | Vite + React + Google Sign-In | Manage programs, tribes, students and the quiz (`sapienscampus.in@gmail.com`) |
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
| `admins/{email}` | Admin console allowlist, with `role`: `admin` or `superadmin` |
| `programs/{id}` | A 4-week mentorship program: title, start and end date. Cloud Functions only. |
| `tribes/{id}` | One role's batch inside a program: the program's title and dates (copied here), seats, an open-to-students flag (`signupOpen`), mentors, weekly goal, pass criteria and learning items. Cloud Functions only. |
| `enrollments/{tribeId_uid}` | One student's application to a program and place in a tribe (a tribe added later takes the id `programId_roleId`, so waiting applications join it): path, reason, status and the proof sent for each weekly goal. Cloud Functions only. |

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

## Admin roles

| Role | Who | Can |
|---|---|---|
| `superadmin` | `sapienscampus@gmail.com` (hardcoded in Cloud Functions), or `role: "superadmin"` | Everything |
| `admin` | Any other `admins/{email}` document | View and edit, except: no delete, no new programs, no new invite codes. On invite codes only the limit can change |

A superadmin switches a signed-up user between Admin and Member on the Users page. For someone who has not signed up, or to make another superadmin, create the Firestore document `admins/{email}` (lowercase email) with the field `role`.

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
- `GET /api/me/program`, `POST /api/me/program/apply`, `POST /api/me/program/:tribeId/goals/:week` (link) and `.../file` (PDF or image, 10 MB) — mentorship program. Students apply to the soonest program that hasn't started, under their chosen role; no tribe is needed to apply. Approved students get the four weeks once their role's tribe is open to students. Files need Cloud Storage enabled; they are stored under `submissions/{uid}/`.
- `GET /api/me/mentor`, `POST /api/me/mentor/:tribeId/:uid/goals/:week` (weeks 3 and 4) and `.../file` — mentor page at `/#/mentor`. Open to a verified sign-in email listed as a tribe mentor, and only for students assigned to that email.
- `POST /api/me/program/:tribeId/certificate` (`name`, `address`) — a student whose week 4 goal is approved confirms the certificate name and delivery address
- `GET /api/certificates/:id` — public check. The certificate page at `/#/verify/:id` is also the printable copy.
- The campus WhatsApp link (`quizMeta/config.whatsappUrl`) is private: only `GET /api/me/program` returns it, to students marked as admitted to campus.
- `POST /api/waitlist` — legacy `{ email, consent, company?, answers?, scores? }`  

## Admin API (Bearer Firebase ID token)

- `GET /api/admin/me` — signed-in email and role. `DELETE` routes, question batch delete, and creating programs or invite codes need a superadmin
- `GET|POST /api/admin/questions`
- `PUT|DELETE /api/admin/questions/:id`
- `GET /api/admin/questions/export`
- `POST /api/admin/questions/import`
- `GET|POST /api/admin/invites`, `PUT|DELETE /api/admin/invites/:code`
- `GET|POST /api/admin/colleges`, `PUT /api/admin/colleges/:id`
- `POST /api/admin/departments`, `PUT /api/admin/departments/:id`
- `GET|PUT /api/admin/campus`
- `GET|POST /api/admin/programs`, `PUT /api/admin/programs/:id` — new dates or title apply to the program's tribes; the list also counts applications waiting per program and goals to review per tribe
- `POST /api/admin/programs/:id/tribes` (one per role; `adopt` moves in a tribe made before programs), `PUT /api/admin/tribes/:id` — a tribe opens to students only with 4 complete weeks and at least 1 seat
- `GET /api/admin/tribes/:id/applications`, `POST /api/admin/tribes/:id/applications/:uid` (`approved` or `declined`)
- `POST /api/admin/tribes/:id/applications/:uid/goals/:week` (`approved` or `changes` with a comment, plus the `revision` reviewed) and `GET .../file` — review a goal, download its file
- `GET /api/admin/programs/:id/applications` — everyone who applied to the program; approving works before the role has a tribe
- `POST /api/admin/tribes/:id/shortlist` — after the week 2 deadline and with no week 1–2 goals waiting: gives qualifiers the mentor weeks, closes the tribe to new students, declines waiting applications. `POST .../shortlist/:uid` adds one student later
- `POST /api/admin/tribes/:id/assign` (spread unassigned students evenly across mentors), `POST /api/admin/tribes/:id/applications/:uid/mentor` (set or clear one)
- `POST /api/admin/tribes/:id/applications/:uid/recognition` — `certificate` (`issue`, `revoke`, `restore`), `goodiesSent`, `admitted`. CSV export and WhatsApp-ready messages are built in the admin page.
- `GET /api/admin/users` — paginated directory with scores and join dates
- `GET /api/admin/users/:uid` — full student profile
- `POST /api/admin/users/:uid/access` (`admin` or `member`) — superadmin only
