// Renders each .ad in ads.html to a 1440x1800 PNG in the parent folder.
const {chromium} = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({viewport: {width: 1080, height: 1350}, deviceScaleFactor: 4 / 3});
  await p.goto('file://' + __dirname + '/ads.html');
  await p.evaluate(() => document.fonts.ready);
  for (const e of await p.$$('.ad')) await e.screenshot({path: __dirname + '/../' + await e.getAttribute('id') + '.png'});
  await b.close();
})();
