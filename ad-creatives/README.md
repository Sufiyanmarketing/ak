# FitCoachJas feed ads (1080 x 1350)

Style: a phone screen (Google search, WhatsApp chat or Notes list) over a dark, real-life photo, then a
2-line headline with the second line in a gold box, a coral button and the FitCoachJas name.

## Make the images
1. Put photos in `photos/` with the names used in `ads.json` (jpg/png/webp, at least 1080 x 1350, portrait).
2. `node make-ads.js` renders every ad into `out/`. `node make-ads.js 03` renders only ad 03.
3. A missing photo renders a dark gradient, so you can check the words first.

## Add your own ad
Copy one block in `ads.json` and change the words. Types:
- `search`: time, query, 4 suggestions ([normal part, bold part]).
- `chat`: contact, messages ([in/out, text, time]), caption in gold under the chat.
- `notes`: noteTitle, items ([text, crossed out true/false]); the last item is usually the one not crossed out.
Every ad: line1 (white), line2 or highlight (gold box), optional sub, cta.
