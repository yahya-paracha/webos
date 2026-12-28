# Authentication & Security Hardening — WebOS v2.0

## 1. Security Audit of v1.0 (`backend/auth.py` & Frontend)

| Severity | v1.0 Finding | v2.0 Remediation |
| :--- | :--- | :--- |
| **HIGH** | `_extract_token()` accepts `?token=` in URL query string | **Remove query-string token support completely.** Tokens leak into server access logs, browser history, and Referer headers. |
| **HIGH** | Auto-seeds default `webos` / `webos` account on first boot | **Disable by default.** Gate behind `WEBOS_ALLOW_DEMO_SEED=true` in local dev only; never seed default credentials in production. |
| **HIGH** | `webos.db` committed to public GitHub repository | Remove from Git tracking, rotate any secrets, enforce `.gitignore`. |
| **MEDIUM** | Long-lived 30-day static bearer tokens without rotation | Short-lived **15-minute Access JWT** + **30-day Rotating Refresh Token** stored in `HttpOnly; Secure; SameSite=Lax` cookie (hashed with SHA-256 in `sessions` table). |
| **MEDIUM** | No CSRF protection for cookie-authenticated endpoints | Enforce `SameSite=Lax` + custom header (`X-WebOS-Client: 1`) or double-submit CSRF token on state-changing routes. |
| **MEDIUM** | Browser app & OsStore iframe isolation not hardened | Strict `sandbox` attributes + strict Content Security Policy (CSP) headers. |
| **LOW** | Password hashing uses PBKDF2-SHA256 | Upgrade new hashes to **Argon2id** (`argon2-cffi`) with transparent re-hash on next login for legacy PBKDF2 users. |

---

## 2. Target Authentication Flow

```mermaid
sequenceDiagram
  participant C as WebOS Frontend
  participant A as Auth API (/api/auth)
  participant DB as Database (sessions)

  C->>A: POST /login { username, password }
  A->>DB: Verify Argon2id hash & create session (SHA-256 refresh hash)
  A-->>C: Set-Cookie: webos_refresh (HttpOnly, Secure, SameSite=Lax) + JSON { access_token (15m) }
  C->>A: API request with Authorization: Bearer <access_token>
  Note over C,A: When access_token expires (401)
  C->>A: POST /refresh (sends HttpOnly cookie)
  A->>DB: Validate & rotate refresh token (detect reuse -> revoke family!)
  A-->>C: New Cookie + New access_token
```

---

## 3. Input Validation, Rate Limiting & Headers

- **Validation:** Every API payload validated by Pydantic v2; every VFS path canonicalized via `posixpath.normpath()` and verified to stay strictly within `/` (prevents path traversal `../../etc/passwd`).
- **Rate Limiting (`slowapi`):**
  - `POST /api/auth/login` & `/register`: `10 / minute / IP` + progressive account lockout after 10 failed attempts.
  - `POST /api/sync/push`: `60 / minute / user`.
- **Security Headers (Middleware):**
  - `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self' ws: wss:; frame-ancestors 'none';`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains` (HTTPS prod)

---

## 4. XSS & Sandboxing Rules

1. Never use `dangerouslySetInnerHTML` without `DOMPurify.sanitize(html)`.
2. Never use `eval()` or `new Function()` in Calculator or Terminal (use `mathjs` and a proper AST/tokenizer).
3. Restrict `Browser` app iframes to `sandbox="allow-scripts allow-same-origin allow-forms allow-popups"` (never `allow-top-navigation`).
4. Validate uploaded file sizes (default max `25 MB` per file, `250 MB` per user quota).
