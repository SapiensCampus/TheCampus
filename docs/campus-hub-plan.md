# Campus hub: plan

After onboarding a student lands on **/campus** instead of the role picker or quiz. Three big doors, one decision per screen.

## Flow

```
sign up → profile → /campus ─┬─ Discover → /role (pick a role, or "Help me choose" → quiz)
                             ├─ Awards   → /campus/awards → /campus/awards/:role (nominate)
                             └─ Programs → /campus/programs (role + program list → apply)
```

## UI/UX

- **Hub**: Lufy greets by name ("Where to today?"), then three tall cards, stacked on phones, side by side from 900px.
  Each card has one icon, one title, one line, one status chip (Discover shows "Your role: X" once picked).
  The whole card is the tap target. Same ink border + hard shadow look as the rest of the app.
- **Awards list**: "Student of the Year" with six cards, one per role (Best Builder / Hacker / Creator / Connector / Leader / Planner of the Year),
  each with the role mascot, a "Nominated ✓" chip when you already have, and a greyed "Voting · coming soon" line.
- **Nominate page** (per award): award title and mascot, a "Voting is coming soon" box, then a short form:
  link to a social profile or proof (required, http/https), notes (10–500 characters, live counter).
  Submitting twice edits the same nomination (one per student per award). Success state says what happens next and offers Edit.
- **Programs**: step 1 your role (shown, changeable) or, if none yet, "Choose a role" / "Take the quiz".
  Step 2 the program list (existing apply flow). Journey and FAQ underneath.
  Changing role from here returns to Programs.
- Back arrow on every inner screen goes up one level. Errors inline under the form, never alerts.

## Data

- Firestore `nominations/{year}_{roleId}_{uid}`: roleId, link, notes, uid, displayName, email, collegeName, createdAt, updatedAt.
  Written only by the API (rules still deny all client access).
- `POST /api/me/nominations`, `GET /api/me/nominations`, `GET /api/admin/nominations`.

## Admin

New **Awards** tab: counts per award, filter by award, table of nominee, college, link, notes, date.

## Not now

Voting (UI says "coming soon"), nomination close dates, winners, admin export.
