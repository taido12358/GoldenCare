# **CAPSTONE PROJECT REPORT**

**Software Requirement Specification & Design Document**

**Golden Memories (GoldenCare):** A FamilyTech platform that connects multi-generational Vietnamese families — preserving memories, smart Lunar-calendar reminders, greetings, and elder health tracking.

– Hanoi, July 2026 –

> **Quy ước đánh dấu Diagram trong tài liệu này:**
> Mỗi vị trí cần vẽ hình được đánh dấu bằng khối:
> `🖼 [DIAGRAM REQUIRED — ID: <Diagram-ID>]`
> Mã nguồn PlantUML của từng diagram nằm  tại thư mục `Diagram/<Diagram-ID>/<Diagram-ID>.puml` (dán vào https://www.plantuml.com/plantuml để render).

---

# **Table of Contents**

- Acknowledgement
- Definition and Acronyms
- **I. Project Introduction**
  - 1. Overview
    - 1.1 Project Information
    - 1.2 Project Team
  - 2. Product Background
    - 2.1 Global Overview
    - 2.2 Viet Nam Background
    - 2.3 Conclusion – Why Golden Memories is needed
  - 3. Existing Solutions
    - 3.1 FamilyAlbum
    - 3.2 GrandPad
    - 3.3 Lịch Vạn Niên (Vietnamese Lunar Calendar apps)
  - 4. Business Opportunity
  - 5. Product Vision
  - 6. Project Scope & Limitations
- **II. Project Management Plan**
- **III. Software Requirement Specification**
  - 1.1 System Context
  - 1.2 Main Workflows
  - 2.1 User Requirements (Actors, Use Case Diagrams)
  - 3. Functional Requirements (Screens Flow, Non-screen Functions, ERD)
- **IV. Software Design Description**
  - 1. System Design (Architecture, Package Diagrams)
  - 2. Database Design
  - 3. Detailed Design (Class & Sequence Diagrams)
- **V. Software Testing Documentation**
- **VI. Release Package & User Guides**
- Conclusion

---

# **Acknowledgement**

The journey to the culmination of this project was paved with formidable challenges, yet we were never destined to traverse this path alone. We extend our most profound gratitude to everyone whose unwavering support and invaluable assistance have been our guiding light throughout the development of Golden Memories.

Foremost, we would like to thank our supervisor and the stakeholders who provided visionary feedback and meticulous critiques that shaped the true caliber and direction of this work. Their insights into both software engineering practice and the cultural realities of Vietnamese multi-generational families were indispensable.

We are equally indebted to the lecturers and community of our university, whose wealth of knowledge served as the bedrock upon which this project was built, and to our fellow students and alumni whose shared wisdom provided a relentless source of motivation.

Beyond the academic sphere, we reserve our most intimate gratitude for our families — especially our grandparents, whose daily lives, habits, and needs directly inspired every design decision in this product. They were both the motivation and the very first users of Golden Memories.

Ultimately, this project stands not merely as a testament to our own dedication, but as a monument to the collective effort and benevolence of all these remarkable individuals.

---

# **Definition and Acronyms**

| Acronym | Definition |
| :---: | :---- |
| AA | (WCAG) Level AA conformance |
| API | Application Program Interface |
| APNs | Apple Push Notification service |
| AES | Advanced Encryption Standard |
| BMI | Body Mass Index |
| BR | Business Rule |
| CD | Continuous Deployment |
| CI | Continuous Integration |
| CLI | Command Line Interface |
| CRUD | Create, Read, Update, Delete |
| DB | Database |
| dp | Density-independent Pixel (Android) |
| ERD | Entity Relationship Diagram |
| FCM | Firebase Cloud Messaging |
| GDC | GoldenCare (project code) |
| GIS | Google Identity Services |
| HTTP | Hypertext Transfer Protocol |
| ID | Identifier |
| IDE | Integrated Development Environment |
| JSON | JavaScript Object Notation |
| JWT | JSON Web Token |
| LM | Limitation |
| MF | Major Feature |
| MMKV | Memory-Mapped Key-Value storage (Tencent) |
| MoMo | Vietnamese mobile e-wallet & payment gateway |
| NĐ-CP | Nghị định – Chính phủ (Government Decree) |
| ONNX | Open Neural Network Exchange |
| ORM | Object-Relational Mapping |
| OTP | One-Time Password |
| PWA | Progressive Web App |
| QH | Quốc hội (National Assembly) |
| R2 | Cloudflare R2 Object Storage |
| RBAC | Role-Based Access Control |
| REST | Representational State Transfer |
| RN | React Native |
| SDD | Software Design Description |
| SĐT | Số điện thoại (Phone number) |
| SMS | Short Message Service |
| SMTP | Simple Mail Transfer Protocol |
| sp | Scale-independent Pixel (font size, Android) |
| SPA | Single Page Application |
| SQL | Structured Query Language |
| SRS | Software Requirement Specification |
| TDEE | Total Daily Energy Expenditure |
| TLS | Transport Layer Security |
| TTS | Text-To-Speech |
| UC | Use Case |
| UI | User Interface |
| UX | User Experience |
| WCAG | Web Content Accessibility Guidelines |
| WAV | Waveform Audio File Format |

**Table 1.0.1: Definition and Acronyms Table**

---

# **I. Project Introduction**

## **1. Overview**

**Golden Memories (GoldenCare)** is a FamilyTech platform designed to connect multi-generational Vietnamese families. The system digitizes the family's shared emotional life — photo memories grouped into events, a smart Lunar calendar that never forgets a death anniversary (ngày giỗ) or a traditional festival, warm greetings between generations, and daily health tracking for the elderly. The platform is built around two distinct user experiences: a full-featured interface for the younger generation (**Con cháu** — grandchildren/descendants) who set up, upload content, and pay for the service; and a radically simplified, large-font, one-tap interface for the elderly (**Ông bà** — grandparents, 55+) who consume memories, receive greetings and reminders, and log their daily health. By combining a Mobile App, a Web App, a backend service with scheduled reminder jobs, and a Vietnamese voice-reminder (TTS) service, Golden Memories bridges the digital divide between generations and keeps families emotionally connected even when they live apart.

### **1.1 Project Information**

* Project English Name: Golden Memories — Multi-generational Family Connection Platform
* Project Vietnamese Name: Golden Memories — Nền tảng kết nối gia đình nhiều thế hệ
* Project Code: GDC (GoldenCare)
* Software Type: Mobile App (React Native), Web App, Backend API, TTS Service

### **1.2 Project Team**

#### **Team**

| Full Name | Role | Email | Mobile |
| :---- | :---- | :---- | :---- |
| Tai Do | Leader / Developer | taidotien12358@gmail.com | *(cập nhật sau)* |
| *(thành viên 2)* | Member | *(cập nhật sau)* | *(cập nhật sau)* |
| *(thành viên 3)* | Member | *(cập nhật sau)* | *(cập nhật sau)* |

***Table 1.2-1 Project Team***

#### **Supervisor**

| Full Name | Role | Email |
| :---- | :---- | :---- |
| *(cập nhật sau)* | Supervisor | *(cập nhật sau)* |

***Table 1.2-2 Supervisor***

## **2. Product Background**

### **2.1 Global Overview**

#### **2.1.1. Population aging is a global megatrend — and a family problem, not just a healthcare problem**

According to the United Nations and the World Health Organization, the number of people aged 60 and over worldwide is projected to double by 2050, exceeding two billion. Most policy discussion focuses on healthcare and pensions, yet research in gerontology consistently shows that the strongest predictor of well-being in later life is not medical access alone but **social connectedness** — the frequency and quality of contact with family members. Loneliness among the elderly has been described by health authorities as having a mortality impact comparable to smoking or obesity.

At the same time, urbanization and labor migration are physically separating generations at an unprecedented rate. Adult children move to cities or abroad for work; grandparents remain in hometowns. The traditional model in which three generations live under one roof — the primary "technology" for keeping elders connected — is disappearing across Asia.

#### **2.1.2. The digital divide excludes the elderly from the tools families actually use**

Families today share their lives through smartphones: photo streams, group chats, video calls. However, mainstream applications are designed for digitally native users. Small fonts, deep menu hierarchies, gesture-based navigation, ephemeral notifications, and technical language systematically exclude users aged 65+. Studies of smartphone adoption among the elderly show that even when seniors own smartphones, they typically use only 2–3 functions (calls, sometimes a messaging app operated with help), and abandonment rates for new apps are extremely high after the first confusing experience.

The result is an ironic gap: the family generates more shared digital content than ever (photos, milestones, greetings), while the family members who would treasure it most — the grandparents — can access it least.

#### **2.1.3. "Senior-first" design is an emerging global product category**

In response, a global wave of "AgeTech"/"FamilyTech" products has emerged: simplified tablets for seniors (GrandPad), family photo-sharing apps with automatic printing for grandparents (FamilyAlbum), TV-based photo frames, and voice-first interfaces. Common design principles across successful products include: one action per screen, minimum font sizes far above platform defaults, elimination of multi-level menus, warm non-technical language, and a "curator + consumer" model in which a younger family member administers content while the elder simply enjoys it. Golden Memories adopts exactly this model, localized for Vietnam.

#### **2.1.4. Voice and ambient reminders — the last mile for elderly engagement**

Global AgeTech products increasingly deliver information to elders through **push channels that require zero navigation**: home-screen widgets, daily voice announcements, and TV/photo-frame ambient displays. Text-to-speech reminders in the elder's native language ("Hôm nay là ngày giỗ ông") are far more effective than textual notifications, both for accessibility (declining eyesight) and for emotional warmth. This trend directly informs Golden Memories' voice-reminder subsystem.

### **2.2 Viet Nam Background**

#### **2.2.1. Vietnam is aging faster than almost any country in Asia**

Vietnam officially entered the "aging phase" in 2011 and is among the fastest-aging countries in the world. According to the General Statistics Office and UNFPA, people aged 60+ accounted for roughly 12% of the population in 2019 and are projected to reach around 20–25% by 2038–2050. The "golden population" window is closing while the family-support structure is thinning: household size is shrinking, and internal migration (rural → HCMC/Hanoi) means tens of millions of grandparents live far from their grandchildren.

#### **2.2.2. Lunar-calendar family rituals are culturally mandatory — and cognitively demanding**

Vietnamese family life runs on **two calendars simultaneously**. Death anniversaries (ngày giỗ), Lunar New Year (Tết Nguyên Đán), the full moon of the first month (Rằm tháng Giêng), Hùng Kings' Commemoration (Giỗ Tổ), Vu Lan, and Mid-Autumn Festival (Trung Thu) are all determined by the **lunisolar calendar**, whose dates shift every year on the civil (solar) calendar and require leap-month awareness to compute correctly. Missing a ngày giỗ is a serious familial and moral failure; traditionally the elders are the "keepers" of these dates, and this knowledge is being lost as generations disperse. Younger family members genuinely want to uphold these rituals but lack the calendar literacy to track them — a problem general-purpose calendar apps (Google Calendar) do not solve, because they neither store lunar dates natively nor handle leap months.

#### **2.2.3. Elderly health management at home is manual and fragmented**

Vietnamese elders typically manage multiple daily medications, and families coordinate care informally ("Mẹ uống thuốc chưa?" phone calls). There is no shared, family-visible view of whether grandparents took their medicine, drank enough water, or stayed active. Chronic disease prevalence (hypertension, diabetes) among Vietnamese seniors makes daily adherence genuinely consequential, yet the tooling used today is a paper note taped to a cupboard.

#### **2.2.4. Regulatory & digital-transformation context**

- **Nghị định 13/2023/NĐ-CP** on Personal Data Protection establishes obligations for consent, purpose limitation, and protection of personal data — directly applicable to a platform storing family photos, health records, and phone numbers. Golden Memories is designed for compliance (TLS 1.3 in transit, AES-256 at rest, explicit permission explainers in-app).
- **Luật Người cao tuổi (Law No. 39/2009/QH12)** and the National Action Program on the Elderly (2021–2030) encourage products and services that improve the material and spiritual life of the elderly.
- The **National Digital Transformation Program** promotes "digital citizenship for all," explicitly including the elderly as a group to be brought online — validating the market and policy tailwind for elder-accessible software.

#### **2.2.5. Market Demand & User Pain Points**

**a) Elders (Ông bà)**
- Cannot comfortably use mainstream apps (small text, complex navigation, technical/cold language).
- Feel disconnected from grandchildren's lives; photos exist but never reach them.
- Forget medication times; have no simple way to signal daily well-being to the family.

**b) Grandchildren / adult children (Con cháu)**
- Fear missing lunar-calendar obligations (giỗ, lễ); manual year-by-year conversion is error-prone (leap months).
- Photos are scattered across Zalo chats and phone galleries — no family-owned, organized timeline.
- Worry about parents/grandparents' health from afar with no lightweight monitoring channel.
- Willing to pay a modest subscription for storage and peace of mind (the "filial piety economy").

**c) The family as a unit**
- No shared calendar that the whole family sees, with Vietnamese holidays auto-populated.
- No warm, low-friction channel for cross-generation affection (greetings, hearts) that elders can operate with one tap.

### **2.3. Conclusion – Why Golden Memories is needed**

The evidence across Sections 2.1 and 2.2 converges on one conclusion: Vietnamese families need a **single, family-owned platform** that (1) preserves and organizes family memories, (2) automates the lunisolar ritual calendar with correct leap-month math and proactive reminders, (3) provides a genuinely elder-usable interface — not a "senior mode" bolted onto a normal app, but a separate experience obeying strict accessibility rules — and (4) closes the loop on elderly health with medication and activity tracking visible to the family.

General-purpose tools each solve a fragment (Google Photos: storage; Google Calendar: solar events; Zalo: chat) but none solves the **integration**, none handles the lunar calendar natively, and none is operable by a 75-year-old without assistance. Golden Memories is designed precisely for this gap: a "curator + consumer" model where con cháu administer and ông bà simply enjoy — with the widget, the voice reminder, and the one-tap heart as the daily emotional touchpoints.

## **3. Existing Solutions**

### **3.1 FamilyAlbum**

🖼 *(ảnh chụp màn hình sản phẩm — không cần PlantUML)*

**Description:** FamilyAlbum (MIXI Inc., Japan) is one of the world's most popular private family photo-sharing apps, centered on sharing children's photos with grandparents, with unlimited photo storage, automatic monthly albums, and physical photo prints.

**Link:** https://family-album.com/

**Main features:**
* Private family album — invite-only sharing with relatives
* Unlimited photo/video upload, auto-organized by month
* "1-Second Movies" auto-generated recap videos
* Photo prints & photobooks mailed to grandparents
* Comments and reactions from family members

**Pros:**
* Excellent core loop for parents ↔ grandparents photo sharing; proven at scale (tens of millions of users).
* Free unlimited storage removes the biggest adoption barrier.
* Physical prints elegantly reach non-digital grandparents.

**Cons:**
* Child-centric, not elder-centric: no elder-mode UI; grandparents still use the standard interface.
* No calendar function at all — no lunar calendar, no death-anniversary reminders (a hard requirement in Vietnam).
* No health tracking, no greetings/wish system, no voice reminders.
* Not localized for Vietnamese ritual culture; Vietnamese language support is limited.

### **3.2 GrandPad**

🖼 *(ảnh chụp màn hình sản phẩm — không cần PlantUML)*

**Description:** GrandPad is a purpose-built tablet + service for seniors aged 75+, sold with a simplified launcher, large buttons, curated family contacts, photo sharing, video calls, and a family web portal for administration by a younger relative ("Family Admin" model).

**Link:** https://www.grandpad.net/

**Main features:**
* Dedicated senior tablet with large-button, menu-free UI
* Family administrator manages contacts/content via web portal
* Photo sharing, video calls, email read-aloud, games, music
* Built-in cellular connection (no Wi-Fi setup needed)

**Pros:**
* Gold-standard elder UX: one action per screen, huge touch targets, zero configuration for the elder.
* The "curator + consumer" administration model demonstrably works.
* Closed, safe environment (no spam/scam exposure).

**Cons:**
* Requires purchasing dedicated hardware plus a monthly subscription — expensive for the Vietnamese mass market.
* Not available/localized in Vietnam; no Vietnamese language, no lunar calendar, no local payment methods.
* No health/medication tracking as a family-visible feature.
* Family content is locked to the proprietary device ecosystem.

### **3.3 Lịch Vạn Niên (Vietnamese Lunar Calendar apps)**

🖼 *(ảnh chụp màn hình sản phẩm — không cần PlantUML)*

**Description:** A category of highly popular Vietnamese apps (e.g., "Lịch Vạn Niên — Lịch Việt", "Lịch Vạn Niên 2026") providing lunisolar calendar lookup, good/bad day astrology, solar↔lunar conversion, and traditional holiday listings.

**Main features:**
* Month view with dual solar/lunar dates
* Solar ↔ lunar conversion including leap months
* Vietnamese traditional holidays and festival information
* Personal event notes with basic reminders

**Pros:**
* Correct, trusted lunar calendar math; culturally rich content.
* Very familiar to older Vietnamese users; free.

**Cons:**
* Single-user, single-device tools: no family sharing — a giỗ entered on Dad's phone does not appear for anyone else.
* No photo/memory features, no greetings, no health tracking.
* Ad-heavy free apps; cluttered interfaces that are *not* elder-friendly despite the elderly audience.
* No recurrence engine for family events (e.g., "giỗ ông lặp lại hằng năm theo Âm lịch" with reminder N days before, per-event to-do lists, invitee tracking).

**Comparison conclusion:** Each competitor validates one slice of Golden Memories (FamilyAlbum → memory timeline; GrandPad → elder mode + family-admin model; Lịch Vạn Niên → lunar calendar demand), but **no product combines family photo memories + shared lunar-event calendar + elder-first UI + family health tracking + Vietnamese voice reminders** in one platform. That combination is Golden Memories' defensible position.

## **4. Business Opportunity**

### **4.1 Market Gap Analysis**

The Vietnamese market currently offers: (a) global photo tools with no lunar-ritual awareness, (b) single-user lunar calendar apps with no family layer, (c) chat apps (Zalo) where family content sinks and disappears, and (d) no mainstream elder-mode experience at all. Families assemble a fragile workaround from 3–4 tools plus human memory. The gap is an **integrated family platform with the elder as a first-class user** — precisely the intersection none of the incumbents occupy. Furthermore, the emotional jobs-to-be-done (filial piety, ancestor remembrance) are high-stakes and recurring, creating strong retention potential once a family's data (photos, giỗ dates) lives in the product.

### **4.2 Business Opportunity and Market Expansion**

Vietnam has ~27 million households, the majority of which observe lunar-calendar rituals; smartphone penetration exceeds 85% of adults, and the 60+ population — about 12–14 million people — is the fastest-growing segment. The paying customer is not the elder but the adult child (25–45, urban, banked, e-wallet user), who already spends on filial-piety products (gifts, supplements). A freemium "Family Cloud" storage model (Free 1GB / Premium 10GB / Family+ 50GB per family) monetizes the natural growth of a family's photo archive, with MoMo payment matching local habits. Expansion paths: overseas Vietnamese families (remittance-linked gifting), other lunar-calendar cultures in the region, and hardware ambient endpoints (TV/photo-frame widget) later.

### **4.3 Regulatory Drivers**

Nghị định 13/2023/NĐ-CP raises the compliance bar for anyone storing personal data of Vietnamese users, favoring purpose-built, compliant platforms over informal sharing in chat groups. National elderly-care programs (Law 39/2009/QH12; National Action Program on the Elderly 2021–2030) and the National Digital Transformation Program explicitly encourage digital inclusion of seniors, aligning public policy with the product's mission. Data-locality and consent requirements also disadvantage foreign products that have not localized their data practices, giving a compliant local platform an advantage in institutional partnerships (retirement services, hospitals, insurers).

### **4.4 Target Market and Scalability**

Primary target: urban multi-generational families in Hanoi/HCMC where the adult child (the buyer, role `grandchild`) lives apart from parents/grandparents (the beneficiaries, role `elder`). Early adopters: families with a recent giỗ-related "near miss" or a health scare — moments that trigger tool-seeking. The system is architecturally multi-tenant by family group (one user may belong to several families), so growth scales horizontally by family units. The backend (Express + MySQL + object storage with pre-signed uploads and client-side image compression) keeps per-family serving costs low; storage quotas are the natural scaling economics. The same backend serves mobile and web clients through a shared versioned REST API (`/v1`), enabling future clients (TV widget, smart display) without re-architecture.

## **5. Product Vision**

### **5.1 Growth Opportunity**

In the context of Vietnam's accelerated digital transformation and record-speed population aging, the family — not the individual — is the natural unit for the next wave of consumer software. Golden Memories positions itself as the **family's digital hearth**: the shared place where memories accumulate, rituals are never missed, and grandparents are daily participants instead of bystanders. Each of the four core features reinforces the others (a memory feeds the widget; a calendar event triggers a voice reminder; a greeting responds to a health milestone), producing engagement no single-feature competitor can match.

### **5.2 Benefits Expected from the System**

| User Group | Key Benefits |
| :---- | :---- |
| **Elders (Ông bà)** | A one-tap, large-font window into the family's life; daily photo and greeting moments that reduce loneliness; voice reminders in Vietnamese for giỗ/medication; dignity — no need to ask for help operating the app. |
| **Grandchildren (Con cháu)** | Never miss a lunar-calendar obligation (auto conversion, leap-month correct, reminders N days before + morning-of); a permanent, organized family memory archive; remote visibility of grandparents' medication/steps/water; a warm channel for affection (greetings, hearts). |
| **The whole family** | One shared calendar with Vietnamese holidays auto-populated; shared event to-do lists and invitee tracking for organizing a giỗ; multi-family membership supports the real structure of extended families. |
| **Society / partners** | Digital inclusion of the elderly; a compliant (NĐ 13/2023) data platform; future integration surface for elder-care services. |

***Table 5.2-1 Expected Benefits***

### **5.3 Long-term vision**

In the long term, Golden Memories is envisioned to evolve into a **comprehensive multi-generational family platform**:

* **Native home-screen widgets** (iOS WidgetKit / Android Glance) as the zero-navigation daily touchpoint, updated by server push rather than polling.
* **Real health-sensor integration** (Google Fit / Apple HealthKit) replacing manual entry for steps and activity, plus anomaly alerts to the family.
* **Real push notifications** (FCM/APNs) and realtime presence, ambient endpoints (TV app, smart photo frame).
* **AI memory curation** — auto-grouping photos into events, generating yearly "family recap" videos, and voice-cloned greeting playback.
* **Expanded ritual intelligence** — regional festival variants, per-family custom ritual templates, and gift/flower/offering marketplace integrations.
* **Care ecosystem integrations** — telehealth, medication delivery, and insurance partners consuming (consented) health-adherence data.

However, in the **initial phase**, the system deliberately maintains a focused scope: a simple, reliable, and secure platform covering the four core features (widget/home touchpoint, memory timeline, smart lunar calendar, greetings & health) with elder-first UX rules enforced, establishing trust and daily habit before expanding.

## **6. Project Scope & Limitations**

### **6.1 Features Tree**

🖼 **[DIAGRAM REQUIRED — ID: GM-FT-01]**
***Figure 6.1-1 Features Tree*** — PlantUML: `Diagram/GM-FT-01/GM-FT-01.puml`

### **6.2 Major Features**

| Code | Feature Name | Description |
| :---- | :---- | :---- |
| **MF-01** | Authentication & Account | Sign-in via phone + OTP (primary), Google Sign-In (GIS ID token), and email OTP with magic link (code and link in one email, single-use, 10-minute expiry). Role selection at registration (grandchild/elder); user profile (name, real avatar upload with client-side compression, birth date, font-size preference); persistent sessions (JWT access + refresh, MMKV on app / localStorage on web, auto-refresh on 401); logout clears session and family state. |
| **MF-02** | Family Group Management | Create a family (unique random invite code) or join by invite code; one user may belong to multiple families; member list with roles; role management (`admin` / `member` / `elder`) and member removal; family restoration after reinstall via `GET /families`. |
| **MF-03** | Memory Timeline | Create memories (title, description, date, location, cover); real photo upload with client-side compression (thumbnail + full size) via pre-signed upload tokens; timeline grouped by event and filterable by month; memory detail with full-screen photo viewer; auto-refetch on focus. |
| **MF-04** | Smart Lunar Calendar & Events | Dual solar/lunar calendar display (app month view; web Week/Month/Year views with per-period statistics and a lunar-first toggle); create events by solar OR lunar date with two-way auto conversion (leap-month correct, Hồ Ngọc Đức algorithm, 1200–2199); event types (giỗ, birthday, anniversary, festival, other); recurrence engine (daily/weekly/monthly incl. "first Sunday of month"/solar yearly/**lunar yearly**); auto-generated Vietnamese holidays (Tết, Rằm tháng Giêng, Giỗ Tổ, Vu Lan, Trung Thu, 30/4, 1/5, 2/9, Christmas, New Year); shared color/icon categories; reminders N days before + morning-of; per-event to-do lists with type-based suggested templates; per-event invitee lists with status; search; family-shared calendar with a private flag. |
| **MF-05** | Greetings System | Send greetings to one, many, or "the whole family" with occasion and message; template library by occasion (Birthday, Tết, Trung Thu, Vu Lan, 8/3, 20/10, get-well) in styles (warm/humorous/formal); inbox with received/sent tabs; elder one-tap heart/reaction visible to senders; quick "send a heart" from home. |
| **MF-06** | Health Tracking | Steps (goal + progress), water intake (ml goal, add by portion), BMI/TDEE calculator (age auto-derived from stored birth date), medication management (schedules, reminder times, start/end dates) with intake log (taken/skipped); simplified elder medication-reminder screen. |
| **MF-07** | Voice Reminder (TTS) | Server composes today's reminder sentence per family (e.g., "Hôm nay là ngày giỗ ông.") via an 08:00 cron; a Supertonic (ONNX) Vietnamese TTS service renders 16-bit WAV; "Today's reminder" card on web/app shows text with a ▶ play button when audio exists; voice selectable (M1–M5/F1–F5). |
| **MF-08** | Home Widget & Upcoming | "Upcoming" widget logic on home screens: nearest events within N days, falling back to the next nearest event; backend `widget_state` refreshed by a 23:00 nightly cron computing this year's solar dates for lunar events; native home-screen widget module planned (backend endpoint ready). |
| **MF-09** | Elder Mode (UX) | A distinct simplified experience app-wide for role `elder`: minimum 18sp fonts, ≥56×56dp touch targets, max 2 navigation levels, explicit Back buttons, warm non-technical language, WCAG AA 4.5:1 contrast; elder home shows family photo, latest greeting, today's steps, reminders; elders never see payment/storage notices. |
| **MF-10** | Subscription & Payment | Family Cloud plans Free 1GB / Premium 10GB / Family+ 50GB per family; storage usage view; plan selection, payment method, transaction result and history; MoMo gateway + webhook (mock in dev); downgrade never deletes photos — only blocks new uploads when full; payment UI visible to grandchildren only. |
| **MF-11** | Settings & Permissions | Personal profile, general settings, member management, privacy policy; Elder Setup flow; permission explainer screens (camera/notifications/health) before OS prompts. |

***Table 6.2-1 Major Features***

### **6.3 In & Out of Scope**

| In Scope | Out Of Scope |
| :---- | :---- |
| Two-role product (grandchild full UI, elder simplified UI) with RBAC per family group | Public social networking, friend discovery, or content outside the family group |
| Solar↔lunar conversion engine (1200–2199, leap-month correct) implemented in app, web, and server | Astrology content (good/bad days, hoàng đạo hours) as in Lịch Vạn Niên apps |
| Photo memories with client-side compression and pre-signed uploads to object storage | Video upload/streaming and AI auto-curation (long-term vision) |
| Recurring family events incl. lunar-yearly; auto Vietnamese holidays; to-dos; invitees | Automatic gift/flower/offering purchasing integrations |
| In-app widget logic + `widget_state` backend endpoint updated by nightly cron | Native iOS/Android home-screen widget modules (planned, not in this release) |
| Manual health entry (steps, water, BMI, medication) with family visibility | Sensor integration (Google Fit / HealthKit) and medical-device connectivity |
| Vietnamese TTS voice reminders via local Supertonic service | Voice assistants (Alexa/Google Assistant) and speech recognition |
| MoMo payment with webhook (mock in dev) and storage-quota enforcement | ZaloPay/VNPay/bank transfer; refunds/proration workflows |
| SMS OTP (ESMS/Twilio; console in dev), Google Sign-In, email OTP + magic link | Password-based accounts; SSO for enterprises |
| Cron-based reminders updating widget/voice state | Real FCM/APNs push delivery and realtime sync (backend stores tokens; delivery planned) |

***Table 6.3-1 In & Out of Scope***

### **6.4 Limitations & Exclusions**

| Code | Limitation Category | Limitation Description |
| :---- | :---- | :---- |
| **LM-01** | Network dependency | All content and reminders require internet connectivity; there is no offline-first synchronization. App persists auth/family state locally (MMKV) so the session survives restarts, but data actions fail without a connection. |
| **LM-02** | No real push notifications yet | The backend stores push tokens and computes reminder/widget state on cron, but delivery via FCM/APNs is not wired in this release; users see reminders when opening the app/web or via the widget card, not as OS push messages. |
| **LM-03** | No native home-screen widget yet | The "widget" is currently an in-app card driven by the `widget_state` endpoint; the OS-level widget (WidgetKit/Glance + WorkManager/BGTaskScheduler refresh) is a planned native module. |
| **LM-04** | Health data is self-reported | Steps, water, and medication intake are manually entered; no sensor or wearable integration. Data reflects what users log, not ground truth, and must not be treated as medical-grade. |
| **LM-05** | Not a medical device | Health features (BMI/TDEE, medication reminders) are lifestyle support tools only; the system provides no diagnosis, no emergency detection (falls, SOS), and no clinical alerting. Ultimate care responsibility remains with the family. |
| **LM-06** | Lunar calendar range & basis | Conversion is valid for years 1200–2199 using the Hồ Ngọc Đức algorithm (Vietnam time zone). Dates outside this range, other time-zone conventions, or regional calendar variants are unsupported. |
| **LM-07** | TTS quality & availability | Voice reminders depend on the local Supertonic service (`TTS_PROVIDER=http`); if disabled or down, only the text reminder is shown. Synthesized voice quality is model-limited and Vietnamese-only. |
| **LM-08** | Payment provider dependency | Online payment supports MoMo only (mock-confirmed in dev). Subscription lapses downgrade the family to Free immediately (no grace period), locking new uploads over quota but never deleting photos. |
| **LM-09** | Email deliverability | Email OTP/magic-link sign-in depends on SMTP deliverability (dev: console; prod: e.g., Gmail App Password); messages may land in spam. Codes/links are single-use and expire in 10 minutes. |
| **LM-10** | Third-party sign-in dependency | Google Sign-In requires a configured `GOOGLE_CLIENT_ID` and Google service availability; the button auto-hides when unconfigured. |
| **LM-11** | Storage mode in dev | Development stores photos on local disk (`server/uploads`, served at `/static`); durability/CDN properties apply only when switched to Cloudflare R2 in production configuration. |
| **LM-12** | Elder adoption still requires initial setup by family | The elder experience is one-tap, but account creation, family joining, and device installation require a grandchild's assistance (by design, per the curator model). |
| **LM-13** | Single language | UI and TTS are Vietnamese-only in this release. |
| **LM-14** | Test coverage | Automated tests currently focus on the lunar-calendar utility; broader unit/integration/UI coverage is future work (see Part V). |

***Table 6.4-1 Limitations & Exclusions***

---

# **II. Project Management Plan**

## **1. Management Approach**

🖼 **[DIAGRAM REQUIRED — ID: GM-PM-01]**
***Figure 2.1 – Management Approach*** — PlantUML: `Diagram/GM-PM-01/GM-PM-01.puml`

### **Project Process**

The development of Golden Memories — spanning four deliverable platforms (mobile app, web app, backend API, TTS service) and a culturally sensitive elder UX that demands frequent validation with real users — requires a flexible and sustainable management approach. The project adopts a **hybrid Iterative & Incremental model**.

The system is divided into functional subsystems aligned with the Major Features (MF-01…MF-11). Each subsystem is developed through short iterations of planning → implementation → verification (TypeScript checks `tsc --noEmit` on all packages, web `npm run build`, Jest tests for the lunar-calendar core) → evaluation with users (especially elder-mode screens). Increments were sequenced by priority: (1) foundation — auth, family groups, API layer, persistence; (2) memory timeline with real photo upload; (3) the Lunar Calendar expansion (nine sub-features per the internal `Commad.md` specification); (4) greetings and health; (5) subscription/payment; (6) voice reminders and web redesign ("Ấm Gia Đình" identity). Idempotent DB migrations (001–006) allow every increment to be applied safely to any environment, and dev-mode providers (console OTP/email, mock payment, local storage) let each iteration run end-to-end without external accounts.

---

# **III. Software Requirement Specification**

## **1.1 System Context**

Golden Memories is composed of two complementary clients sharing one backend, plus an internal TTS service.

The **Mobile App** (React Native) serves the family's daily companions. Grandchildren create and manage the family group, upload compressed memory photos, create solar/lunar events, send greetings, and manage subscriptions. Elders use the simplified elder-mode screens to view the latest memories and greetings, react with a heart, follow medication reminders, and log daily health. The **Web App** (React + Vite, "Ấm Gia Đình" visual identity) offers the same feature set for grandchildren on desktop, plus Google Sign-In and email OTP sign-in flows.

The **Backend API** (Express + TypeScript + MySQL, versioned at `/v1`) integrates with external services: an **SMS Provider** (ESMS.vn/Twilio) for OTP delivery, an **SMTP service** for email OTP + magic links, **Google Identity Services** for ID-token verification, the **MoMo payment gateway** (transaction initiation + confirmation webhook), **Cloudflare R2 object storage** for photos (pre-signed uploads; local disk in dev), and the internal **Supertonic TTS service** for Vietnamese voice reminders. Two scheduled jobs run daily: 23:00 recomputes each family's `widget_state` (including this-year solar dates of lunar events) and 08:00 composes the day's voice reminder per family. Push delivery (FCM/APNs) and health platforms (Google Fit/HealthKit) are planned integrations — the backend already stores push tokens.

🖼 **[DIAGRAM REQUIRED — ID: GM-CTX-01]**
***Figure 1.1 – System Context Diagram*** — PlantUML: `Diagram/GM-CTX-01/GM-CTX-01.puml`

### **Description**

| External Entity | Input to System Data Flow | Output from System Data Flow | Description |
| :---- | :---- | :---- | :---- |
| **Grandchild (Con cháu)** | Family setup & invite management, memory photos & metadata, event definitions (solar/lunar, recurrence, to-dos, invitees), greetings, health entries, plan purchase | Timeline & calendar views, upcoming-event widget data, greeting statuses & elder reactions, family health overview, storage usage & transaction history | Sets up and curates the family's digital life; the paying customer. |
| **Elder (Ông bà)** | Heart/reactions, daily health logs (steps, water, medication taken/skipped) | Latest memories & greetings, large-font reminders (events, medication), today's voice reminder audio | Consumes content through the simplified elder-mode interface. |
| **SMS Provider (ESMS.vn / Twilio)** | Delivery status | OTP send request (phone, code) | Delivers sign-in OTP codes via SMS; `console` mode in dev. |
| **SMTP Email Service** | Delivery status | Email containing 6-digit code + magic link | Delivers email OTP sign-in messages; `console` mode in dev. |
| **Google Identity Services** | Verified ID token payload (sub, email, name) | ID token verification request | Verifies Google Sign-In tokens; account auto-created/linked by email. |
| **MoMo Payment Gateway** | Payment confirmation (webhook), transaction result | Payment initiation request (amount, order info) | Processes subscription payments; `mock` mode in dev auto-confirms. |
| **Cloudflare R2 Object Storage** | Stored object URLs | Pre-signed upload requests, photo objects (thumbnail + full) | Durable photo storage & delivery; local disk (`/static`) in dev. |
| **Supertonic TTS Service** | 16-bit WAV audio | Vietnamese reminder sentence + voice selection | Synthesizes the daily voice reminder (internal HTTP service, port 7788). |
| **Push Service (FCM/APNs)** *(planned)* | Delivery receipts | Reminder push payloads | Real push delivery for reminders & widget refresh (tokens already stored). |
| **Health Platform (Google Fit / HealthKit)** *(planned)* | Step & activity data | Data read requests (with consent) | Replaces manual step entry with sensor data. |

***Table 1.1 – Context Diagram Description***

## **1.2 Main Workflows**

The system has many flows (sign-in, join family, upload memory, send greeting, purchase plan…); in this report we illustrate **one** core flow — the flow that most distinguishes Golden Memories.

### **1.2.1 Lunar Event Reminder Daily Flow (Giỗ/Festival Reminder Execution)**

🖼 **[DIAGRAM REQUIRED — ID: GM-WF-01]**
***Figure 1.2.1 – Lunar Event Reminder Daily Flow*** — PlantUML: `Diagram/GM-WF-01/GM-WF-01.puml`

| Step | Step Name | Detailed Description | Role | Note |
| :---: | :---- | :---- | :---: | :---- |
| 1 | Create Lunar Event | Grandchild creates an event (e.g., "Giỗ ông") entering either the solar or the lunar date; the client converts two-way automatically and stores BOTH `solar_date` and `lunar_month`/`lunar_day`/`is_leap_month`, plus recurrence (`lunar yearly`), reminder offset (N days), category, to-dos, invitees. | Grandchild | Start of flow; BR: both calendars always stored |
| 2 | Auto-generate Holidays | Independently of user input, the system generates Vietnamese holidays (Tết, Rằm tháng Giêng, Giỗ Tổ, Vu Lan, Trung Thu, 30/4, 1/5, 2/9, Christmas, New Year) correctly for each year. | System | No user action needed |
| 3 | Nightly Occurrence Expansion (23:00) | Cron job converts each lunar recurring event to its solar occurrence(s) for the current window (leap-month aware), finds each family's upcoming events within N days (with nearest-next fallback), and updates `widget_state`. | System | Cron 23:00 |
| 4 | Compose Morning Reminder (08:00) | Cron job composes today's reminder sentence per family (e.g., "Hôm nay là ngày giỗ ông.") and stores it in `voice_reminders`. | System | Cron 08:00 |
| 5 | Synthesize Voice | If `TTS_PROVIDER=http`, the backend calls the Supertonic service to synthesize the sentence into a WAV file, saved to storage and served via `/static`. | System | Optional; text-only if TTS off |
| 6 | Surface Reminders | "Today's reminder" card (text + ▶ play button) and the "Upcoming" widget appear on grandchild home, elder home, and web dashboard. Reminder N-days-before also surfaces per event settings. | System | Elder sees large-font warm wording |
| 7 | Elder Listens / Views | Elder taps ▶ once to hear the Vietnamese voice reminder (app opens system player; web uses `<audio>`). | Elder | 1 tap = 1 action rule |
| 8 | Family Prepares Event | Grandchildren open the event: tick off the to-do checklist (suggested by event type — e.g., Giỗ → buy flowers, fruit, order chicken, invite relatives) and update invitee statuses (not invited/invited/coming/not coming). | Grandchild | Shared across family |
| 9 | Event Day | On the day, the morning reminder names the event; the widget shows it as "today". After the day passes, the next occurrence (next lunar year) is computed automatically. | System | Loop back to Step 3 for next cycle |

***Table 1.2.1 – Lunar Event Reminder Daily Flow Description***

## **2.1. User Requirements**

### **2.1.1 Generation – Specification**

🖼 **[DIAGRAM REQUIRED — ID: GM-ACT-01]**
***Figure 2.1.1 – Actor Generalization Diagram*** — PlantUML: `Diagram/GM-ACT-01/GM-ACT-01.puml`

All authenticated actors specialize the abstract **User** actor (authentication, own profile). Within a family group, RBAC distinguishes **Grandchild-Admin**, **Grandchild-Member**, and **Elder**. The **Guest** actor covers pre-authentication capabilities, and **System (Scheduler)** models the cron-driven behaviors.

### **2.1.2 Actors**

| # | Actor | Description |
| :---: | :---- | :---- |
| 1 | Guest | Unauthenticated visitor: signs in / registers via phone OTP, Google, or email OTP + magic link; views the public policy pages. |
| 2 | User (abstract) | Any authenticated person: manages own profile (name, avatar, birth date, font size), sessions, and family membership list; may belong to multiple families. |
| 3 | Grandchild – Admin | The family creator/curator: full UI; manages the family (invite code, member roles, removal), all content features, and sees subscription/payment and storage screens. |
| 4 | Grandchild – Member | A regular younger-generation member: full UI for memories, calendar/events, greetings, health; cannot change member roles or remove members. |
| 5 | Elder (Ông bà) | The elderly end-user: simplified elder-mode UI only; views memories/greetings, reacts with a heart, follows reminders, logs daily health; never sees payment or storage notices. |
| 6 | System (Scheduler) | Internal actor: 23:00 widget-state cron, 08:00 voice-reminder cron, holiday auto-generation, recurrence expansion, TTS synthesis, payment webhook processing. |

***Table 2.1.2 – Actor Description***

### **2.1.3 Use Case Diagrams**

#### **2.1.3.1 UCs for User (common)**

🖼 **[DIAGRAM REQUIRED — ID: GM-UC-00]**
***Figure 2.1.3.1 – Common User Use Cases*** — PlantUML: `Diagram/GM-UC-00/GM-UC-00.puml`

Covers: Sign in (phone OTP / Google / email OTP + magic link), Complete profile, Select role, Manage own profile & avatar, Set font size, Create family, Join family by invite code, Switch/restore family, Log out.

#### **2.1.3.2 UCs for Guest**

🖼 **[DIAGRAM REQUIRED — ID: GM-UC-04]**
***Figure 2.1.3.2 – Guest Use Cases*** — PlantUML: `Diagram/GM-UC-04/GM-UC-04.puml`

Covers: Request phone OTP, Verify OTP, Sign in with Google, Request email OTP, Verify email code, Open magic link, View privacy policy.

#### **2.1.3.3 UCs for Grandchild (Admin)**

🖼 **[DIAGRAM REQUIRED — ID: GM-UC-01]**
***Figure 2.1.3.3 – Grandchild (Admin) Use Cases*** — PlantUML: `Diagram/GM-UC-01/GM-UC-01.puml`

Adds to Member capabilities: Manage invite code, Change member roles, Remove member, plus all Member use cases below.

#### **2.1.3.4 UCs for Grandchild (Member)**

🖼 **[DIAGRAM REQUIRED — ID: GM-UC-02]**
***Figure 2.1.3.4 – Grandchild (Member) Use Cases*** — PlantUML: `Diagram/GM-UC-02/GM-UC-02.puml`

Covers: Create memory & upload photos, Browse timeline / memory detail, Create solar/lunar event (recurrence, category, private flag), Manage event to-dos & invitees, Search events, Browse calendar (Week/Month/Year, lunar toggle), Send greeting (templates, multi-recipient), View greeting statuses, Track health (steps, water, BMI/TDEE, medications), View family health, Choose plan & pay (MoMo), View storage usage & transactions.

#### **2.1.3.5 UCs for Elder**

🖼 **[DIAGRAM REQUIRED — ID: GM-UC-03]**
***Figure 2.1.3.5 – Elder Use Cases*** — PlantUML: `Diagram/GM-UC-03/GM-UC-03.puml`

Covers: View family photo & latest memories, View latest greeting, React with heart, Listen to today's voice reminder, View today's reminders (events), Follow medication reminder & mark taken/skipped, Log steps/water, View own health summary.

## **3. Functional Requirements**

### **3.1.1 Screens Flow**

**Explain – Mobile:** the app starts at Splash (session restore from MMKV + family restore via `GET /families`) → Auth stack (PhoneInput → OTPVerify → CompleteProfile → CreateFamily/JoinFamily) → Main bottom tabs; the tab structure and screen set differ by role (grandchild vs elder mode).

**Explain – Web:** the SPA routes from Login (tabs SĐT/Email + Google button) → OTP/email verification (`/email-otp`, `/verify-email?token=`) → family setup → sidebar layout with pages per domain (Home, Memories, Calendar, Greetings, Health, Plans, Settings).

#### **3.1.1.1 Screens Flow for Grandchild (Mobile App)**

🖼 **[DIAGRAM REQUIRED — ID: GM-SF-01]**
***Figure 3.1.1.1 – Grandchild Mobile Screens Flow*** — PlantUML: `Diagram/GM-SF-01/GM-SF-01.puml`

#### **3.1.1.2 Screens Flow for Elder (Mobile App)**

🖼 **[DIAGRAM REQUIRED — ID: GM-SF-02]**
***Figure 3.1.1.2 – Elder Mobile Screens Flow*** — PlantUML: `Diagram/GM-SF-02/GM-SF-02.puml`

#### **3.1.1.3 Screens Flow for Web App**

🖼 **[DIAGRAM REQUIRED — ID: GM-SF-03]**
***Figure 3.1.1.3 – Web App Screens Flow*** — PlantUML: `Diagram/GM-SF-03/GM-SF-03.puml`

### **3.1.2 Non-screen Functions**

| # | Feature | System Function | Description |
| :---- | :---- | :---- | :---- |
| 1 | OTP Dispatch | SMS/Email OTP sending | Generates single-use OTP codes (SMS) and email code+magic-link pairs (10-minute expiry, single use, table `email_otp_codes`); providers pluggable (`console` in dev, ESMS/Twilio & SMTP in prod). |
| 2 | Session Management | JWT refresh rotation | Issues access + refresh tokens; API clients auto-refresh on 401 via interceptor; refresh tokens stored server-side (`refresh_tokens`). |
| 3 | Widget State | Nightly widget cron (23:00) | Expands recurring events (incl. lunar-yearly, leap-month aware), computes each family's upcoming events with nearest-next fallback, writes `widget_state`. |
| 4 | Voice Reminder | Morning reminder cron (08:00) | Composes today's Vietnamese reminder sentence per family; optionally calls Supertonic TTS to render WAV; stores in `voice_reminders`. |
| 5 | Holiday Generation | Vietnamese holiday auto-population | Generates lunar & solar national/traditional holidays correctly for each year without user input. |
| 6 | Photo Pipeline | Pre-signed upload & static serving | Issues upload tokens (`upload_tokens`); accepts client-compressed thumbnail + full images; serves via R2 or local `/static`. |
| 7 | Payment Webhook | MoMo confirmation processing | Receives gateway confirmation, updates `transactions` and `subscriptions`, applies storage quota; `mock` provider auto-confirms in dev. |
| 8 | Quota Enforcement | Storage limit check on upload | Blocks new uploads when the family exceeds its plan quota; never deletes existing photos on downgrade. |

***Table 3.1.2 – Non-screen Functions Description***

### **3.1.3 Entity Relationship Diagram**

🖼 **[DIAGRAM REQUIRED — ID: GM-ERD-01]**
***Figure 3.1.3 – Entity Relationship Diagram*** — PlantUML: `Diagram/GM-ERD-01/GM-ERD-01.puml`

| # | Entity | Description |
| :---: | :---- | :---- |
| 1 | **users** | All accounts across roles; phone (nullable since Google/email sign-in), email, google_id, name, avatar, birth_date, font-size preference. |
| 2 | **otp_codes** | Single-use SMS OTP codes with expiry for phone sign-in. |
| 3 | **email_otp_codes** | Email sign-in artifacts: 6-digit code + magic-link token, single-use, 10-minute expiry. |
| 4 | **refresh_tokens** | Server-side refresh-token sessions for JWT renewal. |
| 5 | **families** | Family groups with unique random invite codes. |
| 6 | **family_members** | Junction users↔families with role (`admin`/`member`/`elder`) and join date; a user may belong to multiple families. |
| 7 | **memories** | Memory events on the timeline: title, description, date, location, cover. |
| 8 | **photos** | Photos belonging to a memory; thumbnail + full URLs and sizes. |
| 9 | **upload_tokens** | Pre-signed upload grants for the photo pipeline. |
| 10 | **calendar_events** | Family events storing BOTH solar_date and lunar_month/lunar_day/is_leap_month; type, recurrence fields (interval/weekday/week-of-month/end-date), category_id, is_private, reminder settings. |
| 11 | **event_categories** | Family-shared color/icon categories (defaults + custom). |
| 12 | **event_todos** | Per-event checklist items (with type-based suggested templates), completion state. |
| 13 | **event_invitees** | Per-event invitee list with status (not invited/invited/coming/not coming). |
| 14 | **voice_reminders** | Daily composed reminder sentence per family + audio URL when synthesized. |
| 15 | **greetings** | Greetings from sender to recipient(s)/whole family: occasion, message, elder reaction state. |
| 16 | **greeting_templates** | Seeded template library by occasion & style (UNIQUE-constrained to keep seeding idempotent). |
| 17 | **health_records** | Daily health entries per user: steps, water, weight/height inputs for BMI/TDEE. |
| 18 | **medications** | Medication schedules: name, dose, reminder times, start/end dates. |
| 19 | **medication_logs** | Intake journal per medication occurrence: taken/skipped with timestamp. |
| 20 | **subscriptions** | Family's current plan (Free/Premium/Family+), status, period. |
| 21 | **transactions** | Payment transactions with gateway (MoMo) references and results. |
| 22 | **widget_state** | Per-family precomputed upcoming-events payload refreshed by the 23:00 cron. |

***Table 3.1.3 – ERD Description***

---

# **IV. Software Design Description**

## **1. System Design**

### **1.1 System Architecture**

#### **1.1.1 Technology Architecture Diagram**

Golden Memories runs as a small, self-hostable stack. Both clients — the React Native 0.76 mobile app and the React 18 + Vite web app — speak to a single Express + TypeScript REST API (`/v1`) over HTTPS. MySQL 8 is the system of record (idempotent SQL migrations 001–006); photos live in object storage (Cloudflare R2 in production, local disk + `/static` in dev) and are uploaded directly by clients using short-lived pre-signed tokens after client-side compression (mobile: image-resizer; web: Canvas). A separate Node process hosts the Supertonic ONNX Vietnamese TTS engine behind an internal HTTP endpoint (port 7788). Scheduled jobs run inside the API process (23:00 widget state, 08:00 voice reminders). Production deployment targets a home mini PC (Ubuntu Server) behind a Cloudflare Tunnel with the domain `taido.fun` — no open router ports, HTTPS terminated by Cloudflare — run either via Docker Compose or PM2 (`gc-api`, `gc-web`, `gc-tts`). External SaaS integrations: ESMS/Twilio (SMS OTP), SMTP (email OTP), Google Identity Services, MoMo. The whole stack is open-source-based and budget-friendly.

🖼 **[DIAGRAM REQUIRED — ID: GM-ARC-01]**
***Figure 1.1.1 – Technology Architecture Diagram*** — PlantUML: `Diagram/GM-ARC-01/GM-ARC-01.puml`

#### **1.1.2 Software Architecture Diagram**

The backend deliberately follows a **Layered Architecture** (Routes/Controllers → Services/Business Logic → Data Access → MySQL) with pluggable provider adapters (storage: `local|r2`; SMS: `console|esms|twilio`; email: `console|smtp`; payment: `mock|momo`; TTS: `none|http`) selected by environment variables — this is what lets every feature run end-to-end in dev with zero external accounts. Clean Architecture-style abstraction layers were considered disproportionate for the team size; the accepted trade-off is tighter coupling between layers in exchange for development speed and readability. Both frontends mirror each other structurally: a thin **service layer** (axios + JWT refresh interceptor) → **Zustand stores** (one per domain, actions inside the store) → **presentation** (screens/pages by domain + shared components + theme tokens). Shared domain logic that must agree across all three packages — notably the Hồ Ngọc Đức solar↔lunar conversion — is implemented as a self-contained utility replicated in app, web, and server.

🖼 **[DIAGRAM REQUIRED — ID: GM-ARC-02]**
***Figure 1.1.2 – Software Architecture Diagram*** — PlantUML: `Diagram/GM-ARC-02/GM-ARC-02.puml`

### **1.2 Package Diagram**

#### **1.2.1 Backend Package Diagram**

🖼 **[DIAGRAM REQUIRED — ID: GM-PKG-01]**
***Figure 1.2.1 – Backend Package Diagram*** — PlantUML: `Diagram/GM-PKG-01/GM-PKG-01.puml`

***Package Descriptions***

| No | Package | Description |
| :---- | :---- | :---- |
| 1 | routes | Express routers per domain (auth, families, memories, calendar, greetings, health, subscriptions, widget, uploads); versioned under `/v1`; input validation and auth middleware attachment. |
| 2 | middlewares | Cross-cutting HTTP concerns: JWT authentication, error handling, request logging, webhook signature checks. |
| 3 | services | Business logic per domain: OTP issuing/verification (SMS + email + Google token verify), family membership rules, memory/photo pipeline, calendar recurrence + holiday generation, greeting delivery, health aggregation, subscription/quota rules. |
| 4 | providers | Pluggable adapters chosen by `.env`: storage (`local`/`r2`), sms (`console`/`esms`/`twilio`), email (`console`/`smtp` via nodemailer), payment (`mock`/`momo`), tts (`none`/`http` Supertonic). |
| 5 | db | mysql2 connection pool, query helpers, and the idempotent migration/seed runners (`npm run migrate` / `npm run seed`, files 001–006). |
| 6 | cron | Scheduled jobs: 23:00 widget-state recomputation (lunar→solar expansion, upcoming events with fallback) and 08:00 voice-reminder composition + optional TTS synthesis. |
| 7 | utils | Shared helpers, most importantly `lunarCalendar` (solar↔lunar, leap months, 1200–2199) and reminder-sentence composition. |
| 8 | config | Environment loading and typed settings (DB, JWT, providers, `PUBLIC_BASE_URL`). |

***Table 1.2.1 – Backend Package Table***

#### **1.2.2 Web Frontend Package Diagram**

🖼 **[DIAGRAM REQUIRED — ID: GM-PKG-02]**
***Figure 1.2.2 – Web Package Diagram*** — PlantUML: `Diagram/GM-PKG-02/GM-PKG-02.puml`

***Package Descriptions***

| No | Package | Description |
| :---- | :---- | :---- |
| 1 | pages | Route-level pages by domain (Login/EmailOtp/VerifyEmail, Home, Memories, Calendar with Week/Month/Year views, Greetings, Health incl. BMI, Plans, Settings/Profile) — the web equivalent of the app's `screens/`. |
| 2 | components | Shared UI: `PageHeader`, `EmptyState`, `Card`, `Button`, `Input`, `Badge`, `Avatar`, `LazyImage` (lazy-load + shimmer + error fallback + `children` frame slot), `Modal`, `Spinner`, `Layout` (wood-texture sidebar/header). |
| 3 | store | Zustand stores per domain (auth with localStorage persistence, family, memories, calendar, greetings, health, subscription). |
| 4 | services | Axios API layer mirrored 1-1 with the backend routes; JWT refresh interceptor shared behavior with the app. |
| 5 | utils | `lunarCalendar` (same algorithm as app/server), `imageResize` (Canvas-based client compression: memories 2 sizes ~400px/~1600px, avatar ~400px), date helpers. |
| 6 | styles / tailwind.config | "Ấm Gia Đình" design tokens (peach-orange `#C2410C`, brass `#A66A00`, sage) — colors, brown shadows, fonts, wood-texture assets in `public/wood/`; never mixed with the mobile blue palette. |

***Table 1.2.2 – Web Package Table***

#### **1.2.3 Mobile Package Diagram**

🖼 **[DIAGRAM REQUIRED — ID: GM-PKG-03]**
***Figure 1.2.3 – Mobile Package Diagram*** — PlantUML: `Diagram/GM-PKG-03/GM-PKG-03.puml`

***Package Descriptions***

| No | Package | Description |
| :---- | :---- | :---- |
| 1 | screens | Screens by domain: auth (PhoneInput, OTPVerify, CompleteProfile, CreateFamily/JoinFamily), home (grandchild + elder variants), timeline (Timeline, CreateMemory, UploadPhotos, MemoryDetail), calendar, greetings (TemplateBrowser, ComposeGreeting), health (Steps/BMI/Water/Medication), subscription, settings, elder screens. |
| 2 | navigation | Type-safe React Navigation 6 setup: RootStack (Auth/Main) → MainTab (Home, Appointment/Calendar, Medication, Profile) with nested stacks; param lists in `navigation/types.ts`; screens use `useNavigation`/`useRoute` hooks (no prop injection). |
| 3 | components | Reusable UI: Button, Card, Avatar, ElderText, EmptyState, ErrorState, GreetingCard, HealthStat, LoadingScreen, PermissionExplainer, ProgressBar. |
| 4 | store | Zustand stores (`useAuthStore` persisted via MMKV with `hasHydrated`, `useFamilyStore` persisted, `useMemoryStore`, `useHealthStore`, `useWidgetStore`) + `loadFamily` helper for multi-device restore. |
| 5 | services | `apiClient` (axios + refresh interceptor, `BASE_URL` from react-native-config `.env`) and domain services: auth, family, memory, calendar, greeting, health, subscription, widget, permission, photoService (picker + resize + presigned upload). |
| 6 | theme | Design tokens: `colors.ts` (blue identity `#2563EB` + tints), `spacing.ts`, `typography.ts` (elder-mode scaling ≥18sp). |
| 7 | utils | `lunarCalendar` (tested), `logger` (no-op in production), `useElderMode` hook. |

***Table 1.2.3 – Mobile Package Table***

## **2. Database Design**

🖼 **[DIAGRAM REQUIRED — ID: GM-DB-01]**
***Figure 2.1 – Database Design (tables & columns)*** — PlantUML: `Diagram/GM-DB-01/GM-DB-01.puml`

***Table Descriptions*** (MySQL 8; created by idempotent migrations 001–006)

| No | Table | Description |
| :---- | :---- | :---- |
| 1 | users | Accounts: name, `phone` (nullable since 004), `email`, `google_id` (UNIQUE), avatar_url, `birth_date` (003, drives BMI/TDEE age), role preference, font-size setting. |
| 2 | otp_codes | SMS OTP codes: phone, code, expiry, used flag. |
| 3 | email_otp_codes | Email sign-in: email, 6-digit code, magic-link token, expiry (10 min), single-use (006). |
| 4 | refresh_tokens | Refresh sessions per device with token hash and expiry. |
| 5 | families | Family group: name, unique invite code, creator. |
| 6 | family_members | user_id + family_id + role (`admin`/`member`/`elder`) + joined_at; supports multi-family membership. |
| 7 | memories | Timeline events: family_id, title, description, memory date, location, cover photo. |
| 8 | photos | memory_id, thumbnail_url + full_url, byte sizes (quota accounting), uploader. |
| 9 | upload_tokens | Pre-signed upload grants: target keys, expiry, used flag. |
| 10 | calendar_events | family_id, title, type (giỗ/birthday/anniversary/festival/other), `solar_date` + `lunar_month`/`lunar_day`/`is_leap_month`, recurrence (`recurrence_interval`, `recurrence_weekday`, `recurrence_week_of_month`, `recurrence_end_date`), `category_id`, `is_private`, reminder offset & morning flag, creator. |
| 11 | event_categories | family_id, name, color, icon; seeded defaults + user-created. |
| 12 | event_todos | event_id, content, done flag; created from type-based suggestion templates or manually. |
| 13 | event_invitees | event_id, invitee name, status enum (not invited/invited/coming/not coming). |
| 14 | voice_reminders | family_id, date, composed sentence, audio URL (nullable until synthesized), voice id. |
| 15 | greetings | family_id, sender_id, recipient scope (one/many/all), occasion, message, reaction (heart) state, read state. |
| 16 | greeting_templates | Occasion + style + content; UNIQUE constraint (005) keeps `npm run seed` idempotent. |
| 17 | health_records | user_id, date, steps, water_ml, weight/height snapshots for BMI/TDEE. |
| 18 | medications | user_id, name, dosage, reminder times, start/end dates. |
| 19 | medication_logs | medication_id, scheduled slot, status (taken/skipped), logged_at. |
| 20 | subscriptions | family_id, plan (free/premium/family_plus), status, current period start/end. |
| 21 | transactions | family_id, plan, amount, provider (momo/mock), gateway reference, status, timestamps. |
| 22 | widget_state | family_id, JSON payload of upcoming events (with this-year solar dates), refreshed nightly. |

***Table 2.1 – Database Description Table***

## **3. Detailed Design**

The system has many detailed designs; this report illustrates the **overall class diagram** and **three representative feature designs**, each with a class diagram and a sequence diagram.

### **Overall Class diagram**

🖼 **[DIAGRAM REQUIRED — ID: GM-CLS-00]**
***Figure 3.0 – Overall Class Diagram*** — PlantUML: `Diagram/GM-CLS-00/GM-CLS-00.puml`

### **3.1 Create Memory & Upload Photos**

The defining content flow: a grandchild picks/takes photos, the client compresses them into two renditions (thumbnail + full), requests pre-signed upload tokens, uploads both files directly to storage, then saves the memory metadata; the timeline refetches on focus so the new memory appears immediately. Quota is enforced at token issuing time.

#### **Class diagram**

🖼 **[DIAGRAM REQUIRED — ID: GM-CLS-01]**
***Figure 3.1.1 – Create Memory & Upload Photos Class Diagram*** — PlantUML: `Diagram/GM-CLS-01/GM-CLS-01.puml`

#### **Sequence diagram**

🖼 **[DIAGRAM REQUIRED — ID: GM-SEQ-01]**
***Figure 3.1.2 – Create Memory & Upload Photos Sequence Diagram*** — PlantUML: `Diagram/GM-SEQ-01/GM-SEQ-01.puml`

### **3.2 Create Lunar Event & Daily Reminder**

The defining domain flow: two-way solar↔lunar conversion at input time, storage of both calendars plus leap-month flag, recurrence expansion and holiday generation by the nightly cron, morning voice-reminder composition and TTS synthesis, and surfacing on widgets/home cards.

#### **Class diagram**

🖼 **[DIAGRAM REQUIRED — ID: GM-CLS-02]**
***Figure 3.2.1 – Lunar Event & Reminder Class Diagram*** — PlantUML: `Diagram/GM-CLS-02/GM-CLS-02.puml`

#### **Sequence diagram**

🖼 **[DIAGRAM REQUIRED — ID: GM-SEQ-02]**
***Figure 3.2.2 – Lunar Event & Reminder Sequence Diagram*** — PlantUML: `Diagram/GM-SEQ-02/GM-SEQ-02.puml`

### **3.3 Send Greeting & Elder Reaction**

The defining emotional flow: a grandchild composes a greeting (optionally from an occasion/style template) to one, many, or the whole family; the elder sees it as the latest greeting on the elder home and reacts with a one-tap heart; senders see the reaction status.

#### **Class diagram**

🖼 **[DIAGRAM REQUIRED — ID: GM-CLS-03]**
***Figure 3.3.1 – Greeting & Reaction Class Diagram*** — PlantUML: `Diagram/GM-CLS-03/GM-CLS-03.puml`

#### **Sequence diagram**

🖼 **[DIAGRAM REQUIRED — ID: GM-SEQ-03]**
***Figure 3.3.2 – Greeting & Reaction Sequence Diagram*** — PlantUML: `Diagram/GM-SEQ-03/GM-SEQ-03.puml`

---

# **V. Software Testing Documentation**

## **1. Test Strategy**

### **1.1 Test Levels**

#### **Level 1: Unit Testing**

| Property | Details |
| :---- | :---- |
| Framework | Jest (react-native preset) |
| Language | TypeScript (ts-jest / babel-jest) |
| Current Coverage | Lunar calendar core (`src/utils/__tests__/lunarCalendar` — solar↔lunar conversion incl. leap months, boundary years) |
| Planned Coverage | Recurrence expansion, holiday generation, quota rules, reminder composition, store actions |
| Test Types | Normal / Abnormal / Boundary (boundary emphasis on leap months & year range 1200–2199) |
| Command | `npm test` |

***Table 5.1.1 – Unit Testing***

The lunar-calendar utility is the highest-risk pure logic in the system (an off-by-one or leap-month error silently corrupts every giỗ reminder), so it was prioritized for automated tests and is replicated identically across app, web, and server. Static type checking acts as a second unit-level gate: `npx tsc --noEmit` must pass with 0 errors on all three packages before any increment is considered done (web additionally requires `npm run build`).

#### **Level 2: Integration Testing**

Integration tests validate the API layer against a real MySQL database using the dev-mode providers (console OTP/email, mock payment, local storage), which make every external dependency deterministic and inspectable from the terminal.

| Property | Details |
| :---- | :---- |
| Tool | REST client (Postman / curl) against `http://localhost:3000/v1` |
| Database | Local MySQL 8, schema via `npm run migrate` (idempotent 001–006) + `npm run seed` |
| Auth Method | JWT Bearer (access + refresh) obtained through the console-OTP flow |
| Key Scenarios | OTP sign-in (SMS/email/Google), family create/join/restore, presigned upload round-trip, event CRUD incl. lunar recurrence, greeting send/react, plan purchase with mock webhook, quota lock |

***Table 5.1.2 – Integration Testing***

#### **Level 3: System Testing (UI)**

End-to-end manual test flows executed on both platforms before each increment is accepted.

**Mobile Application Testing:**

| Property | Details |
| :---- | :---- |
| Platform | React Native 0.76 (Android emulator / device, API 24+) |
| Backend | Local server, `.env` → `http://10.0.2.2:3000/v1` |
| Modules Tested | Auth & profile, Family group, Home & widget card, Timeline & photo upload, Calendar & events, Greetings, Health (steps/water/BMI/medication), Elder mode, Subscription, Settings |

***Table 5.1.3 – Mobile System Testing***

**Web Application Testing:**

| Property | Details |
| :---- | :---- |
| Platform | React 18 + Vite SPA, Google Chrome (latest) |
| Modules Tested | Login (SĐT/Email tabs, Google button, `/email-otp`, `/verify-email`), Home, Memories (upload + LazyImage/wood frames), Calendar (Week/Month/Year, lunar toggle, statistics), Greetings inbox, Health & BMI (avatar change, birth-date age), Plans & payment, Settings/Profile |
| Regression Focus | Layout edge cases (e.g., the Chromium Grid `auto-rows-fr` + `border-image` frame bug fixed by flattening wrappers), image-pipeline performance |

***Table 5.1.4 – Web System Testing***

**Elder-mode acceptance checklist** (applied to every elder screen): 1 action = 1 step; font ≥ 18sp; touch targets ≥ 56×56dp; contrast ≥ 4.5:1 (WCAG AA); ≤ 2 navigation levels; explicit Back button; warm non-technical copy; no payment/storage notices visible.

### **1.2 Supporting Tools**

| Purpose | Tool | Vendor / In-house | Version |
| :---- | :---- | :---- | :---- |
| Unit test framework | Jest | Open Source | 29.x |
| Type checking | TypeScript (`tsc --noEmit`) | Microsoft | 5.0.x |
| Lint / format | ESLint + Prettier | Open Source | project config |
| API testing | Postman / curl | Postman Inc. / Open Source | latest |
| DB inspection | MySQL CLI / Workbench | Oracle | 8.x |
| Mobile runtime | Android Studio Emulator | Google | latest |
| Web build check | Vite build (`npm run build`) | Open Source | 5.x |
| Version control | Git + GitHub | GitHub | latest |
| Dev providers | console OTP/email · mock MoMo · local storage | In-house | — |

***Table 5.2 – Supporting Tools***

## **2. Test Plan**

### **2.1 Test Environment**

| Purpose | Tool / Component | Provider | Version / Spec |
| :---- | :---- | :---- | :---- |
| Backend runtime | Node.js + Express + TypeScript | Open Source | Node ≥ 18 |
| Database (dev/test) | MySQL | Oracle | 8.x local/Docker |
| Mobile app | React Native | Meta | 0.76.5 / React 18.3.1 |
| Web app | React + Vite + Tailwind | Open Source | React 18 / Vite 5 |
| TTS service | Supertonic (ONNX Runtime) | Open Source | Node service, port 7788 |
| OS (dev) | Windows 11 + Git Bash / PowerShell | Microsoft | 10.0.26200 |
| Staging/prod target | Mini PC Ubuntu Server + Cloudflare Tunnel (`goldenmemory.taido.fun`), PM2 (`gc-api`/`gc-web`/`gc-tts`) or Docker Compose | Self-hosted | — |
| Device matrix | Android emulator (API 24+) + physical Android; Chrome desktop | — | — |

***Table 5.3 – Test Environment***

---

# **VI. Release Package & User Guides**

## **1. Installation Guides**

### **1.1 System Requirements**

**Operating System:**
- Server: Linux (Ubuntu Server recommended for the mini-PC deployment) — can also run on Windows/macOS with Node.js + MySQL installed.
- Mobile: Android 7.0+ (API 24+); iOS 14+ (build requires macOS + Xcode 15 + CocoaPods).
- Web: any modern browser (Chrome/Edge/Safari latest).

**Backend (`server/`):**
- Node.js ≥ 18, MySQL 8.
- Setup: `npm install` → `cp .env.example .env` (set `DB_USER`/`DB_PASSWORD`; optional `GOOGLE_CLIENT_ID`, `EMAIL_PROVIDER`, `TTS_PROVIDER`) → `npm run migrate` → `npm run seed` → `npm run dev` (API at `http://localhost:3000/v1`).
- Dev providers: `SMS_PROVIDER=console` (OTP prints to terminal), `EMAIL_PROVIDER=console`, `PAYMENT_PROVIDER=mock`, `STORAGE_PROVIDER=local`.

**Web app (`web/`):**
- `npm install` → `cp .env.example .env` (optional `VITE_GOOGLE_CLIENT_ID`) → `npm run dev` (http://localhost:5173). Verify with `npx tsc --noEmit && npm run build`.

**Mobile app (root):**
- JDK 17 + Android SDK. `npm install` → `npm start` (Metro) → `npm run android`. `.env` points to `http://10.0.2.2:3000/v1` for the Android emulator. Rebuild native after pulling (react-native-config + image libraries).

**TTS service (`supertonic/`):**
- `node server.mjs` (loads ONNX model ~10–30 s, listens on 127.0.0.1:7788); enable in `server/.env` with `TTS_PROVIDER=http`, `TTS_HTTP_URL`, `TTS_VOICE` (M1–M5/F1–F5).

**Production (chosen path):**
- Mini PC (Ubuntu) + Cloudflare Tunnel, domain `taido.fun`; deploy via Docker (`taido/deploy/huongdandeploy.md`) or PM2 without Docker (`taido/deploy/huongdandeploy-khong-docker.md`); processes `gc-api`, `gc-web`, `gc-tts`; storage switchable to Cloudflare R2 by `.env` only.

## **2. User Guide (Mobile App)**

### **2.1 First-time Setup Flow (Grandchild)**

| Step | Action |
| :---- | :---- |
| 1 | Open the app → enter your phone number → tap Continue. |
| 2 | Enter the 6-digit OTP (in dev it is printed on the server terminal). |
| 3 | Complete your profile (name, role **Con cháu**). |
| 4 | Create a family (a unique invite code is generated) or join with a code sent by a relative. |
| 5 | Share the invite code with family members; set an elder's device up via Elder Setup. |

***Table 6.2.1 – First-time Setup***

### **2.2 Upload a Memory**

| Step | Action |
| :---- | :---- |
| 1 | Memories tab → tap the **+** button. |
| 2 | Enter title, date, optional description/location. |
| 3 | Pick photos from the gallery or take a new one; the app compresses (200px thumbnail + 1080px full) automatically. |
| 4 | Tap Save — the timeline shows the new memory immediately. |

***Table 6.2.2 – Upload a Memory***

### **2.3 Create a Giỗ (Lunar-yearly event)**

| Step | Action |
| :---- | :---- |
| 1 | Calendar tab → **+** → choose type **Giỗ**. |
| 2 | Enter EITHER the lunar date or the solar date — the other is filled automatically (leap-month aware). |
| 3 | Set recurrence **Hằng năm (Âm lịch)** and reminder (e.g., 3 days before + morning-of). |
| 4 | Optionally accept the suggested to-do list (hoa, trái cây, gà, mời họ hàng…) and add invitees. |
| 5 | Save — every family member sees it; the elder will hear the morning voice reminder on the day. |

***Table 6.2.3 – Create a Giỗ***

### **2.4 Elder daily use (Ông bà)**

| Step | Action |
| :---- | :---- |
| 1 | Open the app — the elder home immediately shows the family photo, the latest greeting, today's steps, and reminders. Nothing to navigate. |
| 2 | Tap ▶ on "Lời nhắc hôm nay" to hear the Vietnamese voice reminder. |
| 3 | Tap the heart on a greeting to respond — senders see it instantly. |
| 4 | When the medication card appears, tap **Đã uống** (or **Bỏ qua**). |

***Table 6.2.4 – Elder Daily Use***

---

# **Conclusion**

Over the course of this project, Golden Memories has evolved from a concept — "a digital hearth for the Vietnamese multi-generational family" — into a working platform spanning four deliverables: a React Native mobile app with a dedicated elder mode, a React web app with the "Ấm Gia Đình" visual identity, an Express/MySQL backend with pluggable providers and scheduled reminder jobs, and a Vietnamese voice-reminder TTS service.

The journey demanded solving genuinely hard, culturally specific problems: a leap-month-correct lunisolar calendar engine shared across three codebases; a recurrence system that understands "hằng năm Âm lịch"; an accessibility discipline (1 tap = 1 action, ≥18sp, ≥56dp, WCAG AA) enforced across every elder screen; and an architecture whose dev-mode providers let the entire product run end-to-end on a single laptop, while the same code deploys to a self-hosted mini PC behind a Cloudflare Tunnel.

More than a technical exercise, this project is a response to two converging realities of modern Vietnam — the fastest-aging population in the region and the physical dispersion of families — with software that treats grandparents as first-class users rather than an afterthought. We are confident the foundations documented in this SRS provide a robust base for the planned next steps (native widgets, real push, health sensors) and, ultimately, for keeping families emotionally connected across generations and distances.
