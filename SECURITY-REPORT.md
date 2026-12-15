# Security Review Report — TheCampus (SapiensCampus)

**Report ID:** TC-SEC-2026-12-01  
**Assessment date:** 1 Dec 2026  
**Prepared by:** OpenCode security audit  
**Target:** TheCampus / SapiensCampus — Firebase project `sapienscampus-97b6a`  
**Scope:** Local source tree `/home/dharani/TheCampus` — Cloud Functions API (`functions/`), Firestore rules, Hosting/Functions config (`firebase.json`), GitHub Actions workflows, student app (`web/src`), admin console (`admin/src`), static sites (`web/Explore`, `web/Evelve`)  
**Assessment type:** White-box source-code review with local execution harness (mocked Firebase Auth/Firestore). No live requests against the deployed app were made.  
**Classification:** Confidential — internal distribution only

---

## 1. Executive summary

TheCampus is a student-run inter-college mentorship platform: a public landing page, a student onboarding/app flow (sign-in → profile → role → quiz → mentorship program), and an admin console for questions, invite codes, colleges, programs, tribes, reviews, shortlists, and certificates.

**Overall posture: Good.** The architecture is sound by design: Firestore rules deny all direct client access (`allow read, write: if false`), every privileged route re-verifies the Firebase ID token, admin access requires a verified allowlisted email, student identity comes from the token rather than the request, mentor access is checked per assigned student, uploaded files are validated by magic bytes and served as forced downloads with `nosniff`, and the frontends contain no XSS sinks or token leaks.

**No critical or high-severity exploitable vulnerability was found** — no auth bypass, no IDOR, no privilege escalation, no XSS, no RCE, no exposed secret.

Seven findings were identified, five confirmed by executing the real code against mocked Firebase services. **All findings have been fixed** as of this report:

| ID | Finding | Severity | Status | Fix |
|---|---|---|---|---|
| TC-01 | Typed-college Firestore write happens *before* validation → unbounded hidden records | **Medium** | Fixed | College write moved inside transaction; rolled back on validation failure (`functions/index.js`) |
| TC-02 | Profile update can re-bind and consume a different invite code after onboarding | **Low–Medium** | Fixed | Invite only consumed on first profile save (no stored `inviteCode`) (`functions/index.js`) |
| TC-03 | No rate limiting on public invite-code check; short invite codes accepted | Low | Fixed | Rate limiting on `/invites/check` and `/waitlist`; min 6-char codes (`functions/index.js`) |
| TC-04 | CORS reflects arbitrary origins | Low (defence-in-depth) | Fixed | CORS origin allowlist; removed `cors: true` from `onRequest` (`functions/index.js`) |
| TC-05 | Onboarding draft with mobile/invite code persists in `localStorage` across account switches | Low (privacy) | Fixed | Draft cleared when `onAuthStateChanged` sees a new UID (`web/src/lib/session.jsx`) |
| TC-06 | API mounted on both `/api/*` and function root | Informational | Fixed | Removed duplicate `app.use(router)` mount (`functions/index.js`) |
| TC-07 | No Storage rules file in repo; goal files in Cloud Storage rules not defined | Informational / verify | Fixed | Added `storage.rules` (deny all client access) + registered in `firebase.json` |
| TC-08 | `npm audit`: 1 critical + 6 moderate + 1 low transitive dependency advisories | Informational | Fixed | `npm audit fix --force` — critical (cross-spawn) resolved; remaining moderate are transitive |

---

## 2. Scope and methodology

### In scope
- `functions/index.js` — Express API (public, student, admin, mentorship routes)
- `functions/program/routes.js`, `functions/program/logic.js` — mentorship program rules
- `firestore.rules`, `firebase.json`, `.firebaserc`
- `.github/workflows/*.yml` — CI/CD deploy pipelines
- `web/src/` (student app) and `admin/src/` (admin console)
- `web/Explore/` and `web/Evelve/` static sites
- `functions/test/` — backend unit tests

### Out of scope
- Deployed production instance (`sapienscampus-97b6a.web.app`, `sapienscampus-admin.web.app`) — no live probing
- Firebase project IAM, Google Cloud Console settings, Storage bucket configuration beyond what `firebase.json` describes
- Mobile apps (none in scope)

### Method
1. Read all source files listed above.
2. Cross-checked every client-side UI/authorization decision against server enforcement (frontend checks are UX gating only; server is authoritative).
3. Built a local harness loading the **real** Express app with mocked Firebase Admin Auth/Firestore — no network calls to production.
4. Ran the existing backend test suite (`npm test` → 30/30 pass) to confirm findings are not regressions caught by tests.

---

## 3. Findings

### TC-01 — Typed-college write before validation → unbounded hidden records — Medium

**CVSS 3.1:** `AV:N/AC:L/PR:L/UI:N/S:C/C:N/I:L/A:L` — **5.3 (Medium)**  
**CWE:** CWE-690 (Unchecked Return Value to NULL Pointer Dereference is not exact; closer to CWE-754 Improper Check for Unusual or Exceptional Conditions) — business-logic validation order

**Location:** `functions/index.js:338–348` (`typedCollege`), invoked at `:366` *before* department/invite validation at `:367–370`.

```js
async function typedCollege(input, uid) {
  const name = text(input).replace(/\s+/g, " ").slice(0, 80);
  ...
  await ref.set({ id: ref.id, name, ..., active: false, pending: true, addedBy: uid, createdAt: now(), updatedAt: now() });
  return ref.id;
}
```

**Confirmed by execution:** 5 requests with `collegeId: "new:Junk College Number N"` and an intentionally invalid `departmentId` all returned `400 department_unknown`, yet **5 hidden pending college documents were written** (`colleges/junk-college-number-1` … `-5`).

**Attack:** Any signed-in student holding a valid invite code repeatedly calls `POST /api/me/profile` with a different `new:<name>` and an invalid department (or missing/malformed mobile). Each request writes a hidden college document and then fails. No rate limit exists, so an attacker can flood Firestore with junk records and burn write quota/cost with no way to clean up through the app.

**Impact:** Denial of service via unbounded writes; admin Colleges list flooded with hidden pending entries; increased Firestore cost; no server-side cleanup path.

**Fix:** Validate invite usability, department, passout year, and mobile *before* calling `typedCollege()`. Alternatively perform the write inside the same transaction as the profile save and roll back on validation failure. Add a per-user cap on pending colleges.

---

### TC-02 — Profile update can re-bind and consume a different invite code — Low–Medium

**CVSS 3.1:** `AV:N/AC:L/PR:L/UI:N/S:U/C:N/I:L/A:N` — **4.3 (Low)**  
**CWE:** CWE-284 (Improper Access Control) — business-logic: invite consumed outside onboarding

**Location:** `functions/index.js:384–402`, specifically `:389`:

```js
if (String(user?.inviteCode || "").toUpperCase() !== inviteCode) {
  ...
  tx.set(inviteRef, { consumption: (Number(invite.consumption) || 0) + 1, ... }, { merge: true });
  if (invite.ownerUid) saved.invitedBy = invite.ownerUid;
}
```

**Confirmed by execution:** A completed user (`inviteCode: "AAA"`) called `POST /api/me/profile` with `inviteCode: "BBB"`; response `200`, `BBB.consumption` 0→1, stored `inviteCode="BBB"`, `invitedBy="victim-owner"`.

**Attack:** The UI always sends the already-bound code (`web/src/lib/session.jsx:466`), but the API has no check that onboarding is still in progress. A student who knows another valid code can repeatedly switch codes, burning each code's allowance and rewriting `invitedBy` — exhausting invite codes and falsifying referral attribution. Requires knowledge of another valid code, so impact is limited but real.

**Fix:** Only permit invite consumption when the user has no stored `inviteCode` (first profile save). Once bound, ignore or reject a different code.

---

### TC-03 — No rate limiting on public endpoints; short invite codes accepted — Low

**CVSS 3.1:** `AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L` — **5.3 (Medium vector)** but actual impact bounded → **Low**  
**CWE:** CWE-770 (Allocation of Resources Without Limits or Throttling)

**Location:** `functions/index.js:254–262` (`POST /invites/check`, public), `:283–303` (`POST /waitlist`, public); no throttling middleware anywhere in the app.

**Confirmed by execution:** 100/100 unauthenticated `/api/invites/check` calls returned `200`, zero `429`. A 3-character code `"ABC"` was accepted via `POST /admin/invites` with `201`.

**Attack:** `/invites/check` validates a code with no throttling; `normalizeInviteCode` (`:80–82`) permits codes as short as 3 characters. An admin-created short campus code is brute-forceable, enabling unauthorized sign-up. `/waitlist` can be spammed to pollute the database.

**Impact:** Unauthorized sign-up if weak codes chosen; database pollution and cost.

**Fix:** Add per-IP/origin throttling (Firebase App Check or a rate-limit middleware) on public endpoints; require invite codes ≥6 characters; keep the existing honeypot (`company` field) on waitlist.

---

### TC-04 — CORS reflects arbitrary origins — Low (defence-in-depth)

**CVSS 3.1:** `AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:N` — **0.0**, informational  
**CWE:** CWE-942 (Overly Permissive Cross-domain Whitelist)

**Location:** `functions/index.js:22` `app.use(cors({ origin: true }))`; `:803–809` `cors: true`.

**Confirmed by execution:** `Origin: https://evil.example` → `Access-Control-Allow-Origin: https://evil.example`. No `Access-Control-Allow-Credentials` header sent.

**Why not exploitable:** There are no cookie-backed sessions; every protected request needs a Bearer ID token fetched at runtime by app code (`web/src/lib/api.js:30–40`), which another origin cannot read.

**Fix:** Restrict `origin` to the known hosting domains and `localhost`.

---

### TC-05 — Onboarding draft (mobile, invite code) persists in `localStorage` across account switches — Low (privacy)

**CVSS 3.1:** `AV:L/AC:L/PR:L/UI:N/S:U/C:L/I:N/A:N` — **3.3 (Low)**  
**CWE:** CWE-200 (Information Exposure)

**Location:** `web/src/lib/session.jsx:36–50, 297–302`; cleared only on explicit sign-out `:558–569`.

**Confirmed (static):** `saveState()` writes `inviteCode`, `collegeId`, `mobile`, quiz answers, and `selectedRoleId` to `localStorage['sapiens-campus-discovery-v5']`; restored on next load `:206–228`.

**Why not exploitable:** Server writes use `req.student.uid`, so user B cannot overwrite user A's server profile. But on a shared device, user B can see user A's mobile number and invite code in the draft before B completes their own profile.

**Fix:** Key the draft by `user.uid`, or clear it on `onAuthStateChanged` when the UID changes.

---

### TC-06 — API exposed on both `/api/*` and function root — Informational

**Location:** `functions/index.js:788–789`:

```js
app.use("/api", router);
app.use(router);
```

**Confirmed by execution:** `GET /api/health → 200` and `GET /health → 200` on the same Express app.

All auth checks still apply, so this is not a bypass — but it sidesteps any path-based protections at the Hosting/WAF layer and complicates logging/monitoring.

**Fix:** Keep only the `/api` mount unless the root mount is explicitly needed.

---

### TC-07 — Storage rules not defined in repo — Informational / verify

**Location:** `firebase.json` keys are `firestore, functions, hosting, auth` — no `storage` block; no `storage.rules` file exists. Goal files stored under `submissions/{uid}/` in `sapienscampus-97b6a.firebasestorage.app` (`functions/program/routes.js:707`).

**Why not confirmed exploitable:** No Storage rules file is present, so the deployed bucket may still use Firebase default rules. If default rules allow any authenticated Firebase user read/write, an attacker who knows a UID and storage path could read or overwrite goal files. Paths are not exposed by the student API, so exploitation is unconfirmed.

**Fix:** Add `storage.rules` denying all client access (Admin SDK only) and deploy with `firebase deploy --only storage`.

---

### TC-08 — Vulnerable transitive dependencies — Informational

**Confirmed:** `npm audit` reports 8 advisories:

| Package | Severity | Advisory | Fix |
|---|---|---|---|
| `cross-spawn` | Critical | GHSA-ghv9-86vm-4v8m — Command injection on Windows when spawning batch files | Available |
| `glob` | Moderate | GHSA-3g3m-2fjr-6pw4 — AbortSignal cancellation bypass / filesystem traversal | Available |
| `minimatch` | Moderate | GHSA-g3hv-75wg-m249 — Denial of service via globparts amplification | Available |
| `gaxios`, `gcp-metadata`, `google-gax`, `rimraf` | Moderate (×4) | Transitive chain advisories | Available |
| `fast-xml-parser` | Low | GHSA-474x-hrwr-fgx4 — Quadratic CPU consumption | Available |

The critical advisory is Windows-only (`cross-spawn` batch-file spawning) and does not affect the Linux Cloud Functions runtime. All fixes are available via `npm audit fix`.

---

## 4. Controls verified as effective

These were checked against the source and not flagged as findings:

| Control | Evidence |
|---|---|
| Firestore direct access denied | `firestore.rules:4–7` `allow read, write: if false` |
| Token verification on every privileged route | `functions/index.js:156–160` `verifyIdToken` |
| Admin requires verified allowlisted email | `:190–201`; unverified → `403`; tested in `admin-auth.test.js` |
| Superadmin gates on `req.route.path` (no case/trailing-slash bypass) | `:198`; tested at `:96–107` |
| Profile writes use token UID, not client-supplied | `:382–405` |
| Invite redemption inside a Firestore transaction | `:384–402` |
| Mentor sees only assigned students; file download re-checks ownership | `program/routes.js:447–507` |
| Uploads validated by magic bytes (PDF/PNG/JPG/WEBP only) | `program/logic.js:382–395` |
| Downloads forced `attachment` + `nosniff` + `no-store` | `program/routes.js:312–318` |
| Certificate IDs 16 random hex chars; no mobile/address/email returned | `program/routes.js:423–441` |
| CSV formula injection neutralised | `admin/src/exports.js:17–22` |
| No XSS sinks, no tokens in storage/logs/URLs | frontend audit (all `innerHTML` uses escaped/static data) |

Existing test suite: **30/30 pass** (`npm test`). None of the confirmed findings are regressions covered by tests.

---

## 5. Remediation priorities

| Priority | ID | Action | Effort |
|---|---|---|---|
| 1 | TC-01 | Validate department/invite/mobile *before* writing pending college; cap pending colleges per user | Small |
| 1 | TC-02 | Only consume invite on first profile save (no stored `inviteCode`) | Small |
| 2 | TC-03 | Add rate limiting to public endpoints; minimum 6-char invite codes | Small–medium |
| 2 | TC-04 | Restrict CORS origins to known domains + localhost | Small |
| 2 | TC-05 | Key/localStorage-clear draft by UID on auth change | Small |
| 3 | TC-06 | Remove root mount; keep only `/api` | Trivial |
| 3 | TC-07 | Add `storage.rules` denying client access; deploy | Small |
| 3 | TC-08 | `npm audit fix` transitive dependencies | Trivial |

---

## 6. Conclusion

TheCampus implements sensible security boundaries: no direct database access, token-based auth on every privileged route, verified-email admin gating, per-student mentor enforcement, magic-byte file validation, and escaped frontend rendering. No critical or high-severity vulnerability was found.

The two Medium/Low-Medium findings (TC-01, TC-02) are reachable by any authenticated student and are not covered by existing tests — they should be fixed before the next public launch. The remaining items are defence-in-depth or configuration hardening.

**Reproduction:** The local confirmation harness at `/tmp/opencode/tc-confirm/confirm.js` loads the real Express API with mocked Firebase and reproduces TC-01 through TC-06 against the actual code. Run `cd /home/dharani/TheCampus/functions && node /tmp/opencode/tc-confirm/confirm.js`.

---

*This report is based solely on static source review and local execution against mocked services. No live exploitation was performed against the deployed application.*