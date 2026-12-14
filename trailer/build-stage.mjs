import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {build} from 'esbuild';

// Keep the live game's camera, shadow budget and mirror size untouched.
// These edits apply only to the two modules in the in-memory film bundle.
function patch(file, edits) {
  let source = readFileSync(file, 'utf8');
  for (const [from, to] of edits) {
    if (source.split(from).length !== 2) {
      throw new Error('Update the trailer hook in ' + file + ' for ' + from);
    }
    source = source.replace(from, to);
  }
  return {contents: source};
}

const art = {
  name: 'trailer',
  setup(builder) {
    builder.onResolve({filter: /^race:/}, a => ({path: a.path, namespace: 'art'}));
    builder.onLoad({filter: /^race:car$/, namespace: 'art'}, () => ({
      contents: readFileSync('assets/R63-opt.glb'), loader: 'binary'
    }));
    builder.onLoad({filter: /^race:probes$/, namespace: 'art'}, () => {
      const files = readdirSync('assets/reflections').filter(n => n.endsWith('.webp')).sort();
      if (!files.length) throw new Error('No reflection probes in assets/reflections');
      const probes = files.map(n => [
        parseInt(n, 10), 'data:image/webp;base64,' + readFileSync('assets/reflections/' + n, 'base64'),
        n.endsWith('h.webp')
      ]);
      return {contents: 'export default ' + JSON.stringify(probes)};
    });
    builder.onLoad({filter: /[\\/]src[\\/]view\.js$/}, a => patch(a.path, [
      ['2730000', '9600000'],
      ['small?1024:2048', 'small?1024:3072'],
      ['daylight(s,ready,upper);', 'daylight(s,ready,upper);window.lens?.({camera,car,g,s,a,hemi,rim,renderer});']
    ]));
    builder.onLoad({filter: /[\\/]src[\\/]wet\.js$/}, a => patch(a.path, [
      ['small?388:720', 'small?388:1088']
    ]));
  }
};

export async function buildStage() {
  const bundle = await build({
    absWorkingDir: process.cwd(), entryPoints: ['trailer/stage.js'], bundle: true,
    write: false, target: 'es2022', format: 'iife', plugins: [art],
    loader: {'.mp3': 'dataurl', '.webp': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl', '.glb': 'binary'}
  });
  const file = 'trailer/work/stage.html';
  const code = bundle.outputFiles[0].text.replaceAll('</script', '<\\/script');
  writeFileSync(file, '<!doctype html><meta charset="utf-8">' +
    '<style>body{margin:0;overflow:hidden;background:#03080a}canvas{position:absolute;inset:0;display:block}</style>' +
    '<canvas id="shot"></canvas><canvas id="titles"></canvas><script>' + code + '</script>');
  return file;
}
