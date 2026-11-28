# Lovoon — Showcase Website & Backend Architecture (`website/` & `server/`)

> **Brand Name:** Lovoon (`Lovoon: Dating, Memes & Hangouts`)  
> **Last Updated:** 2026-11-27  
> **Status:** Backend v1 active (upgrading to SQLite + Cloudflare R2 + new modules); Website planned.

---

## 1. 2-Page Showcase & Policy Website (`website/`)
- **Design System:** Warm Cream `#FAF8F5`, Espresso Ink `#141413`, Coral-Red `#F2483B`, Matcha Lime `#CCF35A`, Cobalt Blue `#2563EB`, Plus Jakarta Sans + Inter.
- **Tech Stack:** React + Vite + Tailwind CSS (100% free & open-source, deployable on Cloudflare Pages / Netlify / Vercel free tier).
- **Page 1 — Showcase Landing Page (`/`):**
  - Hero section for **Lovoon: Dating, Memes & Hangouts** with mobile UI preview.
  - Core feature highlights: Meme DNA Matching, Hangouts & Group Meetups, Video Verification, Reliability & Safe Check-In, Free vs. Lovoon+.
  - App download / QR / waitlist CTAs and link to Policies.
- **Page 2 — Policies, Features & User Agreements (`/policies`):**
  - **Terms of Service & User Agreement** (18+ requirement, conduct rules, optional companion disclosures).
  - **Privacy Policy** (approximate distance only, Cloudflare R2 media handling, **Video Verification auto-deletion**, hashed `deviceHash` disclosure).
  - **Community & Hangout Safety Guidelines** (public venues, Safe Check-In, blocking/reporting, anti-harassment).
  - **Referral & Coupon Terms** (+2d/+1d verified referral rules, 1-account-per-device rule, 1-week promo code rules).

---

## 2. Backend (`server/`) — Database & Cloudflare R2 Media
- **Database:**
  - Local dev: **SQLite** (`sql.js` or file-backed SQL store — zero paid services, zero native C++ build dependencies).
  - Production migration path: **PostgreSQL** (Supabase / Neon free tier).
- **Media Storage (Cloudflare R2 — Free 10GB/month, Zero Egress):**
  - Service: `server/services/mediaStorage.js` using `@aws-sdk/client-s3` (Apache-2.0).
  - Stores **all user-uploaded memes (compressed WebP)**, avatars, hangout covers, and 5-sec voice vibe clips in R2 (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`).
  - Automatic local `/uploads` fallback when R2 env vars are not set during local testing.
- **Open-Source Verification Stack:**
  - **Speech-to-Text:** OpenAI Whisper (open-source, self-hostable)
  - **Face Match & Gender Check:** InsightFace / ArcFace (open-source)
  - Includes a pluggable local/dev verifier so all tests and flows work offline without paid API keys.

---

## 3. Core Database Entities
- `users` (profile, `memeDna`, `verified`, `gender`, `reliabilityScore`, `vibeTags`, `voiceIntroUrl`, `premiumUntil`, `companionProfile`, `status`)
- `device_registrations` (`deviceHash` UNIQUE, `userId`, `referralClaimed`, `banned`)
- `verification_sessions` (`sessionId`, `userId`, `challenges`, `sentence`, `status`, `confidence`, `expiresAt`)
- `memes` (metadata + `r2Key`, `mediaUrl`, `sizeBytes`, `pack`, `uploaderId`)
- `user_memes`, `matches`, `messages`
- `hangout_activities`, `hangout_participants`, `hangout_invitations`, `activity_chats`, `saved_hangouts`
- `referrals` (`referrerId`, `referredUserId`, `status`: `pending_verification | rewarded`)
- `promo_coupons` (`code`, `durationDays`, `maxRedemptions`, `assignedToUserId`, `status`) & `coupon_redemptions`
- `safe_checkins`, `vibe_tag_awards`, `blocked_users`, `safety_reports`, `admin_audit_logs`, `app_settings`

---

## 4. Changelog
- `2026-11-27`: Initialized Lovoon Website & Backend context document.
