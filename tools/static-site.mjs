// Purely local export. Works both at a domain root and below a project prefix.
import {copyFileSync, mkdirSync, writeFileSync} from 'node:fs';
mkdirSync('dist/bridge',{recursive:true});
copyFileSync('play/index.html','dist/index.html');
writeFileSync('dist/bridge/index.html',`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>遗迹狂飙 · 断桥练习</title>
<a href="../index.html?practice=bridge">进入断桥练习 · Bridge practice</a>
<script>location.replace('../index.html?practice=bridge')</script></html>`);
writeFileSync('dist/.nojekyll','');
console.log('Static files in dist/. Routes: ./ and ./bridge/');
