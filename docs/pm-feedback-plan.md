# PM feedback plan — 30 Nov 2026

Source: product-manager walkthrough of sapienscampus.in (9 points). This file triages each point and groups the work into phases. Each phase ships on its own (push to `main` = live deploy, so each phase gets a test pass and a go-ahead first).

## Triage

| # | Feedback | Verdict | Phase |
|---|---|---|---|
| 1 | `/discover` is a dead end: no CTA to quiz / sign up | **Do.** Biggest conversion leak | 1 |
| 7 | "Change your role anytime" — even mid-program? | **Do.** The rule exists (role locks while an application or place is active); the copy hides it | 1 |
| 8 | Signed-in students can't get back to the landing page | **Do.** `/` redirects signed-in users away today | 1 |
| 3 | "How it works" repeats discovery; should explain the mentorship journey | **Do**, merged with #6 | 2 |
| 6 | After the quiz: what is the mentorship, who mentors, time cost, what I get? | **Do.** Prevents vague sign-ups and week-1 dropout | 2 |
| 5 | College list too short; let students type their own | **Do**, with admin review so the list stays clean | 3 |
| 4 | Events: name, participants, one-line impact, photo | **Do.** Small code change; needs numbers from the team | 4 |
| 2 | Alumni stories, more than 4, as a carousel | **Do**, but content-bound: needs real stories first | 4 |
| 9 | Invite friends | **Do**, as a personal invite link per student (fits the existing invite-code gate) | 5 |

Not doing: an auto-rotating carousel (hard to read, bad for accessibility — swipe/arrow instead); a separate marketing site (the landing page already is one).

---

## Phase 1 — Fix the funnel (frontend only, no new data) — done 30 Nov 2026

**Goal:** Home → Discover → quiz → sign up → back, without getting lost.

1. **CTAs on `/discover`** (`web/src/components/Discovery.jsx`)
   - After the six roles and at the end of "How it works": primary **"Find your role — take the quiz"**, secondary **"I already know my role"**.
   - Signed out → sign-in (`goLogin`). Signed in → `homeFor(profile)` or straight to the quiz intro.
2. **Keep the intent through sign-up** (`web/src/lib/session.jsx`)
   - Remember "wants the quiz" (sessionStorage) when the CTA is tapped. After the profile steps, land on the quiz intro (`/start/intro`) instead of the role picker. Default flow unchanged otherwise.
3. **Honest role-switch copy** (`web/src/screens/Role.jsx`, `Result.jsx`)
   - Replace "you can change your role anytime" with: *"You can switch roles until you apply to a program. Once you're in one, your role stays fixed until it ends."* The backend already enforces this; only the words change.
4. **Landing page reachable when signed in** (`web/src/App.jsx`, `components/Chrome.jsx`)
   - `/` shows the landing page for everyone. Header shows **"My campus →"** (to `/home`) instead of Login when signed in.
   - Add an **"About SapiensCampus"** link in the signed-in rail/tab bar.
   - Check first: sign-in must still route by `homeFor` explicitly, not by the `/` redirect.

**Done when:** a signed-out visitor can go Home → Discover → CTA → sign in → profile → quiz in one path; a signed-in student can open the landing page and come back.

## Phase 2 — Explain the mentorship (#3 + #6) — built 30 Nov 2026. Admins set the name, pitch and FAQ on each program; `web/src/components/Mentorship.jsx` holds the defaults

**Goal:** before applying, a student knows what they're signing up for.

1. **Rewrite "How it works"** on `/discover` as the journey, not discovery again:
   1. Take the quiz, find your role
   2. Join the mentorship program
   3. Weeks 1–2: self-paced foundation goals, reviewed by the team
   4. Shortlist → weeks 3–4 with a mentor, ending in a portfolio piece
   5. Certificate, goodies, campus admission → closer to your ikigai
2. **One "The mentorship" section** (component reused on `/discover`, the quiz result and `/home` when no program is open), answering:
   - **What happens** — the 4-week shape above
   - **Who mentors** — alumni / working professionals from the community (team to confirm wording)
   - **Time** — about 5–8 hours a week, deadlines in-app (from `docs/mentorship/`)
   - **What you get** — portfolio piece, mentor feedback, certificate, goodies, campus WhatsApp access
   - **Short FAQ** — can I switch role (no, until it ends), what if I miss week 2 (continue self-paced, no certificate), cost (free)
3. **Program name**: keep it in one constant so renaming is one line.

**Needs from the team:** final program name (PM suggested "MentorSapiens"), mentor wording, confirm 5–8 hrs/week and "free".

## Phase 3 — "My college isn't listed" (#5) — built 30 Nov 2026

1. Combobox gets a last option **"My college isn't listed — type it"** (`web/src/components/Combobox.jsx`, `screens/Start.jsx`).
2. API (`POST /me/profile`) accepts `collegeOther` (trimmed, length-capped) with `collegeId: "other"`; validated server-side.
3. Admin → Colleges shows **pending typed names** with counts; one click adds it to the list and moves those students onto it.

**Done when:** a student from an unlisted college can finish sign-up, and an admin can fold their entry into the real list.

## Phase 4 — Landing page content (#4 + #2) — alumni line now says "1000+ more"; event counts and alumni stories later

1. **Events** (`web/src/screens/Landing.jsx`): each card = photo, name, date, **participants**, **one-line impact**. Just new fields on the existing `EVENTS` array.
2. **Alumni stories**: card = photo, name, now-role, college, **a 2–3 line story** (where they started → what the campus changed → where they are). Horizontal scroll-snap carousel (CSS, no library), swipe on phones, arrow buttons on desktop. 8–12 alumni.

**Needs from the team:** participant counts + impact lines for the 6 events; 8–12 alumni with photo, LinkedIn and a short story (with their consent).

## Phase 5 — Invite your friends (#9) — built 30 Nov 2026: 5 friends per student, no reward, admin tab "User invites"

1. Each signed-in student gets a **personal invite code** (created on first request, e.g. 5 uses, labelled with their uid).
2. **Share link** `/#/start/invite?code=XXXX` — the invite screen pre-fills the code.
3. On `/home`: **"Invite friends"** card with WhatsApp share + copy link, and "N friends joined".
4. Store `invitedBy` on the new user, visible in Admin → Users.

**Decide before building:** uses per student (5?), and whether a referral counts toward anything (recognition, priority shortlist) or is just a share link.

---

## Order and effort

| Phase | Effort | Backend? | Blocked on |
|---|---|---|---|
| 1 | Small | No | Nothing |
| 2 | Small–medium | No | Program name + facts |
| 3 | Medium | Yes + admin | Nothing |
| 4 | Small | No | Content |
| 5 | Medium | Yes | Two decisions above |
