# Lovoon — Mobile App Specification & Context (`mobile/`)

> **Brand Name:** Lovoon (`Lovoon: Dating, Memes & Hangouts`)  
> **Core Tagline:** *Dating is one reason to meet someone. It shouldn't be the only reason to open Lovoon.*  
> **Last Updated:** 2026-11-27  
> **Status:** Planned (Ready to Build)

---

## 1. Open-Source & Free Tech Stack & Design System
- **Color Palette (Warm Editorial, Anti-AI-Slop):**
  - Canvas: Warm Cream `#FAF8F5` | Surface: `#FFFFFF` | Hairline Border: `#E6E1D8`
  - Primary Brand Accent: Coral-Red `#F2483B` | Playful Sticker Accent: Matcha Lime `#CCF35A` (with `#141413` ink)
  - Trust & Verification: Cobalt Blue `#2563EB` | Primary Ink: `#141413` | Secondary Ink: `#6E6A63`
- **Typography:** Plus Jakarta Sans (headings) + Inter (body)
- **Framework:** React Native + Expo (MIT License, free)
- **Navigation:** React Navigation (Bottom Tabs + Native Stack)
- **Icons:** `lucide-react-native` (ISC License)
- **Camera & Liveness (Video Verification):** `expo-camera` / `react-native-vision-camera` + `@react-native-ml-kit/face-detection` (free on-device ML)
- **Device Lock (1-Account-Per-Device):** `expo-application` (`getAndroidId()` on Android) + `expo-secure-store` (iOS Keychain UUID)
- **Image Compression (User Meme Uploads):** `expo-image-manipulator` (compresses to WebP, max 800px before upload to Cloudflare R2)
- **Audio (5-Sec Vibe Intro):** `expo-av`

---

## 2. Onboarding, Verification & Anti-Abuse
1. **Registration & 1-Account-Per-Device Lock:**
   - Client sends persistent hardware/keychain `deviceId` on signup.
   - Server hashes `SHA-256(deviceId + salt)` and enforces `UNIQUE(deviceHash)` in `device_registrations`.
   - Rejects duplicate account creation on the same device (`403`).
2. **Automatic Video Verification (Free for All Users):**
   - Server issues a 2-minute `verificationSessionId` with:
     - Random head-movement sequence (e.g., `nod_up_down`, `turn_left_right`, `look_straight`)
     - Random 5–10 word sentence to read aloud
   - Client guides user with real-time on-device face-pose feedback.
   - Server verifies liveness, speech-to-text match (open-source Whisper), face-to-profile match (InsightFace), and gender consistency (`male` / `female`). Borderline confidence (`< 90%`) routes to Admin Verification Queue.
   - Raw video is deleted immediately after verification.
3. **Referral System:**
   - Referrer gets **+2 days Lovoon+**; new user gets **+1 day Lovoon+**.
   - Reward triggers **only after** the new user passes Device Lock + Video Verification.
4. **Coupon Redemption:**
   - Users can redeem admin-generated 1-week (`7 days`) Lovoon+ coupon codes inside **Profile → Lovoon+**.

---

## 3. Navigation & Screens (5 Bottom Tabs)
1. **Hangouts (`HangoutsScreen`):**
   - Sub-tabs: `Discover`, `My Hangouts`, `Companions`
   - Filters: Search, **Tonight / Free Now** toggle, Intent (`Find a Friend`, `Activity Partner`, `Group Hangout`, `Explore City`, `Dating Meetup`), Category chips.
   - Actions: Join / Request to Join, **Bring a +1** invite, Save, Skip, Open Details & Group Chat.
   - **Create Hangout (3-Step Wizard):** Category & Title → Date, Time, Public Area & Capacity → Intent, Budget & Approval toggle.
   - **My Hangouts:** Pending Invitations, Upcoming, Created, Joined, Saved, History (Completed/Cancelled), plus post-hangout **Reliability Check-In** & **Vibe Tags**.
   - **Safe Check-In:** One-tap guardian ping sharing public venue & timer.
2. **Memes (`MemeFeedScreen`):**
   - Daily Meme Swipe Stack (`Pass`, `Like`, `Super-Lovoon`).
   - **Upload Meme:** Users can upload their own memes (compressed to WebP → stored in Cloudflare R2).
   - **City / Campus Meme Packs:** Local humor packs + shareable Humor Archetype card.
   - Live **Meme DNA** calibration.
3. **Matches (`MatchesScreen`):**
   - Dating & Social Profile Cards ranked by Humor Compatibility % + **5-second Voice Vibe Intro** player + **Reliability Badge** + **Vibe Tags**.
4. **Chat (`ChatScreen`):**
   - Unified inbox for **Hangout Group Chats** and **1:1 Match Chats** (with pinned shared meme icebreakers).
5. **Profile (`ProfileScreen`):**
   - Meme DNA bars, Reliability Score, Vibe Tags, **Social Companion Mode** toggle (Free Social default + optional paid rate), **Referral Link & Redeem Coupon**, and **Trust & Safety** (Blocked users, Guidelines).

---

## 4. Changelog
- `2026-11-27`: Initialized Lovoon Mobile App context document.
