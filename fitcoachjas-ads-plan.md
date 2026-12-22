# FitCoachJas: competitor research and 7-day appointment ad plan (Canada)

Prepared 22 Dec 2026. Sources: live scrapes of each landing page, and the public Meta Ad Library (read through Porter). Prices are as published on the day.

---

## 1. Your funnel today: what is working and what to fix

**Pages checked:** `fitcoachjas.com/vsl-india` (₹299 call) and `fitcoachjas.com` (US$4.99 call, +1 888 number, so this one is for North America).

### Working: keep these
- **The proof is stronger than any competitor's:** 29 dated client check-ins (32 kg, 26 kg, 18 kg…), 9 video testimonials, 4 ISSA certificates, and Jas's own before and after.
- **The angle is clear:** "your family's food (roti, dal, sabzi), not a diet chart", aimed at people working long hours or shifts. That fits Punjabi and South Asian workers in Canada very well.
- **The paid call filters out time-wasters.** The "free advice is ignored" line works.
- Good FAQ, clear refund terms, and a medical disclaimer (this helps with Meta policy).

### Fix before you spend money (ranked by money at stake)
| # | Problem | Why it costs you | Fix |
|---|---|---|---|
| 1 | No Canada page. The India VSL says "30 pounds" but every number after that is in kg and the price is in ₹. The main site charges **US$**4.99 | Canadians see the wrong currency or units, and trust and conversion drop | Clone the VSL as `/vsl-canada`: CAD price, lbs first (kg in brackets), Canadian city names on testimonials |
| 2 | The main site's page title says **"Free** Fitness Strategy Call" but the page charges $4.99 | Mixed message in Google and link previews, and people feel tricked at checkout | Pick one. Title: "Book your $4.99 1-on-1 Fitness Call" |
| 3 | Bookings run through 3 domains (`api.leadconnectorhq.com`, `link.905jas.com`, `main.fitcoachjas.com`) | The pixel and conversion API can lose the booking event, so Meta can't optimise | One GHL calendar on your own domain. Fire **Schedule** on booking and **Purchase (value 4.99 CAD)** on payment, through both pixel and CAPI |
| 4 | A 60-minute call for $4.99 | Fewer slots, more no-shows, and it reads as a sales call | Make it 30–40 min ("Fitness Strategy Session"). Same value, 2× the capacity |
| 5 | No WhatsApp or SMS confirmation is mentioned on the VSL | No-shows | GHL workflow: instant WhatsApp/SMS, then reminders 24 h, 2 h and 15 min before. Add a short "what to prepare" video |
| 6 | No lead magnet for people who aren't ready yet | You lose 90% of visitors | Add a free "Desi Calorie Guide / Roti-Dal Plate Calculator" (you already have "Know your Calories"), then retarget |

> **Your own ads:** the Ad Library lookup found **no active Meta ads** under fitcoachjas.com. Either nothing is running or the page goes by another name. Send me the Facebook Page link or the Ad Library link and I'll audit them. I also couldn't see an ad account for FitCoachJas among the connected Meta accounts, so there is no spend, CPL or pixel data to audit yet. This plan is a cold-start plan.

---

## 2. Competitor analysis (Canada and the South Asian diaspora market)

| Competitor | Market | Offer / funnel | Public price | Ads seen (Meta Ad Library) |
|---|---|---|---|---|
| **Punjabi Fitness** (punjabifitness.com) | Chandigarh, sells to Punjabis worldwide incl. Canada | **"15 Days Premium Experience"** trial, then 1/2/3/6-month plans. Free BMR test as a lead magnet. Plans split by age, gender and health issue (PCOS, thyroid, diabetes). **90-day money-back guarantee**. Doctors and dietitians on the team | Starter ₹4,999/mo … ₹15,999/6 mo · Standard ₹7,999/mo … ₹29,999/6 mo · Premium from ₹9,999/mo | **Active:** 1 video creative in **11 variants**, started 18 Dec 2026. Copy is Punjabi (Gurmukhi in Roman script): *"New Year, you don't need to commit to a full programme. Start with our 15 Days Premium Experience…"*. Button: **Get Offer**. Hook: don't buy a gym membership on New Year hype, try first. 32-second talking-head video. [Ad link](https://www.facebook.com/ads/library/?id=1639262614079724) |
| **Coach Hina, Empowered Fitness** (empoweredfit.ca) | Canada, South Asian women | "Strong & Fit Desi Woman": lose up to 25 lbs without giving up desi food. **Free consultation** call, 3-month 1:1 with coaching calls | Not published (hidden until the call) | The library search found 1 active ad for the page ID, but Meta wouldn't show the page, so it can't be read |
| **Desire Fitness** (desirefitness.ca) | Canada (Alberta, MST) | Low-ticket **8-week program for $65 CAD** in an app (PT Hub), plus a "complimentary consultation" for custom plans | **$65 CAD / 8 weeks** | Page found. The Ad Library read failed twice (Meta error), so unknown |
| **Parambodyfitmind** (parambodyfitmind.com/canada) | Indian coach targeting Canada | Custom diet and training, weekly photo and measurement check-ins. SEO page "Indian online trainer in Canada" | Not published | Page found. The Ad Library read failed twice, so unknown |
| **DesiSquats** (desisquats.com) | Indian professionals in the US (spills into Canada) | **Straight to Stripe checkout, no call** | $399 / 100 days self-paced · $999 / 100 days with weekly 1:1 | No active ads found |
| **MakeMyFitness** (makemyfitness.com) | Indian trainer, US | "Your coach knows a thali." Starter pack | $79 for 4 live sessions | Not resolvable |

### What this tells you
1. **Everyone has the "desi food" angle now.** It is not enough on its own. What only you have is **Jas's own 30 lb story plus 29 dated check-ins plus long hours and shift work.** Lead with that.
2. **Trials and low-risk entry offers are the trend** (Punjabi Fitness's 15-day trial, Desire's $65). A $4.99 call is the cheapest entry in the market, so say so in the ad.
3. **Nobody shows a Canadian price for 1:1 coaching.** Expect the call to close at roughly CAD $150–$400 a month (Desire custom plans and DesiSquats at $999/100 days ≈ $300/mo). Prepare a clear price sheet for the closer.
4. **Punjabi-language video ads are live right now** (Punjabi Fitness, New Year push). The market is warming up for January, so **launch before 1 January.**
5. Gaps nobody covers: **truck drivers, factory and warehouse shift workers, new immigrants and students.** That is exactly Jas's "long hours" story.

---

## 3. Two campaign plans (7-day test)

Assumptions: Canada only, Meta (FB + IG). Suggested total test budget is **CAD $60–80 a day** for 7 days (about $420–560). Change the numbers once you tell me your real budget.

**Targeting for both plans:** Canada, focused on Brampton, Mississauga, Toronto, Surrey, Abbotsford, Calgary, Edmonton and Winnipeg (+25 km), plus Advantage+ audience. Age 25–55. Languages: English, Punjabi, Hindi. **Meta does not allow targeting by ethnicity.** Let the creative (Punjabi words, desi food, Jas on camera) pick the audience for you.

---

### PLAN A: Lead generation (free strategy call / guide → setter books the call)

**Goal:** 60–100 leads in 7 days at **CAD $5–10 per lead**. Have a setter call or WhatsApp every lead within 5 minutes and turn 20–30% into booked calls.

**Best for:** filling the calendar fast and building a list for retargeting. Leads are lower quality, so you need someone to follow up.

**Campaign setup**
- Objective: **Leads**, Instant Form ("Higher intent" form type), one campaign with CBO.
- Ad set 1: Broad Canada cities (Advantage+).
- Ad set 2: Interests: Punjabi music, Punjabi cinema, Indian cuisine, Diljit Dosanjh, Sidhu Moose Wala, plus fitness and weight loss.
- Budget: CAD $30–40/day.
- Form, 3 short questions: (1) Main goal: lose 10–20 lbs / 20–40 lbs / 40+ lbs / get stronger. (2) Work schedule: 9–5 / shifts / trucking / student. (3) **"Ready to invest in coaching if it's a fit?"** Yes / Maybe / Just looking. Then name, phone and email.
- Thank-you screen button: **"Pick your call time now"**, which opens the GHL calendar.
- Automation: lead goes into GHL, gets an instant WhatsApp ("Hi {name}, Jas's team here 👋…") and the setter calls within 5 minutes. 4-day SMS/WhatsApp nurture with testimonial videos.
- Lead magnet variant: "Free Desi Plate Guide: lose weight eating roti and dal", then book.

**Ads (3 angles, each a different idea)**

*A1, Jas's story (talking-head video, 30–45 s)*
> **Primary text:** Long hours. Shift work. Roti at home, takeout at work. That's how I gained 30 lbs. 🥲
> I tried keto, fasting, supplements. Nothing lasted. What worked was simple: the food my mom cooks, in the right amounts, and 30-minute workouts that fit my week.
> We've helped 29+ people do the same. Tap below and get a free 15-min plan call with my team.
> **Headline:** Lose weight without giving up roti
> **Button:** Sign up

*A2, Shift workers / truckers (UGC or B-roll of a truck, a warehouse, a tiffin)*
> **Primary text:** 12-hour shifts. Gas station food. No time for the gym. Sound familiar?
> Our coaching is built for drivers, warehouse and shift workers in Canada: meals you already eat, workouts you can do in 20 minutes anywhere.
> Get your free plan call 👇
> **Headline:** Fitness that fits a 12-hour shift
> **Button:** Get quote / Sign up

*A3, Proof carousel (5 client check-in cards: kg/lbs down plus months)*
> **Primary text:** Real clients. Real check-ins. No starving, no "diet chart".
> 32 kg in 5 months. 26 kg in 4 months. 18 kg in 6 months.*
> Want to see what's realistic for you? Free call 👇
> *Results vary from person to person.
> **Headline:** Their own check-ins, shared with permission
> **Button:** Sign up

*Punjabi version for A1, for the Punjabi-language ad set:*
> Lambi shifts, ghar di roti te bahar da khana. Main vi 30 lbs vadha baitha si. Keto, fasting, sab try kita. Jo kam kita oh simple si: ghar da khana, sahi matra vich. Free plan call book karo 👇

---

### PLAN B: Paid booking call ($4.99 CAD on the landing page)

**Goal:** 15–30 paid bookings in 7 days at **CAD $15–30 per booking**, with a 70%+ show rate.

**Best for:** fewer but much warmer calls. The closer's time goes to buyers. This is your current model, so it matches the funnel you already have.

**Campaign setup**
- Objective: **Sales**, conversion event **Purchase** (or Schedule if Purchase can't fire yet). **Highest volume** bidding. CBO.
- Landing page: the new `/vsl-canada` (fixes 1–5 above).
- Ad set 1: Broad Canada cities (Advantage+ audience).
- Ad set 2: Retargeting: page/IG engagers 90 days, video viewers 50%+, landing page visitors, and **Plan A leads who didn't book**.
- Budget: CAD $30–40/day (about 80% prospecting, 20% retargeting).
- **Cold-start note:** a new pixel has no purchase history. If after 3 days there are fewer than 5 purchases, switch the optimisation event to **Schedule** or **Initiate Checkout**, which fire more often, so Meta has enough to learn from.

**Ads**

*B1, "Free advice gets ignored" (video, Jas on camera)*
> **Primary text:** I used to give free advice. People said "thanks" and changed nothing.
> So now my strategy call costs $4.99. Less than a Tim's combo. ☕
> In one call we look at your real week (work hours, family food, sleep) and you leave with a plan you can start tomorrow, whether you join coaching or not.
> **Headline:** 1-on-1 fitness call · $4.99
> **Button:** Book now

*B2, New Year, minus the hype (counters Punjabi Fitness's live ad)*
> **Primary text:** Don't buy a gym membership on January hype. 🙅‍♂️
> Book a $4.99 call first. We'll build a plan around the food your family cooks and the hours you actually work, and you decide after.
> Limited slots this week.
> **Headline:** Start 2027 with a plan, not a membership
> **Button:** Book now

*B3, Testimonial video (one client, ideally in Canada)*
> **Primary text:** "I lost 10 kg in 2 months and still ate roti every day." Gurpreet, client
> Want to know what's realistic for you? Book your $4.99 call 👇
> *Results vary.
> **Headline:** Real client, real check-ins
> **Button:** Book now

---

### Which plan should you run?
| | Plan A: Lead gen | Plan B: Paid call |
|---|---|---|
| Cost per result (est., cold account) | CAD $5–10 per lead | CAD $15–30 per booking |
| Lead quality | Low to medium | High |
| Show-up rate | 30–50% | 65–80% |
| Needs | A setter calling within 5 min | Working pixel and CAPI on the booking page |
| Speed to first calls | Day 1–2 | Day 2–4 |

**Recommendation for a 7-day trial:** run **both together.** Plan A (about 40% of budget) fills the calendar and builds a retargeting pool. Plan B (about 60%) catches buyers and retargets Plan A leads who didn't book. Judge them on **cost per *showed* call**, not cost per lead.

---

## 4. Day-by-day calendar

| Day | Task | Notes |
|---|---|---|
| Day 0 (before launch) | Build `/vsl-canada`, fix the title, one domain, pixel and CAPI (Schedule + Purchase), GHL WhatsApp/SMS reminders, Instant Form | **Ads must not launch until tracking is tested** with a real $4.99 booking |
| Day 0 | Record 3 videos: Jas story (A1/B1), "no New Year hype" (B2), 1 client testimonial (B3). Build the proof carousel (A3) | Phone video is fine. Burn in captions, keep text away from the bottom 20% (Reels buttons) |
| Day 1 | Launch Plan A and Plan B | Change nothing for 48 h |
| Day 2 | Check: CPM, link CTR (>1%), cost per lead, form completion. Setter speed-to-lead | Don't kill ads on fewer than about 1,000 impressions |
| Day 3 | Pause any ad with CTR under 0.6% after about $25 spend. Plan B: too few purchases? Switch to Schedule | One change at a time |
| Day 4 | Add retargeting ad set (Plan A non-bookers → Plan B) | |
| Day 5 | Move 20% of budget to the winning plan | |
| Day 6 | New hook variants of the winning ad (first 3 seconds only) | |
| Day 7 | Report: spend, leads, bookings, shows, sales, **cost per showed call**, cost per client | Decide whether to scale or rebuild |

## 5. Targets and tracking

- **Main KPI:** cost per *showed* call. Target under CAD $40.
- Others: CTR (link) ≥ 1%, cost per lead ≤ $10, lead → booking ≥ 25%, show rate ≥ 70% (paid) / ≥ 45% (free), call → client ≥ 15–20%.
- Track in GHL pipeline stages (Lead → Booked → Showed → Closed), with UTM tags per ad (`utm_campaign=planA|planB&utm_content=A1…`).

## 6. Risks
| Risk | Fix |
|---|---|
| Meta rejects ads for "personal attributes" (e.g. "Are you overweight?") or for promising results | Talk about Jas's story and the clients' own words, add "results vary", never "you will lose X lbs" |
| A new pixel can't optimise for purchases | Use Schedule or Initiate Checkout first, and leads-objective data for retargeting |
| Leads don't pick up | Call in under 5 minutes, WhatsApp first, ask "best time to call" in the form |
| The 7-day window is too short to judge | Decide on leading signals (CTR, CPL, booking rate), not only closed clients |

## 7. What I could not check
- FitCoachJas's own ad account, spend and pixel (not among the connected Meta accounts).
- Live ads for Coach Hina, Desire Fitness and Parambodyfitmind: the Meta Ad Library returned errors or couldn't show the page. Paste their Ad Library links and I'll pull them.
- Real Canadian coaching prices behind the competitors' "book a call" walls.

---

## 8. UPDATE: FitCoachJas account data and the best option (22 Dec 2026)

### What the account shows (act_1529649007886206, CAD)
- **Feb–Jun 2026: $61,821 spent, 4,979 message conversations, about $12.42 each on average.** No spend since June.
- Every campaign optimised for **DMs** (Instagram / WhatsApp). Leads recorded: 10. Purchases: 5. **What happened after the DM (calls booked, clients) is not tracked in Meta.** That is the biggest gap.
- **Instagram DM is far cheaper than WhatsApp DM:** Canada Insta DM campaign about $12/conversation, WhatsApp DM campaign about $28. Australia test about $35.
- The ads that worked were aimed at **women 30+** (PCOS, post-pregnancy, thyroid, perimenopause), not the "men working long hours" angle of the VSL.

### Best ads to reuse (cost per conversation, CAD)
| Ad | Spend | Conversations | Cost / conversation | Notes |
|---|---|---|---|---|
| **PCOS 3× more belly fat (video)** | $7,635 (4 copies) | 852 | **$8.96** | Proven at scale. Hinglish line "Khana kam karna PCOS mein ulta kaam karta hai" |
| **Rating on exercise (video)** | $1,407 | 166 | **$8.48** | Highest click rate in the account (3.4%) |
| **HOOK 3 CTA6** ("training hard but stomach isn't shrinking") | $2,412 | 252 | **$9.57** | "DM START" call to action |
| **After Pregnancy, Amrinder Kaur 5 kg in 6 weeks** | $3,537 (incl. relaunch) | 354 | **$9.99** | Best in the Canada campaign; relaunch $6.95 |
| **Sharanjeet Kaur 10 kg in 6 weeks** | $439 | 63 | $6.98 | Cheapest, small sample. "In Canada, who has 2 hours for the treadmill?" Worth more budget |
| If You Are 30+ (hormones) | $2,900 | 263 | $11.03 | Good volume |
| Avoid: thyroid / facial hair / home workout on WhatsApp | | | $30–60 | Too costly |

### Canada market (Google search ads, Brampton, mobile, 22 Dec)
- Google is dominated by **weight-loss clinics and telehealth** (Hers, Felix Health, MyRocky, Shoppers Drug Mart free weight care, mwmcc "plans from $75/month"), **Noom** ("lose 15 lbs in 15 weeks"), **Indian dietitians for NRIs** (Fitelo, Rupal's Diet Clinic, video call from India), and women's coaching (freyia.ca, month-to-month).
- **Almost no desi 1:1 coach advertises on Google in Canada.** The fight is on Meta, where FitCoachJas already has proven ads.
- Price anchors people see: **$75/month clinics, free "weight care" visits, $15/hr trainers.** So a free call or a $9.99 call is fine. Coaching around $150–300/month needs the "personal coach who knows desi food" difference made clear.

### THE BEST OPTION for the 7-day trial
**Don't start from a new, untested funnel. Put the proven ads into a funnel that ends in a booked call.**

1. **Main campaign (70% of budget): Leads, Instant Form, higher intent.** Use the top 5 ads above with the same videos and copy, changing only the last line to "Tap below to book your free 15-min fit check". Women 30–55, Canada, Advantage+. The form asks: goal · PCOS / thyroid / post-pregnancy / none · "Ready to invest in coaching if it's a fit?". The thank-you screen opens the calendar.
   *Why:* no pixel needed (the account has almost no purchase data, so a Sales campaign won't learn in 7 days). Meta optimises on its own form, and you get a phone number to call, not just a DM.
2. **Keep the winner on Instagram DM (20%):** "PCOS 3× belly fat" plus "Sharanjeet Kaur" to Instagram DM only (no WhatsApp). The DM goal is changed to **booking the call in chat** using a saved reply with the calendar link.
3. **Retargeting (10%): paid $9.99 call page.** Video viewers, IG engagers and form openers who didn't book see the $9.99 "comes off your first month" offer.
4. **Setter rule:** every lead gets a call or WhatsApp **within 5 minutes**. Log Booked / Showed / Closed in GHL every day. This proves your results to the company.

**Price answer:** free call for the cold form (most volume), $9.99 only on the retargeting page.
**Day 7 target:** cost per *showed* call under about $40 CAD, and every booking traceable to an ad.
