import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
export const url=pathToFileURL(path.resolve('play/index.html')).href;
export async function launch(){
  const family=process.platform;
  const system=family==='win32'
    ? [process.env.PROGRAMFILES,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA]
        .filter(Boolean).flatMap(root=>['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe'].map(f=>path.join(root,f)))
    : family==='darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
      : ['/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome'];
  const executablePath=process.env.CHROME || [chromium.executablePath(),...system].find(f=>fs.existsSync(f));
  if(!executablePath || !fs.existsSync(executablePath))throw new Error('Set CHROME to a Chromium/Chrome/Edge executable, or run npx playwright-core install chromium.');
  return chromium.launch({executablePath,headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--no-first-run',...(process.platform==='win32'?['--use-angle=d3d11']:[])]})
}
export function watch(page,localPage){
  const errors=[];
  page.on('request',r=>{if(!/^(data|file|blob):/.test(r.url())&&(!localPage||r.url().split('#')[0]!==localPage))errors.push(r.url())});
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,1300));if(m.type()==='error')errors.push(m.text())});
  return errors
}
