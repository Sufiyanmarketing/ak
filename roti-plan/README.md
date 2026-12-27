# Roti plan landing page

- Edit `index.html`, then run `python3 build_ghl.py . --noindex`. Paste `ghl-block.html` into a GoHighLevel Custom Code element.
- `?a=2` shows the "shift is over" headline. No parameter shows the roti headline.
- The form sends to the webhook only on fitcoachjas.com. Anywhere else it is a preview.
- Cold leads (just looking, or not ready to pay) are sent to the CRM but do not fire the Meta Lead event.
- The webhook workflow must map `goal`, `start_when`, `ready_to_invest` and `lead_score`.
