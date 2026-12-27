# Roti plan landing page

- Edit `index.html`, then run `python3 build_ghl.py . --noindex`. Paste `ghl-block.html` into a GoHighLevel Custom Code element.
- `?a=2` shows the "shift is over" headline. No parameter shows the roti headline.
- The form sends to the webhook only on fitcoachjas.com. Anywhere else it is a preview.
- The form asks only for name and WhatsApp number. Every lead fires the Meta Lead event on the thank-you page.
- The webhook gets no email, so the workflow must create the contact from the phone number.
