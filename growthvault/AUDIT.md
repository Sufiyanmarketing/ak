# getgrowthvault.com: conversion audit

What the current page does wrong, and what the new page (`index.html`) does instead.

## 1. The offer is unclear
- **Now:** the main CTA is "Get Your Free VaultScore", an invented term. A visitor can't tell if it's a quiz, a report or a call.
- **Fix:** one plain offer, repeated everywhere: **"Book my free 1:1 audit."** It names what they get, who does it, and that it's free.

## 2. The headline is about you, not them
- **Now:** "We Only Get Paid When Your Brand Grows" describes Growth Vault's pricing model.
- **Fix:** lead with the visitor's pain: *"Your store isn't broken. It's leaking revenue."* The pricing model is kept, but moved to the risk-reversal section.

## 3. No VSL, no founder face above the fold
- Cold traffic to a high-trust service needs a person explaining it. The new hero is built around a 6-minute VSL, with the CTA directly beneath it. Script: `VSL-SCRIPT.md`.

## 4. The trust signals contradict each other (biggest credibility risk)
- The logo wall shows **AG1, Huel, Therabody, Le Labo, Olaplex, Stanley, Eight Sleep**, etc. Then the FAQ says *"we don't show client names."* A sceptical founder notices this right away.
- Testimonial photos and product images are AI-generated (file names start with `ChatGPT Image…`), and the names read as stock ("Ava Collins", "Noah Patel").
- **Fix:** the logo wall is removed. Results are shown by **category + metric**, which matches the stated privacy policy. Testimonials keep the role and the industry and drop the invented names.
- **Action for client:** remove any logo of a brand you haven't worked with. Showing it creates legal risk and hurts trust. Swap in 2–3 **real** testimonials, ideally short videos, or screenshots of Shopify/Klaviyo dashboards with the brand blurred.

## 5. Repetition and length without progression
- "Diagnose / Prioritize / Deliver" appears twice. The results carousel repeats the same 5 cards 5 times in the HTML. The stats block appears 3 times.
- **Fix:** each section on the new page answers the next objection in order. That order is pain, proof, offer, process, risk, fit, founder, form, FAQ.

## 6. The CTA sends visitors off the page
- Every button goes to `/vaultscore`, a separate page. That adds an extra hop that loses people.
- **Fix:** an on-page **2-step form**. Step 1 asks for the store, revenue and challenge, which are low-friction questions. Step 2 asks for name and email. Qualified leads ($10k+/mo) go straight to the calendar embed. Unqualified leads get a polite nurture message instead of taking a sales slot.

## 7. Readability
- Body text is 13px on cream at low contrast. The new page uses 17px body text, navy on white, and size-specific letter-spacing.

## 8. Missing conversion basics
- No sticky CTA on mobile, no "who it's for / not for", no risk reversal next to the form, no UTM capture. All of these are added. UTMs and `fbclid` are passed along with the lead. Hooks for the Meta Pixel `Lead` event and GA4/GTM are included.

## Before launch, the client must:
1. Record the VSL and paste its URL into `data-video` on the `.vsl` element (YouTube, Vimeo, Wistia or .mp4).
2. Set `CONFIG.WEBHOOK_URL` and `CONFIG.CALENDAR_URL` at the top of `main.js` (e.g. GHL inbound webhook plus a GHL or Calendly booking link).
3. Confirm every number is true: $14.3M, $8M, $3.7M, 95% retention, and each case result. Replace the testimonial copy with verified quotes.
4. Only set `SLOTS_LEFT` if it's a real number.
