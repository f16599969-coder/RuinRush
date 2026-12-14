import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

export const ffmpeg = process.env.FFMPEG || 'ffmpeg';
export const ffprobe = process.env.FFPROBE || 'ffprobe';
export function run(executable, args) {
  const r = spawnSync(executable, args, {windowsHide: true, encoding: 'utf8', maxBuffer: 4e6});
  if (r.error) throw r.error;
  if (r.status !== 0) throw Error(executable + ' failed: ' + r.stderr.slice(-2500));
  return executable === ffprobe ? r.stdout : r.stderr;
}

export function probe(file) {
  return JSON.parse(run(ffprobe, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]));
}

export function thirty(stream) {
  assert(Math.abs(Number(stream.duration) - 30) < .001, 'Expected 30 seconds, got ' + stream.duration);
}

export function picture(v, fps) {
  const [n, d] = v.avg_frame_rate.split('/').map(Number);
  assert.deepEqual([v.codec_name, v.width, v.height, n/d, +v.nb_frames, v.pix_fmt, v.color_space],
    ['h264', fps === 60 ? 1920 : 1280, fps === 60 ? 1080 : 720, fps, 30*fps, 'yuv420p', 'bt709']);
  thirty(v);
}

export function selectEncoder(width, height, fps) {
  run(ffprobe, ['-version']);
  const x264 = ['-c:v', 'libx264', '-preset', 'fast', '-crf', '13.5'];
  const nvenc = ['-c:v', 'h264_nvenc', '-preset', 'p6', '-rc', 'vbr', '-cq', '14', '-b:v', '0'];
  const mode = process.env.TRAILER_ENCODER || 'auto';
  if (!['auto', 'libx264', 'h264_nvenc'].includes(mode)) {
    throw Error('TRAILER_ENCODER must be auto, h264_nvenc or libx264');
  }
  // An encoder in the FFmpeg build may have no matching GPU or driver.
  function test(options) {
    run(ffmpeg, ['-hide_banner', '-v', 'error', '-f', 'lavfi', '-i',
      'color=black:size=' + width + 'x' + height + ':rate=' + fps,
      '-frames:v', '1', ...options, '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-f', 'null', '-']);
    return options;
  }
  if (mode !== 'libx264') {
    try { return test(nvenc); }
    catch (e) {
      if (mode !== 'auto' || e.code === 'ENOENT') throw e;
      console.log('NVENC unavailable, using libx264.');
    }
  }
  return test(x264);
}
