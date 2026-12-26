// Renders intro.html frame by frame and joins it with narration.mp3.
// Needs Playwright (with Chromium) and ffmpeg.
// Usage: node render.js <voice> [out.mp4]      voice is a key in timings.json (masanja, kelli)
//        (kelli-photo renders photo-version/intro.html, the version shipped in the app)
//        node render.js <voice> --stills 5,20,41.5 [dir]   writes still-<t>.png for a quick check
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');

const FPS = 30, SIZE = 1080;
const here = __dirname;
const voice = process.argv[2];
const T = require('./timings.json')[voice];
if (!T) { console.error('usage: node render.js <voice> [out.mp4]'); process.exit(1); }
const DURATION = T.duration;
const args = process.argv.slice(3);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(here, T.html || 'intro.html'));
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load())));
  await page.evaluate(() => window.ready);   // photo version: wait for its clip frames
  await page.evaluate(t => window.setTiming(t), T);

  if (args[0] === '--stills') {
    for (const t of args[1].split(',')) {
      await page.evaluate(s => window.renderAt(s), +t);
      await page.screenshot({ path: path.join(args[2] || here, `still-${t}.png`) });
    }
    await browser.close();
    return;
  }

  const out = args[0] || path.join(here, '../../www/video/what-is-kwanzaa.mp4');
  const ff = spawn('ffmpeg', ['-v', 'error', '-y',
    '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-i', path.join(here, T.audio),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '128k', '-ac', '1', '-af', 'apad', '-t', String(DURATION),
    '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => ff.on('close', c => c ? rej(new Error('ffmpeg exited ' + c)) : res()));

  for (let i = 0; i < FPS * DURATION; i++) {
    await page.evaluate(s => window.renderAt(s), i / FPS);
    const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await done;
  await browser.close();
  console.log('wrote', out);
})();
