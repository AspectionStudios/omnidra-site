# Security — omnidraglobal.com

Report a vulnerability: ruinkeen@omnidraglobal.com
(machine-readable copy: `/.well-known/security.txt`)

## Architecture: zero trust by having almost nothing to trust

This site is static files on GitHub Pages: HTML, CSS, one small JS file,
one Zig→WebAssembly hero, and a bundled three.js cameo on the Work page.
There is **no server, no database, no login, no session, no form, no user
input, and no SFTP/SSH surface** — so whole attack classes (SQL injection,
auth bypass, session hijacking, file-upload malware, credential stuffing,
server RCE) have nothing to attach to. Inputs, parameterized queries, and
auth/session hardening are not missing here; they are not applicable, and
the test suite fails if a form, input, iframe, or remote script is ever
added without a deliberate policy change.

What remains to protect is the supply chain and the identities around it:
the GitHub account/org, the IONOS DNS/mail account, and the two build-time
npm dependencies. That is where the controls below point.

## What GitHub Pages already does for us

- HTTPS with an auto-renewed Let's Encrypt certificate; `http://` and
  `www.` 301-redirect to `https://omnidraglobal.com/` (verified live,
  and re-checked daily by the `live-integrity` job).
- Serving from a CDN edge (Fastly) with no origin server of ours to breach.
- The deployed site is exactly this repo's `main` branch root — version
  control is the deployment, and any bad state is one revert away.

## What this repo adds

- **Content-Security-Policy** (meta tag, both pages, root + `src/web/`):
  `default-src 'self'`, scripts only from `'self'` plus the one inline
  arrival snippet pinned by its SHA-256 hash and `'wasm-unsafe-eval'` for
  the hero module, `object-src 'none'`, `form-action 'none'`,
  `base-uri 'self'`, `upgrade-insecure-requests`. No `'unsafe-inline'`
  anywhere. Plus `Referrer-Policy: strict-origin-when-cross-origin` (meta).
  Known limit: GitHub Pages cannot set real response headers, so HSTS,
  `X-Frame-Options`/`frame-ancestors`, and `Permissions-Policy` cannot be
  sent from here. Getting those means putting a header-capable edge in
  front (e.g. Cloudflare) or moving hosts — a deliberate trade-off, not an
  oversight.
- **CI security pipeline** (`.github/workflows/security.yml`), on every
  push/PR plus daily: site + security-policy tests, `npm audit`, CodeQL
  static analysis, Trivy (vulnerabilities, secrets, misconfigurations),
  and on the daily run a ClamAV malware scan of every file, a live-site
  integrity check (served bytes must hash-match this repo), an SSL
  certificate expiry check, an email/domain blacklist check, and a backup
  tarball artifact with checksum (90-day retention).
- **Least privilege in CI**: read-only `GITHUB_TOKEN` by default
  (`security-events: write` only on the CodeQL job), no persisted checkout
  credentials, no dependency cache restored between runs, every action
  pinned by full commit SHA.
- **Dependabot** (`.github/dependabot.yml`): weekly update PRs for the npm
  build deps and the pinned actions, with a 7-day cooldown so a freshly
  published release is never adopted the day it lands.
- **Backups / restore**: git history is the primary backup; the daily
  artifact tarball is the second copy. Restore = revert to the last
  known-good commit and push; Pages redeploys clean files. That revert is
  also the malware cleanup: scanners fail loudly and block, but nothing
  auto-deletes files, because a false positive must not be able to take
  the site down and a scanner with write access is itself an attack path.

## Manual settings only the account owner can flip

These cannot be set from the repo. Checked 2026-12-15 where observable:

GitHub (org/repo settings):
- [ ] Two-factor authentication enforced for the org.
- [ ] Branch protection on `main`: require the Security workflow checks to
      pass before merging; require pull requests for changes.
- [ ] Secret scanning + push protection enabled.
- [ ] Dependabot alerts enabled; private vulnerability reporting enabled.
- [ ] Pages: "Enforce HTTPS" on (redirects already behave as if it is).

IONOS (DNS + mail for omnidraglobal.com; observed 2026-12-15):
- [ ] DNSSEC: currently **off** (no DS record). Turn it on in IONOS.
- [x] CAA records (2026-12-15): `0 issue "letsencrypt.org"`,
      `0 issuewild ";"` (no wildcard issuance), and
      `0 iodef "mailto:ruinkeen@omnidraglobal.com"`.
- [x] DMARC (2026-12-15): `p=quarantine; pct=100` with aggregate reports
      to ruinkeen@omnidraglobal.com. Move to `p=reject` once the reports
      confirm IONOS mail alignment. DKIM was already active
      (`s1-ionos` / `s2-ionos` selectors).
- [x] SPF (2026-12-15): `v=spf1 include:_spf-us.ionos.com -all`.
- [x] TLS-RPT (2026-12-15): `_smtp._tls` reports to
      ruinkeen@omnidraglobal.com. MTA-STS still pending a host for the
      policy file at mta-sts.omnidraglobal.com.
- [ ] Registrar transfer lock on; 2FA on the IONOS account; SFTP/SSH on any
      unused IONOS webspace disabled or key-only with a unique password.

## Known divergence to be careful with

The served root `index.html`/`work.html` carry the newer dragon logo mark;
`src/web/` still has the older mark. Rebuilding from `src/` and copying
over the root would revert the logo. Security meta tags are kept in sync
in both places by hand until that is reconciled.
