import http from 'node:http';
import {existsSync,readFileSync} from 'node:fs';
import os from 'node:os';
const file=new URL('../play/index.html',import.meta.url);
if(!existsSync(file)){console.error('Run npm run build first.  请先运行 npm run build。');process.exit(1)}
const port=Number(process.env.PORT||(process.argv.includes('--phone')?6368:6367));
const phone=process.argv.includes('--phone');
const net=Object.entries(os.networkInterfaces()).flatMap(([name,items])=>items.filter(e=>e.family==='IPv4'&&!e.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(e.address)).map(e=>({name,ip:e.address})));
net.sort((a,b)=>Number(/virtual|vmware|vpn|wsl|bluetooth|hyper-v|vEthernet/i.test(a.name))-Number(/virtual|vmware|vpn|wsl|bluetooth|hyper-v|vEthernet/i.test(b.name)));
const addr=phone?net[0]?.ip:'127.0.0.1';
if(!addr){console.error('没有找到局域网地址。请确认电脑已连接到与手机相同的 Wi-Fi。');process.exit(1)}
const address='http://'+addr+':'+port+'/';
const server=http.createServer((req,res)=>{
  const path=req.url.split('?')[0];
  if(!['/','/index.html'].includes(path)||!['HEAD','GET'].includes(req.method)){res.writeHead(404);res.end();return}
  const bytes=readFileSync(file);
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Length':bytes.length,'X-Content-Type-Options':'nosniff'});
  res.end(req.method==='HEAD'?undefined:bytes)
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'端口已占用，检查之前是否已开启试玩。':e.message);process.exitCode=1});
server.listen(port,addr,async()=>{
  if(phone){
    console.log('请在同一个 Wi-Fi 下用手机浏览器输入下方网址。');
  }
  console.log('遗迹狂飙  ·  1200 m   '+address);
  console.log('断桥练习  ·  840 m 起步   '+address+'?practice=bridge');
  console.log('按 Ctrl+C 或关闭此窗口即可停止服务。')
})
