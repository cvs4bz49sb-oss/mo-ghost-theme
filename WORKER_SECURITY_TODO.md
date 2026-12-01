# Worker-side Security — STATUS

**Phase B shipped 2026-05-09.** All worker-side enforcement called out in Chris's audit + the post-fix synthesis is now deployed:

| Worker | Change | Deployed |
|--------|--------|----------|
| mo-membership | JWT-required on `/api/member/address` GET+POST; lifetime checkout reads identity from JWT; `/api/portal` added with always-200 + rate limit; KV binding for rate limiting | `ecb64a17` |
| mo-gift | JWT-required on `/mint`, body.email ignored | `922c15b8` |
| mo-kit | JWT-required on `/event`, `/tags`, `/bookmarks*`, `/commonplace*`, `/history*`; sourceUrl scheme-validated server-side | `06fcd65d` |
| mo-forms | Origin allowlist enforced (was advisory); per-IP rate limiting; MIME-type allowlist on uploads | `9062ecb3` |
| mo-ebook-access | Origin allowlist; per-IP + per-email rate limit on `/grant` | `03694b3f` |

The legacy unauth path is **closed** — every member-keyed worker route now requires `Authorization: Bearer <Ghost member JWT>` and derives email from `payload.sub`. body.email and `?email=` are ignored.

A shared Workers KV namespace `mo-rate-limit` (id `98dd47376a2d42058afec2eca50c07c5`) backs rate-limit counters across mo-membership / mo-forms / mo-ebook-access.

---

## Original tracking (kept for the historical context)

Theme commits made in response to Chris Krycho's security audit (2026-05-08); each worker change is paired with one. The legacy unauth paths described below are no longer accepted as of the deploys above.

The general pattern:
1. Theme starts sending `Authorization: Bearer <jwt>` headers and dropping email from bodies/queries.
2. Worker is updated to (a) verify the JWT against Ghost's JWKS, (b) extract email from `payload.sub`, (c) ignore any `email` field in the request.
3. Both sides deployed; legacy unauth path dropped.

---

## Auth-by-route contract

This is the canonical list of every theme→worker route, the auth model the theme now sends, and the auth model the worker should enforce. **Anything not on this list either doesn't exist or isn't called from the theme.** Use this as the contract before tightening any worker — if the theme isn't listed as sending JWT for a route, don't enforce JWT there yet.

| Worker | Route | Method | Theme auth (current) | Worker should | Status |
|--------|-------|--------|----------------------|---------------|--------|
| mo-membership | `/api/member/address` | GET | JWT | Require JWT, derive email from sub | **SHIPPED** (verified 2026-05-11) |
| mo-membership | `/api/member/address` | POST | JWT | Require JWT, derive email from sub, ignore body.email | **SHIPPED** (verified 2026-05-11) |
| mo-membership | `/api/create-lifetime-checkout` | POST | JWT when signed-in; anon otherwise | Prefer JWT identity over body when present | **SHIPPED** (verified 2026-05-11) |
| mo-membership | `/api/create-gift-checkout` | POST | None (intentional) | Validate body server-side; Stripe collects identity at checkout; **origin allowlist + rate limit (5/15min/IP)** | **SHIPPED** (origin+RL added 2026-06-22) |
| mo-membership | `/api/create-group-checkout` | POST | None (intentional) | Re-derive price server-side from `seats × STRIPE_PRICE_GROUP_SEAT`; ignore client `amount`; **origin allowlist + rate limit** | **SHIPPED** (origin+RL added 2026-06-22) |
| mo-membership | `/api/create-lifetime-checkout` | POST | JWT when signed-in; anon otherwise | (above) **+ origin allowlist + rate limit** | **SHIPPED** (origin+RL added 2026-06-22) |
| mo-membership | `/api/student/verify-email` | POST | None (.edu + email-confirmation is the gate) | Validate `.edu` + variant, sign 1h token, email confirm link; origin allowlist + rate limit (5/15min/IP) | NEW 2026-06-22 |
| mo-membership | `/api/student/checkout` | GET | Signed 1h token (proves inbox control) | Verify token, re-validate `.edu`, re-derive price from `variant → STRIPE_PRICE_STUDENT_*`, `customer_email` locked, **one-time payment** (302 to Stripe); light per-IP RL | NEW 2026-06-22 |
| mo-membership | `/api/student/me` | GET | JWT | Identity from `sub` only; returns caller's own student status (expiry/needs_renewal) for the dashboard renewal banner | NEW 2026-06-22 |
| mo-membership | `/api/institutional-inquiry` | POST | None (intentional, public form) | Origin allowlist + rate limit | follow-up |
| mo-membership | `/api/portal` | POST | None (signed-out flow) | Always-200 (no `customer_not_found` distinction); per-IP burst + 15-min RL | **SHIPPED** (verified 2026-05-11) |
| mo-membership | `/api/institution/context` | POST | Token in body | Verify token, scope check | **SHIPPED** 2026-05-11 — POST with body-only token (worker version 8b6bcf76); GET route returns 404 |
| mo-membership | `/api/institution/add-member` | POST | Token in body | Verify token, scope check | OK |
| mo-membership | `/api/institution/remove-member` | POST | Token in body | Verify token, scope check | OK |
| mo-membership | `/api/institution/discussion` | GET | Member JWT | In the org, and in the circle or an org admin; 404 otherwise; 60/min | OK (2026-12-01) |
| mo-membership | `/api/institution/discussion/post` | POST | Member JWT | Same audience check; 20/min; text sanitized, size-capped | OK (2026-12-01) |
| mo-membership | `/api/institution/discussion/follow` | POST | Member JWT | Same audience check; 30/min | OK (2026-12-01) |
| mo-membership | `/api/institution/discussion/delete` | POST | Member JWT | Same audience check; author or org admin; 30/min; text scrubbed | OK (2026-12-01) |
| mo-membership | `/api/institution/circle/create` | POST | Org-admin JWT | Admin of that org; 30/min; 200 circles max | OK (2026-12-01) |
| mo-membership | `/api/institution/circle/remove` | POST | Org-admin JWT | Admin of the circle's org; refused while pushed to | OK (2026-12-01) |
| mo-membership | `/api/institution/circle/members` | POST | Org-admin JWT | Admin of the circle's org; only people in the org | OK (2026-12-01) |
| mo-membership | `/api/group/context` | POST | Token in body | Verify token, scope check | **SHIPPED** 2026-05-11 — POST with body-only token (worker version 8b6bcf76); GET route returns 404 |
| mo-membership | `/api/group/add-member` | POST | Token in body | Verify token, scope check | OK |
| mo-membership | `/api/group/remove-member` | POST | Token in body | Verify token, scope check | OK |
| mo-membership | `/api/admin/*` | GET/POST | JWT (admin) | Verify JWT + check sub against staff list | **SHIPPED** (verified 2026-05-11) |
| mo-gift | `/mint` | POST | JWT | Require JWT, derive email from sub, ignore body.email | **SHIPPED** (verified 2026-05-11) |
| mo-kit | `/event` | POST | JWT | Require JWT, derive/verify email from sub | **SHIPPED** (verified 2026-05-11) |
| mo-kit | `/bookmarks` | GET | JWT | Require JWT, derive email from sub, drop email param | **SHIPPED** (verified 2026-05-11) |
| mo-kit | `/bookmarks/add` | POST | JWT | Require JWT, derive email from sub, ignore body.email | **SHIPPED** (verified 2026-05-11) |
| mo-kit | `/bookmarks/remove` | POST | JWT | Require JWT, derive email from sub, ignore body.email | **SHIPPED** (verified 2026-05-11) |
| mo-kit | `/commonplace` | GET | JWT | Require JWT, derive email from sub | **SHIPPED** (verified 2026-05-11) |
| mo-kit | `/commonplace/add` | POST | JWT | Require JWT, derive email from sub, ignore body.email; reject non-http(s) sourceUrl | **SHIPPED** (verified 2026-05-11) |
| mo-kit | `/commonplace/remove` | POST | JWT | Require JWT, derive email from sub, ignore body.email | **SHIPPED** (verified 2026-05-11) |
| mo-kit | `/history` | GET | JWT | Require JWT, derive email from sub | **SHIPPED** (verified 2026-05-11) |
| mo-kit | `/history/remove` | POST | JWT | Require JWT, derive email from sub, ignore body.email | **SHIPPED** (verified 2026-05-11) |
| mo-kit | `/newsletter-subscribe` | POST | None (public) | Origin allowlist + Turnstile (when secret set) + per-IP RL 5/15min | NEW 2026-06-25; Turnstile enforced once TURNSTILE_SECRET set |
| mo-kit | `/preferences` | GET | JWT | Require JWT, derive email from sub; origin allowlist; per-email RL 60/15min. Reads Ghost labels + Kit tags for the /email-preferences/ page. | NEW 2026-09-09 |
| mo-kit | `/preferences` | POST | JWT | Require JWT, derive email from sub (body is 3 booleans only, no email/labels accepted); origin allowlist; per-email RL 30/15min. Writes Ghost suppression labels + Kit newsletter tags. Mailbag change 403s for non-members (server-side status check). | NEW 2026-09-09 |
| mo-kit | `/unsubscribe-all` | POST | JWT | Require JWT, derive email from sub; origin allowlist; per-email RL 5/15min. Paying member (server-re-checked) → newsletters off only. Free → Kit untag + unsubscribe, then Ghost member DELETE; every Kit step un-caught so a failure aborts BEFORE the irreversible delete; hubspot:still-billing / tier:lifetime Kit tags force the member (no-delete) path. | NEW 2026-09-09 |
| mo-kit | `/backfill-mailbag` | POST | `BACKFILL_TOKEN` bearer (or `?key=` legacy) | timingSafeEqual compare; token-gated server-to-server, above origin check like the other `/backfill-*`. One-shot pre-launch pass; re-running after launch would undo opt-outs (needs a Ghost-side exclusion first). | NEW 2026-09-09 |
| mo-kit | `/liturgy/*` | GET/PUT/POST | `LITURGY_TOKEN` query param | Daily Liturgy content store + scheduling (days, day GET/PUT, import, schedule, cancel, test, status). Token-gated server-to-server (above origin check, like `/backfill-*`). All broadcast creation goes through `createKitBroadcast`, which refuses an empty `subscriber_filter` (Kit would send to ALL subscribers); the target tag is a fixed constant; the test send is scoped to the `liturgy-test` tag. | NEW 2026-06-25 (Daily Liturgy dashboard) |
| mo-admin | `/liturgy/*` | GET/PUT/POST | Ghost staff JWT + `liturgy` tool permission | Dashboard backend. Verifies staff (or the `liturgy` tool grant), then proxies to mo-kit with `LITURGY_TOKEN` (never exposed to the browser). Test send defaults to the caller's own JWT-derived email. | NEW 2026-06-25 |
| mo-admin | `/migration/*` | GET/POST | Ghost staff JWT, **staff only** | `/admin/migration/` backend: the double-billing queue, the refund ladder, and the only route in the estate that cancels a live HubSpot subscription. `toolForRoute` returns `__staff_only__`, so it cannot be delegated through the admin-permissions map the way `liturgy` or `kpi` can — it reads member email addresses against payment amounts. Dispatched **above** the GET-only gate (its writes are POSTs) but **below** `verifyMemberToken` → `isStaff`. `POST /migration/cancel` re-reads Ghost server-side and refuses when the member is not paid/comped there, refuses again when Ghost is unreachable, and reports `verified` only after re-reading the subscription back from HubSpot — never from the request having succeeded. No refund route exists: HubSpot has no refund API. | NEW 2026-08-11 |
| mo-email | `/health` | GET | None | Liveness only, no state, no Kit call | OK |
| mo-email | `/kit/meta`, `/kit/broadcasts` | GET | Ghost staff JWT | `verifyMemberToken` + `isStaff`, same two-step as mo-admin, above every route. Reads Kit email templates / tags / segments and this worker's own KV push records. Meta cached 5 min. | NEW 2026-07-28 |
| mo-email | `/kit/push`, `/kit/test`, `/kit/unschedule`, `/kit/detach` | POST | Ghost staff JWT | Email Builder → Kit broadcasts. Staff check + Origin allowlist + 30 writes/10min/staffer (`mo-email:staff:<email>`). Broadcasts are created as drafts unless `sendAt` is supplied; nothing sends immediately. `buildSubscriberFilter` throws on an empty audience, so a missing filter can never degrade into a send to the whole list; the everyone-audience needs an explicit `confirmEveryone`, and `subscriber_filter` is always sent explicitly (Kit's docs say an omitted filter defaults to ALL subscribers). The broadcast id to update is read from this worker's own KV record keyed by `draftId`, never from the request body — a body id would let the route rewrite any broadcast the shared Kit key can reach, including mo-kit's scheduled Daily Liturgy sends. `public` is hardcoded false so caller-supplied HTML is never published as a Kit web page. Test sends go only to the caller's own JWT-derived address, scoped to the `mo-email-test` tag. | NEW 2026-07-28 |
| mo-kit-bridge | `/api/drift` | GET | JWT (admin) | Verify JWT + staff check | **SHIPPED** (verified 2026-05-11); consider bridge-side validation since mo-kit feeds member-supplied data |
| mo-admin | `/moos/pair/start`, `/moos/pair/token` | POST | None (device code is the secret) | The MOOS desktop app's half of device pairing (`admin/lib/moos-pair.js`). Called by curl from the app, so any request carrying an `Origin` is refused. Per-IP native limit `RL_MOOS` (20/min per path), **fails closed** if the binding is missing. `start` writes one `moos_pair:<code>` key (10 min TTL) holding only the SHA-256 of the 256-bit device code. `token` answers one shape (410) for an unknown code, a wrong device code and an expired pairing, and issues the token once, deleting the pairing. | NEW 2026-11-25 |
| mo-admin | `/moos/pair/lookup`, `/moos/pair/approve`, `/moos/pair/deny`, `/moos/devices`, `/moos/devices/{id}` | POST/GET/DELETE | Ghost staff JWT, **staff only** | `/admin/moos/` backend. Behind the general gate (no tool claims these routes, so delegated users get 403, MOOS tool or not) and checked again in the handler, which also refuses a MOOS token. The approver's email comes from the JWT and is the only identity a token is ever bound to. The code is typed on the page, never carried in a URL. Devices are listed from KV key metadata filtered to the caller; DELETE removes only the caller's own. | NEW 2026-11-25 |
| mo-admin | MOOS token on any authed route | all | `Bearer moos_…` (`_shared/moos-token.js`) | Alternative to the Ghost JWT for the MOOS app. Opaque 256-bit token, SHA-256 stored in SETTINGS KV, 30-day absolute expiry, revocable (`POST /moos/token/revoke` by the app, or `/admin/moos/`). **Staff only**: live `isStaff()` on every call, no delegated path. **Route allowlist**: only the MOOS Tools' registry tools (`settings`, `slide-ins`, `assets`, `digest`, `emails`, `social`, `copy`, `liturgy`) plus `/my-permissions`, `/admin-users`, `/moos/me`, `/moos/token/revoke`; everything else 403 even for staff. Never rewritten after issue (a "last used" write could resurrect a revoked token). Revocation can lag up to ~60 s at an edge that cached the key. | NEW 2026-11-25 |
| mo-email | MOOS token on `/kit/*` | GET/POST | `Bearer moos_…`, staff only | Same token and verifier as mo-admin (mo-email binds the same SETTINGS namespace). Staff only, `/kit/*` only (the `digest` tool's routes); the existing Origin check and per-staffer write limit still apply. | NEW 2026-11-25 |
| mo-admin | `/moos/web/*` (`me`, `docs`, `doc`, `changes`, `profiles`, `search`, `write`, `batch`, `ask`, `support/cleanup`) | GET/POST | Ghost member JWT: staff, **or** a delegated user granted the `moos` tool | MOOS on the web (`admin/lib/moos-web.js`). The `moos` tool claims `/moos/web/` and nothing else of `/moos/*`; it is not in `MOOS_TOOL_IDS`, so a MOOS token is still refused. The handler re-decides from the grant admin.js passes. Inside, MOOS's own `config/access` decides: without a grant only `/me` and a `{ seen }` write to `team/<own id>`; `people`, `meta`, `config` owner-only; `data/users/<id>` that id and the owner. `support/cleanup` stays staff only (Ian's Gmail token). `/profiles` and `/search` name delegated MOOS users by their Settings name, falling back to the Ghost member record only when that is empty. | NEW 2026-11-30 |
| mo-admin | `/settings` | GET | None (public read) | OK; theme treats output as cosmetic-only | OK |
| mo-admin | `/slide-ins` | GET | None (public read) | OK; theme scheme-validates `button_url`/`image` (A3) | OK |
| mo-admin | `/slide-ins/{id}/{type}` | POST (sendBeacon) | None | Origin allowlist + rate limit (analytics forgery only) | follow-up |
| mo-admin | `/admin/*` | GET/POST | JWT (admin) | Verify JWT + staff check | **SHIPPED** (verified 2026-05-11) |
| mo-forms | `/contact` | POST | None | Origin allowlist + per-IP RL 5/15min | **SHIPPED** (verified 2026-05-11); Turnstile still pending (H7 Option B) |
| mo-forms | `/submissions` | POST (multipart) | None | Origin allowlist + per-IP RL 3/hr + MIME validation | **SHIPPED** (verified 2026-05-11); Turnstile still pending (H7 Option B) |
| mo-forms | `/sponsorship` | POST | None | Origin allowlist + per-IP RL 3/15min + Turnstile | **SHIPPED** |
| mo-forms | `/writers-meetings` | POST | None | Origin allowlist + per-IP RL 5/15min + Turnstile | **SHIPPED** |
| mo-membership | `/api/admin/events` | GET | JWT (staff) | `assertAdmin` first, above every D1 and Ghost call: `verifyMemberToken` → `isStaff` against the live Ghost staff list, which fails closed when Ghost is unreachable. Staff-only and **not** delegable through the `admin-permissions` KV tools map, on the same reasoning as `/migration/*` — it returns per-person rows (name, email, membership status and join date) for every `/forum/` registrant, not aggregates. Reads `forum_registrations`, the one table in this DB written by an unauthenticated public endpoint, so **every string in the response is visitor-supplied and untrusted at every sink**: the theme builds the table with `createElement`/`textContent` only, `mailto:` hrefs are rendered only for addresses matching an allowlist (a scheme-literal prefix makes an href inert as markup but not as a command — `?bcc=` is a real exfil vector), and `?format=csv` shares the same auth gate and routes every cell through the shared `csv()` neutraliser. `join_url` is read but deliberately never returned — a Zoom join URL is a seat credential. Bounded at 5000 rows; Ghost enrichment is allowlisted, chunked 4-at-a-time, and memoised per-isolate for 60s behind a single-flight promise, read only after the staff check. Responses are `no-store`. | **NEW 2026-08-14** |
| mo-forms | `/forum-register` (alias `/zoom-register`) | POST | None | Origin allowlist + per-IP RL 5/15min + per-email RL 5/hr (salted hash key) + Turnstile **fail-CLOSED** (503 if `TURNSTILE_SECRET` unset) + name allowlist + WN_-codes-only, matched exactly against `registration_url`'s last path segment + account-wide Zoom scan budget 20/hr | **SHIPPED 2026-08-11.** Takes a /forum/ registration: **writes a row to D1 `forum_registrations` first**, then books the Zoom webinar seat only if the event post carries a WN_ link AND the `ZOOM_*` secrets are set (they are not yet, so today it is record-only and returns `{ok:true, zoom:false}`). Two consequences for review: this route now **persists caller-supplied PII** (name, email, event title/slug) into the shared mo-membership DB, and it is the only unauthenticated write path into that table; and fail-open Turnstile is deliberately NOT used here because an accepted call can make Zoom send mail to a caller-chosen address. Numeric webinar ids are rejected on purpose; a WN_ code is already the public credential for registering, a numeric id is not. Residual: anyone holding a WN_ code for an unannounced webinar on the account could register through this route, exactly as they could through Zoom's own page. |
| Ghost Members API | `/members/api/session/` | GET | session cookie | (Ghost-managed) | OK |
| Ghost Members API | `/members/api/integrity-token/` | GET | session cookie | (Ghost-managed) | OK |
| Ghost Members API | `/members/api/send-magic-link/` | POST | integrity token | (Ghost-managed) | OK |
| Ghost Content API | `/ghost/api/content/*` | GET | public content key | (Ghost-managed; key is public by design) | OK |

**How to use this table when tightening a worker:**
- Routes marked "**SHIPPED** 2026-05-09" — safe to enforce JWT now. Theme has already migrated; legacy unauth callers no longer exist.
- Routes marked "OK" — already in steady state, no action needed.
- Routes marked "intentional, anonymous" — do NOT add JWT requirement. These flows must work for non-members.
- Routes marked "follow-up" — coordinated work still pending; don't tighten the worker until the theme has migrated.

If a future theme commit adds a NEW theme→worker call site, add it here in the same commit.

---

## mo-membership Worker

### `/api/member/address` GET + POST — paired with theme commit for **C2 / C3**
- Require `Authorization: Bearer <jwt>` header.
- Verify JWT against Ghost JWKS (re-use the verifier from the admin endpoints, but skip the staff-list check — any signed-in member can read/write their own address).
- Extract email from `payload.sub`. **Reject** any `email` field in body/query as defense-in-depth.
- Drop the email-in-query-string GET pattern entirely once the theme rollout is live.

### `/api/portal` POST — paired with theme commit for **H5**
- Stop returning a distinct 404 / `customer_not_found` for missing emails. Always return 200; if customer exists, return `{ url: ... }`; if not, return `{ url: null }` and (optionally) trigger an email to the address with a "no membership found" message + a subscribe link.
- Add per-IP rate limiting (Cloudflare Workers native). Suggested: 5 attempts per IP per 15 minutes, 10 per email per hour.

### `/api/create-lifetime-checkout` POST — paired with theme commit for **C5**
- Accept JWT; if present, **prefer** identity from `payload.sub` over body fields. If body contains `email`/`name` that disagree with the JWT, log + use JWT.
- Anonymous (no JWT) still allowed for visitors who aren't signed in — Stripe collects identity at checkout in that case.

### `/api/create-gift-checkout` and `/api/create-group-checkout` — paired with **C5** (informational)
- These are intentionally anonymous (a non-member can buy a gift / set up a group plan).
- No theme change. Worker should still:
  - Validate that `seats >= 5` and re-derive group price server-side (audit C1 — currently unverifiable from theme alone).
  - Not blindly trust client `amount`/`price` fields.

### Institution + group token endpoints — paired with **H1 / H6**
- `/api/institution/context` and `/api/group/context` currently take `?token=...` in the query string. Theme has been updated to strip the token from the URL after read, but the API itself still takes it via query. Two follow-ups:
  - Move context fetch to POST with token in body (the add/remove endpoints already do this).
  - Consider: time-limited tokens, revocability, scope (which institution/group an admin token grants access to). Currently unclear from theme code alone.

---

## mo-gift Worker

### `/mint` POST — paired with theme commit for **C4**
- Require `Authorization: Bearer <jwt>`.
- Verify JWT, extract email from `payload.sub`. **Ignore** any `email` field in body.
- Continue to look up the gifter's display name from Ghost using the JWT-derived email (not the body-supplied one).
- Token expiry / revocation policy is also worth a review while you're in there.

---

## mo-kit Worker

### `/event` POST — paired with theme commit for **M2**
- Require `Authorization: Bearer <jwt>`.
- Verify JWT and either:
  - Extract email from `payload.sub` and ignore body `email`, **or**
  - Compare body `email` to `payload.sub` and reject mismatches.
- Currently unauthenticated, so a brief tolerance period (accept either auth or unauth, log unauth) is OK during rollout.

### `/bookmarks*`, `/commonplace*`, `/history*` — paired with theme commit **A2** (post-fix audit)
The post-fix audit found that the M2 fix only addressed `/event`. The same anti-pattern (email-in-URL on GET, email-in-body on POST, no JWT) was live across:
- `/bookmarks` (GET, list)
- `/bookmarks/add` (POST)
- `/bookmarks/remove` (POST)
- `/commonplace` (GET, list)
- `/commonplace/add` (POST)
- `/commonplace/remove` (POST)
- `/history` (GET, list)
- `/history/remove` (POST)

**Privacy impact:** anyone who knew a paid member's email could read their bookmarks, commonplace book, and full reading history, and could add/remove entries (including planting attacker-controlled URLs that render as clickable `<a href>` in the dashboard).

Theme side is now JWT-authed (commit 79f283d). Worker should:
- Require `Authorization: Bearer <jwt>` on every route above.
- Verify JWT against Ghost JWKS.
- Derive email from `payload.sub`. **Reject** any `email` field in body or query as defense-in-depth.
- Tolerate either auth or legacy unauth during rollout, log unauth, then drop unauth path after a brief window.
- Once enforced, drop accepting `?email=` query strings entirely on the GET routes.

### Validation hardening on `/commonplace/add` body fields — paired with **A2**
The body still includes `text`, `sourceTitle`, `sourceAuthor`, `sourceUrl`. Even with JWT now binding identity, these fields are member-controlled rich data later rendered in the dashboard:
- `sourceUrl` is now scheme-validated theme-side via MOSafeHref before render (A3), but the worker should also reject non-http(s) URLs at write time.
- `text`, `sourceTitle`, `sourceAuthor` should have length caps (e.g. 5000 / 500 / 200 chars) to prevent storage abuse.

---

## mo-forms Worker

### Origin allowlist + rate limiting — paired with **H7** (Option A)
- Add Origin header allowlist on `/contact` and `/submissions`:
  - `https://mereorthodoxy.com`
  - `https://www.mereorthodoxy.com`
  - `https://mereorthodoxy.com`
- Reject any other Origin (or missing Origin from a browser context).
- Add per-IP rate limit:
  - `/contact`: 5 per 15 minutes per IP.
  - `/submissions`: 3 per hour per IP (uploads are heavier; lower threshold).
- File upload validation: enforce MIME type allowlist server-side (`.docx`, common image MIME types) and size limit (already 20MB; verify it's enforced server-side, not just client-side).

### CORS configuration audit — paired with **H7** (also Option A)
- Confirm `Access-Control-Allow-Origin` returns the calling origin only when it's in the allowlist, not `*`.

---

## Cross-system / out-of-scope from this pass

- **C1 — group pricing**: confirm the worker re-derives `price = seats * (seats >= 20 ? 70 : 80)` server-side and ignores any client `price` / `amount` field. Currently unverifiable from theme code.
- **Webhook signatures**: audit Stripe → Worker → Ghost → Kit chain for HMAC verification at every hop.
- **Ghost Admin API token scoping**: ensure tokens used by workers are scoped to the minimum needed (e.g. `members:write` only, not full admin).
- **mo-kit-bridge ↔ mo-kit trust**: drift report flow trusts data from mo-kit. If mo-kit accepts forged events (post-M2 fix this is harder), mo-kit-bridge surfaces forged data into the authenticated admin view. Consider signing/HMAC between the two workers.

---

## Post-audit follow-ups (not part of this audit pass)

### Cloudflare Turnstile for mo-forms (**H7 Option B**)
- Beyond Origin + rate limiting: add Turnstile widget to `/contact/` and `/submissions/` forms.
- Theme: include `https://challenges.cloudflare.com/turnstile/v0/api.js`, render widget, capture token, send with form.
- Worker: verify token via Turnstile API (`https://challengesf.cloudflare.com/turnstile/v0/siteverify`) before processing.
- Needs: Turnstile site key (`@custom.turnstile_site_key`) + secret on the worker.

### Rename `MOAdminAuth` → `MOMemberAuth`
- The helper at `assets/js/admin-auth.js` fetches a generic Ghost member JWT (not admin-specific). It's now used by both admin (`admin-*.js`) and member (`complete-membership.js`, `article-gift.js`, `lifetime-checkout.js`, `kit-events.js`) call sites. Rename for clarity, leave a back-compat alias for one release cycle.

### Closure-private JWT helper (Pass 1 H-5)
- Currently `window.MOAdminAuth.getToken()` is callable from any same-origin script. With admin-auth.js now loaded site-wide, any future XSS can extract the bearer JWT and use it against authenticated workers for ~10 minutes.
- Replace `getToken()` exposure with `MOAuth.fetch(url, opts)` — the helper does the auth + fetch internally; the bearer never leaves the closure. XSS can still call `MOAuth.fetch` to send authenticated requests, but can't directly steal the bearer to use elsewhere.
- Strict improvement; needs a refactor of every admin-* and member-* caller. Keep the old API as an alias for one release.

### ESLint regression guard (Pass 2 cross-cutting #4)
- Even one rule (e.g. `no-restricted-syntax` matching `?email=` URL templates and unauth fetch patterns) in CI prevents regressing the C2/C3/M2/A1/A2-class issues.
- Setup: add a minimal `eslint.config.js` + a `.github/workflows/lint.yml` running ESLint on the JS in `assets/js/`. No need for full lint coverage — start with security-relevant rules only and grow.

### `frame-ancestors` via HTTP header — D5 (worker shipped, route-binding pending)
- New `mo-headers` worker at `workers/headers/` (Cloudflare version `93f986a5`). Pure pass-through proxy that augments responses with: `Content-Security-Policy: frame-ancestors 'self'` (composed with any existing CSP), `X-Frame-Options: SAMEORIGIN`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`.
- **Pending action (Ian)**: in the Cloudflare dashboard, add Workers Routes for `mereorthodoxy.com/*` and `www.mereorthodoxy.com/*` pointing at `mo-headers`. Requires mereorthodoxy.com on Cloudflare nameservers with the orange-cloud proxied toggle. Until the routes are bound, the live site is served direct by Ghost Pro and headers don't apply.
- Smoke-tested at the workers.dev URL — all five headers present.
- See `workers/headers/README.md` for the full deploy guide.

### Externalize remaining inline scripts (script-src tightening followup)
- D2 externalized the three default.hbs inline scripts (liturgical-calendar boot, header behaviors, iOS viewport fix). Inline scripts remain in ~22 page-level templates (custom-* and page-* HBS files): their content is page-specific (per-issue journal readers, ebook readers, donate page, etc.) and externalizing each requires a separate file.
- Once all are externalized, drop `'unsafe-inline'` from script-src in the meta-CSP.
- Removing `'unsafe-eval'` requires a build step that compiles the digest tool's JSX at deploy time so Babel-standalone isn't loaded at runtime.

### Run Codex on the same prompts (Chris's recommendation, audits/SYNTHESIS.md C5)
- Different model, different sensitivities. Likely catches things all three Claude passes missed. Re-run Pass 1, Pass 2, Pass 3 prompts via Codex against the post-A1..A10 codebase.
