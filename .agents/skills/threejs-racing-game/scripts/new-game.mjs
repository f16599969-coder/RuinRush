// Create an independent project. Never merge with or overwrite an existing directory.
import { copyFile, mkdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import { resolve, join } from 'node:path';
if (process.argv.length !== 3 || !process.argv[2].trim()) {
  console.error('Usage: node scripts/new-game.mjs <new-directory>');
  process.exit(2);
}
const target = resolve(process.argv[2]);
try {
  await mkdir(target);
  await copyFile(new URL('../LICENSE', import.meta.url), join(target, 'LICENSE'), constants.COPYFILE_EXCL);
  for (const file of ['package.json','server.mjs','index.html','main.mjs','race.mjs','audio.mjs','track.json']) {
    await copyFile(new URL('../assets/starter/' + file, import.meta.url),
      join(target, file), constants.COPYFILE_EXCL);
  }
  console.log('Created project at', target);
  console.log('In that directory, run npm install and npm start.');
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Choose a new directory. Existing paths are never overwritten.' : error.message);
  process.exitCode = 1;
}
