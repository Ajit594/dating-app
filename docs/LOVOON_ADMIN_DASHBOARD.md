# Lovoon — Web Admin Dashboard Specification & Context (`admin/`)

> **Brand Name:** Lovoon (`Lovoon Admin Console`)  
> **Last Updated:** 2026-11-27  
> **Status:** Planned (Ready to Build)

---

## 1. Open-Source & Free Tech Stack & Design System
- **UI Style:** Utilitarian Linear/Stripe-inspired light neutral UI (`#F8F9FA` canvas, `#FFFFFF` panels, `1px` `#E5E7EB` borders, Cobalt `#2563EB` primary actions, zero flashy gradients)
- **Frontend:** React 18 + Vite 5 + Tailwind CSS + Lucide Icons (100% open-source)
- **Backend API:** Protected `/api/admin/*` routes in `server/routes/admin.js`
- **Security:** Admin RBAC (`super_admin`, `moderator`), server-side permission checks, and persistent `admin_audit_logs`.

---

## 2. Admin Dashboard Modules (Manage Everything)
1. **Overview & Live KPIs:**
   - Total users, verified users %, active hangouts, matches, meme uploads/swipes, active Lovoon+ users, referral conversions, open reports.
2. **User Management & 1-Device Lock Control:**
   - Search/filter users; suspend, ban, or unban accounts.
   - Manually grant/revoke **Lovoon+ Premium days** or adjust Reliability Score.
   - **Device Registry Inspector:** View linked `deviceHash`, **ban abusive devices**, or **reset a device lock** for legitimate user support requests.
3. **Video Verification Queue:**
   - Review borderline or flagged video verification submissions (`< 90%` confidence).
   - One-click **Approve Verified Badge** or **Reject & Request Retry** with reason.
4. **Hangouts & Companions Moderation:**
   - View all active, completed, and cancelled hangouts; feature/boost or **force-cancel** unsafe hangouts.
   - Approve, edit, or disable optional **Social Companion** listings.
5. **Meme Catalog & City Packs CMS:**
   - Review user-uploaded memes (served from Cloudflare R2), add/edit/disable memes, assign genres & **City/Campus Meme Packs**.
6. **Trust, Safety & Reports Center:**
   - Triage user and hangout reports (`open`, `investigating`, `resolved`, `dismissed`).
   - Monitor **Overdue Safe Check-In** alerts.
7. **Referrals & 1-Week Coupon Code Generator:**
   - Track referral chains (`Referrer → New User → Verified → +2d / +1d Rewarded`).
   - **Generate Coupon Codes:** Create single-use or multi-use **1-week (`7 days`) Lovoon+ coupon codes** using typo-safe characters (`LOVOON-7D-XXXX`), optionally locked to a specific `userId`, copy in 1 click, view redemption logs, or disable codes.
8. **System Settings & Audit Logs:**
   - Configure referral reward days, daily free swipe limits, strict device-lock toggle, maintenance mode, and inspect `admin_audit_logs`.

---

## 3. Changelog
- `2026-11-27`: Initialized Lovoon Admin Dashboard context document.
