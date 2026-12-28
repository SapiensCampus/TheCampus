# SapiensCampus

**Discover yourself. Find your people.**

SapiensCampus is a student-run, inter-college community. This repo holds the student app (public home page, role discovery and a 4-week mentorship), the admin console and the API behind both.

| | URL |
|---|---|
| Student app | https://sapienscampus-97b6a.web.app |
| Admin console | https://sapienscampus-admin.web.app |

Firebase project: `sapienscampus-97b6a` (Hosting, Auth, Firestore, Cloud Functions and Storage in `asia-south1` where a region applies).

---

## Repo layout

```
web/                      Student app (Vite + React, hash routes)
  src/screens/            One file per screen
  src/components/         Shared UI
  src/lib/                session.jsx (sign-in, profile, quiz state), api.js, scoring.js, program.jsx
  public/avatars/         The six role mascots
  Explore/                Static public site, served at /Explore/
  Evelve/                 Older standalone quiz page, served at /Evelve/
admin/                    Admin console (Vite + React)
  src/App.jsx             Sign-in, menu and the list of tabs
  src/*Admin.jsx          One file per tab
  src/Tribe*.jsx          Tribe editor, review, shortlist and finish screens
  src/ui.jsx              Shared window, message, pager and load/save helpers
  public/                 Includes the downloadable question template
functions/                API (Cloud Functions, Express, Node 22)
  index.js                Sign-in checks, error handling, quiz, profile and admin routes
  program/routes.js       Mentorship routes
  program/logic.js        Mentorship rules (pure functions)
  data/                   Default quiz questions, roles and quiz tips
  test/                   Backend tests
firestore.rules           Denies all client access
firebase.json             Hosting, Functions, Firestore and Auth config
.github/workflows/        Deploy on merge, preview on pull request
docs/                     Notes
```

---

## How it works

Both apps call the API under `/api`. Hosting rewrites those calls to the `api` Cloud Function. Browsers never read or write Firestore directly.

The six roles, one per RIASEC interest type:

| Letter | R | I | A | S | E | C |
|---|---|---|---|---|---|---|
| Role | Builders | Hackers | Creators | Connectors | Leaders | Planners |

### Student journey

1. **Home** (`/`): community figures, motto, events and alumni. "Discover yourself" opens `/discover`, which explains ikigai and the six roles. Its buttons lead to sign-in; "take the quiz" makes sign-up end at the quiz instead of the role picker. The landing page shows for everyone, signed in or not; signed-in students get "Go to my campus →" in the hero and "My campus →" in the header, and the About tab brings them back (`/about` redirects to `/`). Right after sign-in, students still go straight to their own page.
2. **Sign in** with Google or email and password, from the **Login** button. A link to `/start/invite` checks an invite code before sign-in.
3. **Profile**, one question per screen: name, college, department, passout year (2027 to 2032) and a 10-digit Indian mobile number. A student without an invite code enters it on the last screen. An invite is used up once per student.
4. **Role**: pick one of the six, or take the optional quiz first.
5. **Quiz**: 30 cards, 5 per interest type, drawn at random. The result suggests the top role, plus a second one when its score is at least 3 and within 3 of the top.
6. **Campus** (`/campus`): the hub after onboarding, with Discover (role), Awards (the voting; self-nominations are closed for 2026, see `NOMINATIONS_OPEN` in `functions/nominations.js` and `web/src/lib/medals.js`) and Programs (`/campus/programs`). `/home` redirects here. **Profile** (`/me`) has the **Invite your friends** card. Each student gets their own code (5 friends by default) and a link `/start/invite?code=XXXXXX` that fills it in; friends who join with it are stored with `invitedBy`. It also lets students edit details and open certificates.

Unfinished quiz progress is kept in the browser. A role can be changed at any time except while an application or tribe place is active.

### Awards voting

A banner on the home page (until voting closes) opens `/vote`. It needs a finished profile, so signed-out visitors go through sign-up and then return to it. Students see the nominees in six categories and get one vote in each category. Each vote button unlocks once that nominee's LinkedIn is opened; this is checked only in the browser, while the times and the limit of one vote per category are enforced by the API.

### Mentorship program

A **program** has a title and dates (at least four weeks). Inside it, each role can have one **tribe** with seats, mentors, and four weeks of goals, pass criteria and learning links.

| Step | Who | What happens |
|---|---|---|
| Create the program | Superadmin | Title, start date, end date, and the public wording: name, one-line pitch and FAQ. The newest program's wording shows on Discover, the quiz result and home (`GET /api/mentorship`); empty fields use the site defaults in `web/src/components/Mentorship.jsx`. A new program starts with the previous one's wording |
| Apply | Student | Up to and including the start date, with a short reason. One active application or place at a time. No tribe is needed yet |
| Approve or decline | Admin | On the program page. Works before the role has a tribe |
| Set up tribes | Admin | Add one per role, or copy an earlier one. Opening it to students needs all four weeks filled in and at least one seat |
| Weeks 1 and 2 | Student, admin | Student sends a link or a file (PDF, PNG, JPG or WEBP, up to 10 MB). Admin approves or asks for changes. Both weeks close at the week 2 deadline (day 8 to 14, default day 12) |
| Shortlist | Admin | After that deadline, with nothing waiting for review. Students with both goals approved get the mentor weeks; the rest continue self-paced. Waiting applications are declined and the tribe closes to new students |
| Mentor weeks | Admin, mentor | Assign mentors by hand or automatically. Mentors review weeks 3 and 4 at `/mentor`, signed in with the email listed on the tribe |
| Finish | Student | Once week 4 is approved: confirm the certificate name (fixed afterwards) and a delivery address |
| Recognition | Admin | Issue, revoke or restore certificates, mark goodies sent, admit to campus, export CSV, send WhatsApp-ready messages |

Anyone can check a certificate at `/verify/:id`; that page is also the printable copy. The campus WhatsApp link is shown only to students marked as admitted.

### Admin console

| Tab | What it does |
|---|---|
| Users | Signed-up students, scores, profiles and **Invited by** (the student whose code they used, or the campus code). Program applications and the CSV export show it too. A superadmin switches Admin and Member access here |
| Questions | Create, edit, delete, import and export the question pack |
| Invites | Two views. **Campus codes**: limits and usage. **Student codes**: each student's own code for friends, with owner, friends joined and limit; any admin can change the limit or switch it off |
| Programs | Programs, applications, tribes, reviews, shortlist and finish |
| Voting | Sapiens Awards voting: opening and closing times, the nominees, who’s winning in each category and the vote counts. Nominees come from the Google Sheet: copy its rows with the heading row, paste, check the preview and publish. Each publish replaces the whole ballot; votes for people still on it are kept. For a small change, use Edit, Remove or Add nominee in the table, and make the same change in the sheet |
| Colleges | College and department lists used at sign-up. Duplicate names are refused. A college a student typed ("Not listed") is saved hidden and marked for review; **Add to list** makes it public |
| Settings | The campus WhatsApp group link |

Question pack rules: at most 90 questions, and an import must leave all six types with the same count. The quiz needs at least 5 active questions of each type. The API fills an empty question collection from `functions/data/questions.template.json` on the first quiz request. `admin/public/questions.template.json` is the copy admins download, so change both together.

Changes to questions, colleges and departments can take about a minute to reach students, because public reads are cached. A returning browser may show its saved copy while it fetches the new one.

---

## Access

Admin sign-in is Google, and the API accepts only a verified email.

| Role | Who | Can |
|---|---|---|
| `superadmin` | `sapienscampus@gmail.com` (set in `functions/index.js`), or an `admins/{email}` document with `role: "superadmin"` | Everything |
| `admin` | Any other `admins/{email}` document | View and edit, except: delete anything, create programs or invite codes, or change user access. On an invite code only the limit can change |

For someone who has not signed up, or to make another superadmin, create the Firestore document `admins/{email}` (lowercase email) with the field `role`.

Mentors need no admin access: listing their email on a tribe is enough, and they see only the students assigned to them.

After enabling Google in Firebase Auth, make sure both hosting domains and `localhost` are under Authentication → Settings → Authorized domains.

---

## Firestore collections

| Collection | Purpose |
|---|---|
| `questions/{id}` | Quiz prompts (`area`, `title`, `cue`, `icon`, `scene`, `sortOrder`, `active`) |
| `quizMeta/config` | `areas`, `pairs`, `anchors`, `roleMap`, `boosts`, `whatsappUrl`, `version` |
| `inviteCodes/{code}` | `maxLimit`, `consumption`, `active`, `label` |
| `colleges/{id}`, `departments/{id}` | `name`, `sortOrder`, `active` |
| `users/{uid}` | Profile, quiz `answers` and `scores`, suggested `roles`, `selectedRole` |
| `admins/{email}` | Admin console access, with `role` |
| `programs/{id}` | Title, start and end date |
| `tribes/{id}` | One role's batch in a program: copied title and dates, seats, `signupOpen`, mentors, weeks, shortlist date. New tribes take the id `programId_roleId`, so waiting applications join them |
| `enrollments/{tribeId_uid}` | One student's application and place: status, track, mentor, work sent for each week, certificate, goodies and admission |
| `nominees/{id}` | Voting nominees: category (`roleId`), name, LinkedIn, image (`img`), `active` |
| `votes/{year_uid_roleId}` | One vote per student per category per year: the nominee and category. Votes from when there was one in total have the id `year_uid` and still count in their category |
| `quizMeta/voting` | Voting times set by the team; without it, 27 Dec 2026 5 PM to 28 Dec 5 PM IST (`functions/voting.js`) |
| `waitlist/{id}` | Emails from the `/Evelve/` page |

Goal files go to Cloud Storage under `submissions/{uid}/`, so Storage must be enabled. The bucket can be overridden with `STORAGE_BUCKET`.

---

## Local development

Needs Node 22.

> **The dev servers use the live API.** Both Vite configs proxy `/api` to the deployed Cloud Function, so sign-ups and admin changes made locally are real.

```bash
cd web && npm install && npm run dev      # http://localhost:5173
```

```bash
cd admin && npm install && npm run dev    # http://localhost:5174
```

Set `VITE_API_BASE` to send API calls somewhere else.

### Local mode (Firebase emulators)

Runs sign-in, Firestore and the `api` function on your machine, so test accounts and saves never touch live data. Needs Java (`brew install openjdk@21`) and the Firebase CLI (`npm i -g firebase-tools`).

```bash
cd web && npm run emulators   # Auth, Firestore, api; dashboard at http://localhost:4000
```

```bash
cd web && npm run dev:local   # the student app, pointed at the emulators
```

The first run seeds three colleges, five departments and the invite code `LOCAL01`. Data is kept in `.emulator-data/` (not committed) and saved when you stop the emulators with Ctrl+C; delete that folder to start fresh. Google sign-in shows the emulator's fake account picker. File uploads (mentorship weeks) are not emulated and fail in local mode.

### Tests and lint

The backend tests use an in-memory database, so they need no Firebase access.

```bash
cd functions && npm install && npm test
```

```bash
cd admin && npm test
```

```bash
cd web && node --test src/lib/*.test.js
```

`npm run lint` works in `web/` and `admin/`.

---

## Workflow and deploy

**Pushing to `main` deploys to production.** The workflows do not run the tests, so run them before pushing.

| Trigger | Workflow | Does |
|---|---|---|
| Push to `main` | `firebase-hosting-merge.yml` | Builds and deploys the student app and the admin console |
| Push to `main` | `firebase-functions-merge.yml` | Deploys Cloud Functions |
| Pull request from this repo | `firebase-hosting-pull-request.yml` | Builds both apps and deploys a preview of the student app |

The two deploys on `main` run separately, so for a short while a new app can be talking to the old API. The workflows use the repository secret `FIREBASE_SERVICE_ACCOUNT_SAPIENSCAMPUS_97B6A`.

Firestore rules and indexes are not deployed by any workflow. Deploy them by hand after changing them:

```bash
firebase deploy --only firestore
```

To deploy everything by hand:

```bash
cd web && npm run build
```

```bash
cd admin && npm run build
```

```bash
firebase deploy --only firestore,functions,hosting
```

The student build also copies `web/Explore/` and `web/Evelve/` into `web/dist/`. The home page imports meetup photos from `web/Explore/assets/meetups/`.

---

## API

Errors come back as `{ ok: false, error, code? }`. Signed-in routes need `Authorization: Bearer <Firebase ID token>`.

### Public

| Route | Purpose |
|---|---|
| `GET /api/health` | Service check |
| `GET /api/questions` | Active questions, roles and quiz tips |
| `POST /api/invites/check` | Check an invite code without using it |
| `GET /api/colleges` | Active colleges and departments |
| `GET /api/colleges/:id/stats` | Students signed up from a college |
| `GET /api/certificates/:id` | Check a certificate |
| `GET /api/voting` | When award voting opens and closes |
| `POST /api/waitlist` | `{ email, consent, answers?, scores? }` from the `/Evelve/` page; `company` is a spam trap |

### Student

| Route | Purpose |
|---|---|
| `GET /api/me` | Own profile |
| `POST /api/me/profile` | Save profile; uses the invite the first time |
| `POST /api/me/discovery` | Save quiz `answers`, `scores` and suggested `roles` (all required) |
| `POST /api/me/role` | Choose or change role |
| `GET /api/me/voting` | Voting times, nominees and the student's own `votes` |
| `POST /api/me/voting` | `{ nomineeId }`: cast the one vote in that nominee's category, which cannot be changed |
| `GET /api/me/programs` | Program list, certificates, campus link and any role lock |
| `GET /api/me/program?id=` | One program as this student sees it |
| `POST /api/me/program/apply` | `{ programId, why }` |
| `POST /api/me/program/:tribeId/goals/:week` | Send a link; add `/file?name=` to upload a file |
| `POST /api/me/program/:tribeId/certificate` | `{ name, address }` |

### Mentor (verified email)

| Route | Purpose |
|---|---|
| `GET /api/me/mentor` | Assigned students |
| `POST /api/me/mentor/:tribeId/:uid/goals/:week` | Review week 3 or 4 |
| `GET /api/me/mentor/:tribeId/:uid/goals/:week/file` | Download the file sent |

### Admin

Every `DELETE`, question batch delete, user access changes, and creating programs or invite codes need a superadmin.

| Route | Purpose |
|---|---|
| `GET /api/admin/me` | Signed-in email and role |
| `GET /api/admin/users`, `GET /api/admin/users/:uid` | Paged student list; one profile |
| `POST /api/admin/users/:uid/access` | `admin` or `member` |
| `GET\|POST /api/admin/questions`, `PUT\|DELETE /api/admin/questions/:id` | Questions |
| `POST /api/admin/questions/import`, `.../batch-delete` | `{ pack, overwrite }`; `{ ids }` |
| `GET\|POST /api/admin/invites`, `PUT\|DELETE /api/admin/invites/:code` | Invite codes; `DELETE` deactivates |
| `GET\|POST /api/admin/colleges`, `PUT /api/admin/colleges/:id` | Colleges; `GET` also lists departments |
| `POST /api/admin/departments`, `PUT /api/admin/departments/:id` | Departments |
| `GET\|PUT /api/admin/campus` | WhatsApp link; also accepts `roleMap` and `boosts` |
| `GET\|POST /api/admin/programs`, `PUT /api/admin/programs/:id` | Programs; new title or dates apply to their tribes |
| `GET /api/admin/programs/:id/applications` | Everyone who applied |
| `POST /api/admin/programs/:id/tribes` | Add a tribe; `adopt` moves in one made before programs |
| `PUT /api/admin/tribes/:id` | Edit a tribe |
| `GET /api/admin/tribes/:id/applications` | Students, goals and shortlist blockers |
| `POST /api/admin/tribes/:id/applications/:uid` | `approved` or `declined` |
| `POST .../applications/:uid/goals/:week`, `GET .../goals/:week/file` | Review a goal (with the `revision` seen); download its file |
| `POST /api/admin/tribes/:id/shortlist`, `.../shortlist/:uid` | Confirm the shortlist; add one student later |
| `POST /api/admin/tribes/:id/assign`, `.../applications/:uid/mentor` | Assign mentors automatically; set one |
| `POST .../applications/:uid/recognition` | `certificate` (`issue`, `revoke`, `restore`), `goodiesSent`, `admitted` |

---

## Analytics

The student app sends Firebase Analytics events and a `quiz_session` Performance trace:

- Sign-in: `log_in_click`, `invite_submit`, `invite_unlocked`, `invite_failed`, `sign_in_google_*`, `sign_up_email_*`, `sign_in_email_*`, `sign_out`
- Profile and quiz: `profile_completed`, `profile_failed`, `profile_updated`, `quiz_started`, `quiz_start_failed`, `quiz_milestone`, `quiz_completed`, `results_view`, `role_selected`, `role_select_failed`
- `screen_view` for each screen
