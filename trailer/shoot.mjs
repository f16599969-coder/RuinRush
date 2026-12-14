// node trailer/shoot.mjs movie | preview | boards | frames 12 600 1710
import {mkdirSync, writeFileSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {launch, watch} from '../tools/browser.mjs';
import {cuts} from './cuts.js';
import {buildStage} from './build-stage.mjs';
import {ffmpeg, picture, probe, selectEncoder} from './ffmpeg.mjs';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const [mode = 'boards', ...args] = process.argv.slice(2);
const video = mode === 'movie' || mode === 'preview';
const fps = mode === 'preview' ? 30 : 60;
const width = mode === 'movie' ? 2560 : 1280, height = width * 9 / 16;
const outputWidth = fps === 60 ? 1920 : 1280, outputHeight = outputWidth * 9 / 16;
const output = 'trailer/work/' + (fps === 60 ? 'picture' : 'preview') + '.mp4';
const frames = video ? Array.from({length: 30 * fps}, (_, i) => i * (60 / fps))
  : mode === 'boards' ? cuts.map(c => Math.floor(c.in + (c.out - c.in) * .45))
  : mode === 'frames' ? args.map(Number).sort((a,b) => a-b) : [];
if (!frames.length || frames.some(f => !Number.isInteger(f) || f < 0 || f >= 1800)) {
  throw Error('Usage: node trailer/shoot.mjs movie | preview | boards | frames <0..1799> ...');
}
const encoder = video && selectEncoder(outputWidth, outputHeight, fps);
if (encoder) console.log('Encoder:', encoder[1], outputWidth, outputHeight, fps + ' fps');
mkdirSync('trailer/work', {recursive: true});
if (!video) mkdirSync('trailer/stills', {recursive: true});
const stage = await buildStage();
const browser = await launch();
let movie, done, inputError;
try {
  const page = await browser.newPage({viewport: {width, height}, deviceScaleFactor: 1});
  const errors = watch(page);
  const cdp = await page.context().newCDPSession(page);
  await page.goto(pathToFileURL(stage).href);
  await page.waitForFunction(() => window.film || window.fail, null, {timeout: 120000});
  const state = await page.evaluate(() => {
    if (window.fail) throw Error(window.fail);
    return {resolution: film.res, finishTime: film.finishTime};
  });
  console.log('Stage:', state);
  if (video) {
    const scale = 'scale=' + outputWidth + ':' + outputHeight +
      ':flags=lanczos+accurate_rnd:out_color_matrix=bt709:out_range=tv,setsar=1';
    movie = spawn(ffmpeg, ['-hide_banner', '-v', 'error', '-y', '-f', 'image2pipe',
      '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0', ...encoder,
      '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-vf', scale, '-color_primaries', 'bt709',
      '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', output],
    {windowsHide: true, stdio: ['pipe', 'ignore', 'inherit']});
    movie.stdin.on('error', e => { inputError = e; });
    done = once(movie, 'close').catch(e => { inputError = e; return [null]; });
  }
  const start = Date.now();
  let previous = -100;
  for (const f of frames) {
    const shot = await page.evaluate(([n, prev]) => {
      // Give reflections and particles some history when seeking to a still.
      if (n - prev > 4) for (let h = Math.max(0, n - 16); h < n; h += 3) film.render(h);
      return film.render(n);
    }, [f, previous]);
    previous = f;
    const image = await cdp.send('Page.captureScreenshot', {
      format: 'jpeg', quality: 95, fromSurface: true, optimizeForSpeed: true
    });
    if (errors.length) throw Error(errors[0].slice(0, 600));
    const pixels = Buffer.from(image.data, 'base64');
    if (video) {
      if (inputError) throw inputError;
      if (!movie.stdin.write(pixels)) await once(movie.stdin, 'drain');
    } else {
      writeFileSync('trailer/stills/f' + String(f).padStart(4, '0') + '.jpg', pixels);
    }
    if (!video || f % 150 === 0) console.log(f, shot.join(' '), ((Date.now() - start) / 1000).toFixed(1) + 's');
  }
  if (video) {
    movie.stdin.end();
    const [status] = await done;
    if (inputError) throw inputError;
    if (status !== 0) throw Error('FFmpeg did not complete');
    picture(probe(output).streams[0], fps);
    console.log('Verified', output, frames.length, 'frames');
  }
} finally {
  if (movie?.stdin?.writable) movie.stdin.end();
  await browser.close();
}
