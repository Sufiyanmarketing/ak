# Roti plan landing page

- Edit `index.html`, then run `python3 build_ghl.py . --noindex`. Paste `ghl-block.html` into a GoHighLevel Custom Code element.
- `?a=2` shows the "shift is over" headline. No parameter shows the roti headline.
- The form sends to the webhook only on fitcoachjas.com. Anywhere else it is a preview.
- The form asks only for name and WhatsApp number. Every lead fires the Meta Lead event on the thank-you page.
- The webhook gets no email, so the workflow must create the contact from the phone number.

## Call time page (`thx/`)

- Goes on fitcoachjas.com/thx-youu. Build with `python3 build_ghl.py thx --noindex` and paste `thx/ghl-block.html`.
- The landing page passes the name and number in a 30-minute cookie (`fcj_contact`), never in the URL.
- Two webhooks: the landing page posts name and number to `5d158211…`; this page posts name, number, `call_date`, `call_time` and `call_datetime` (Toronto time, `MM-DD-YYYY HH:MM AM/PM`), tag `call-requested`, to `c504d295…`.
- Call hours, days off and notice time are at the top of the script. The page does not know which times are already taken in GoHighLevel.
