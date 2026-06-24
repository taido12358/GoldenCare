# **CHECKPOINT 3:** **GOLDEN MEMORIES PROJECT REPORT**

# **GROUP 2**

# **Nguyễn Thảo Phương \- HE191077**

# **Lương Bảo Minh \- HE190333**

# **Trương Đình Huy \- HE181906**

# **Nguyễn Anh Phương \- HS190746**

# **Đỗ Tiến Tài \- HE181416**

# **Vũ Hương Linh \- HS194247**

---

# BREAK-EVEN ANALYSIS

## 1. Overview

**Break-Even Analysis (BEA)** is a fundamental financial planning tool that identifies the exact point at which a business's total revenue equals its total costs — the moment the venture stops losing money and begins generating profit. At this point, known as the **Break-Even Point (BEP)**, the company incurs neither a net gain nor a net loss.

### Core Formulae

**Break-Even Point (in units):**

> BEP (units) = Fixed Costs / Contribution Margin per Unit

**Break-Even Point (in revenue):**

> BEP (revenue) = Fixed Costs / (1 − Variable Cost Ratio)

### Key Definitions

| Term | Definition |
|------|-----------|
| **Fixed Costs (FC)** | Costs that remain constant regardless of the number of users or transactions — e.g., engineering salaries, server base fees, office expenses. |
| **Variable Costs (VC)** | Costs that scale directly with usage — e.g., cloud storage per family, bandwidth, SMS/OTP verification fees. |
| **Contribution Margin (CM)** | Revenue per unit minus Variable Cost per unit: **CM = Price − VC per unit**. The share of each sale that actually covers fixed costs and eventually generates profit. |
| **Variable Cost Ratio** | Total Variable Costs ÷ Total Revenue — the fraction of each revenue dollar consumed by variable expenses. |

### Application to a Subscription / Freemium Model

For Golden Memories, the "unit" is a **paying subscriber (family)**. Because the product operates on a **Freemium model** — where the majority of registered families use the application at no charge — the analysis must also account for **Freemium drag**: the ongoing cost burden imposed by free-tier users who consume cloud storage and bandwidth without contributing any revenue.

The adjusted BEP formula becomes:

> Net Contribution per Paid Subscriber = CM\_paid − (N\_free × VC\_free)

where N\_free is the number of free-tier users supported by each paid subscriber (determined by the conversion rate), and VC\_free is the monthly variable cost of serving one free-tier user.

---

## 2. Why BEP Matters for Golden Memories

Several structural features of Golden Memories make Break-Even Analysis especially critical:

### a) Freemium Revenue Model Creates Asymmetric Cost Pressure

The vast majority of users will never pay. Revenue is generated only when a family administrator (the *con cháu* role) actively upgrades to a paid tier. This means that a large share of the registered user base generates real infrastructure costs — storage, CDN bandwidth, database queries — while contributing zero revenue. Without a clear BEP calculation, the team risks scaling a cost structure faster than revenue can cover it, burning through runway invisibly.

### b) Investor Readiness and Credibility

As an early-stage FamilyTech startup targeting the Vietnamese market, Golden Memories will need seed or angel funding to reach the user scale required for self-sustainability. The BEP figure translates an abstract product vision into a **concrete, time-bound financial milestone**: investors can see exactly how many paying families the product must acquire — not just how many downloads — before the business stops consuming capital. This specificity is far more persuasive than user-count projections alone.

### c) Pricing Strategy Validation

The three subscription tiers — FREE (0 VND), PREMIUM (29,000 VND/month), and FAMILY+ (59,000 VND/month) — must satisfy two competing constraints simultaneously: they must be affordable for Vietnamese middle-class families while generating a positive contribution margin after deducting per-user variable costs. BEA confirms whether these price points are commercially viable or need adjustment before launch.

### d) Marketing Budget Calibration (CAC vs. LTV)

Customer Acquisition Cost (CAC) must be kept below Customer Lifetime Value (LTV) for the business to be profitable. The BEP directly sets a ceiling: if the product breaks even at 8,700 paid families and the addressable market in Year 1 is estimated at 50,000 digitally active Vietnamese families, the team must achieve a 17.4% market penetration — a figure that defines the required aggressiveness of the marketing funnel and the maximum allowable CAC.

### e) Conversion Rate as the Primary Operating Lever

In a Freemium model, conversion rate (the percentage of free users who upgrade to a paid tier) is the single most powerful lever on profitability. BEA makes this sensitivity visible: moving from a 5% to a 10% conversion rate more than halves the total user base required to break even. This insight directs the engineering and product roadmap — onboarding optimization, in-app upgrade nudges, and trial-period features become high-priority investments, not nice-to-haves.

### f) Cash Runway Management in Vietnam's Startup Ecosystem

Vietnam's early-stage funding environment is still maturing, and funding rounds can be delayed by months. Knowing the BEP allows the founding team to calculate exactly how many months of operation are sustainable at the current monthly burn rate and to identify which revenue milestones end the cash-burn phase — critical inputs for treasury management and go/no-go decisions on additional hiring or marketing spend.

---

## 3. Proposed Product Structure

### 3.1 Subscription Tier Pricing

| Tier | Monthly Price (VND) | Storage | Primary User |
|------|--------------------:|---------|--------------|
| **FREE** | 0 | 1 GB / family | New adopters, trial users |
| **PREMIUM** | 29,000 | 10 GB / family | Active families (1–2 adult children) |
| **FAMILY+** | 59,000 | 50 GB / family | Large, multi-generational households |

*Note: Pricing is charged to the family administrator (con cháu role). Elder users never see payment screens or storage alerts, consistent with the UX rules for the 55+ demographic.*

---

### 3.2 Fixed Cost Assumptions (Monthly)

Fixed costs represent the baseline monthly expenditure the business incurs regardless of how many families are using the application.

| Cost Item | Estimated Monthly Cost (VND) |
|-----------|-----------------------------:|
| Engineering & product team (3 FTE, startup salaries) | 45,000,000 |
| Cloud infrastructure (Cloudflare R2 base, CDN, compute) | 8,000,000 |
| Marketing & content creation | 10,000,000 |
| Customer support & community operations | 5,000,000 |
| Legal, accounting & administrative | 2,000,000 |
| **Total Fixed Costs (FC)** | **70,000,000** |

---

### 3.3 Variable Cost Assumptions (Per User / Per Month)

Variable costs scale with the number of active users. The primary driver is cloud object storage (Cloudflare R2 at approximately 360 VND/GB/month), supplemented by CDN bandwidth and amortized SMS/OTP verification costs.

| Tier | Storage Cost | Bandwidth & CDN | SMS/OTP (amortized) | **Total VC / user / month** |
|------|------------:|----------------:|--------------------:|---------------------------:|
| FREE | 360 VND | 1,500 VND | 300 VND | **2,160 VND** |
| PREMIUM | 3,600 VND | 2,000 VND | 300 VND | **5,900 VND** |
| FAMILY+ | 18,000 VND | 3,000 VND | 300 VND | **21,300 VND** |

---

### 3.4 Contribution Margin Per Paid Subscriber

| Tier | Price (VND) | Variable Cost (VND) | **Contribution Margin (VND)** | CM Ratio |
|------|------------:|--------------------:|------------------------------:|---------:|
| PREMIUM | 29,000 | 5,900 | **23,100** | 79.7% |
| FAMILY+ | 59,000 | 21,300 | **37,700** | 63.9% |

**Blended Paid CM** (assuming 70% of paid subscribers on Premium, 30% on Family+):

> Blended CM = (0.70 × 23,100) + (0.30 × 37,700) = 16,170 + 11,310 = **27,480 VND / paid user / month**

The strong CM ratio (64–80%) reflects Cloudflare R2's low storage pricing and the relatively low per-user variable costs — a structural advantage of building on modern serverless infrastructure.

---

### 3.5 Freemium Drag Adjustment

Because free-tier users incur costs without generating revenue, they must be factored into the effective contribution margin. Using a **10% conversion rate** (1 paid subscriber per 9 free-tier users — consistent with Southeast Asian mobile Freemium benchmarks of 5–15%):

| Factor | Calculation | Result |
|--------|------------|-------:|
| Blended CM per paid subscriber | — | 27,480 VND |
| Free users per paid subscriber | 9 (at 10% conversion) | — |
| Cost of 9 free users | 9 × 2,160 VND | −19,440 VND |
| **Net Contribution per Paid Subscriber** | 27,480 − 19,440 | **8,040 VND** |

---

### 3.6 Break-Even Calculation (Base Case)

**Break-Even in Paid Subscribers:**

> BEP = Fixed Costs / Net Contribution per Paid Subscriber
> BEP = 70,000,000 / 8,040 ≈ **8,706 paying families**

**Break-Even in Total Registered Users** (at 10% conversion):

> 8,706 × 10 = **≈ 87,060 registered families**

**Break-Even Monthly Revenue:**

> 8,706 × [(0.70 × 29,000) + (0.30 × 59,000)]
> = 8,706 × 38,000
> ≈ **330,828,000 VND/month (≈ USD 13,200/month)**

---

### 3.7 Sensitivity Analysis: Three Scenarios

The conversion rate is the most sensitive variable in the model. The table below shows how the BEP shifts across three plausible scenarios:

| Scenario | Conversion Rate | Free Users per Paid | Net CM / Paid Sub | **BEP (Paid Subs)** | **BEP (Total Users)** | BEP Monthly Revenue |
|----------|:--------------:|:-------------------:|------------------:|--------------------:|----------------------:|--------------------:|
| **Conservative** | 5% | 19 free per 1 paid | 27,480 − (19 × 2,160) = −**4,560 VND** | *Not achievable at this rate* | — | — |
| **Moderate (Base)** | 10% | 9 free per 1 paid | **8,040 VND** | **≈ 8,706** | **≈ 87,060** | **≈ 331M VND** |
| **Optimistic** | 15% | ~5.7 free per 1 paid | 27,480 − (5.7 × 2,160) = **15,168 VND** | **≈ 4,615** | **≈ 30,767** | **≈ 175M VND** |

> **Critical Insight (Conservative Scenario):** At a 5% conversion rate, the cost of supporting 19 free users (19 × 2,160 = 41,040 VND) **exceeds** the blended CM of a single paid subscriber (27,480 VND), resulting in a negative net contribution. This means the application cannot break even at 5% conversion regardless of user count — a strong signal that conversion optimization must be a Day-1 product priority, not an afterthought.

---

### 3.8 Market Feasibility Check

To validate whether the base-case BEP is realistically achievable:

- Vietnam has approximately **26.8 million households** (General Statistics Office, 2023).
- The addressable segment — urban families with at least one adult child aged 20–45 and at least one grandparent aged 55+ — is estimated at **4–6 million households**.
- Achieving 87,060 registered families represents **~1.7% penetration** of the conservative addressable market.
- At a typical mobile app growth trajectory of 5,000–8,000 new registrations per month (post-launch marketing), the base-case BEP is reachable within **11–18 months** of public launch.

---

### 3.9 Strategic Takeaways from the BEP Analysis

1. **The BEP is commercially achievable.** A target of ~87,000 registered families at 10% conversion represents less than 2% of the addressable Vietnamese market — a realistic 12–18 month post-launch milestone.

2. **Conversion rate is the single highest-leverage variable.** Improving conversion from 10% to 15% reduces the required paid subscriber count by 47% (from 8,706 to 4,615). Investment in in-app upgrade nudges, trial-period features, and seamless onboarding yields a higher ROI than equivalent spending on user acquisition.

3. **FAMILY+ subscribers carry disproportionate value.** The FAMILY+ tier generates a contribution margin of 37,700 VND — 63% higher than PREMIUM. Targeting multi-generational households (three or more active members) with tailored marketing should be a top go-to-market priority.

4. **Infrastructure costs are structurally favorable.** Cloudflare R2's low per-GB pricing and CDN caching mean that variable costs will scale sub-linearly as the user base grows, improving margins organically beyond the base-case assumptions used here.

5. **5% conversion is a danger zone.** The model must never fall below approximately 7–8% sustained conversion, or the free-user cost burden will structurally prevent break-even. This threshold defines the minimum acceptable performance for the product's monetization funnel.
