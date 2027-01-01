// Test-only fixture for Playwright. Serve only the public files.
import {createServer} from 'node:https';
import {createHash,X509Certificate} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {extname,join,resolve} from 'node:path';
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html',
  '.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json'};
export function preview(port=4173) {
  const base=resolve('downloads/web');
  const files=new Map(['index.html','app.js','style.css','mark.webp','sw.js',
    'icon-180.png','icon-192.png','icon-512.png','manifest.webmanifest','LICENSE',
    'THIRD-PARTY-NOTICES.md','UNICODE-LICENSE.txt'].map(name=>['/app/'+name,readFileSync(join(base,name))]));
  // A unique test certificate lives in memory for one run. Chromium
  // accepts only this additional key, without modifying system trust.
  const pem=execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout','-',
    '-subj','/CN=127.0.0.1','-days','1','-addext','subjectAltName=IP:127.0.0.1'],
    {encoding:'utf8',stdio:['ignore','pipe','ignore']});
  const cert=pem.slice(pem.indexOf('-----BEGIN CERTIFICATE'));
  const spki=new X509Certificate(cert).publicKey.export({format:'der',type:'spki'});
  const pin=createHash('sha256').update(spki).digest('base64');
  const server=createServer({key:pem,cert,minVersion:'TLSv1.3'},(req,res)=>{
    const path=req.url==='/app/'?'/app/index.html':req.url;
    if(req.headers.host!=='127.0.0.1:'+server.address().port||req.method!=='GET'||!files.has(path)){
      res.writeHead(404);res.end();return;
    }
    res.writeHead(200,{'Content-Type':types[extname(path)]||'text/plain','X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'no-referrer','Cache-Control':'no-cache','X-Frame-Options':'DENY'});
    res.end(files.get(path));
  });
  return new Promise((done,fail)=>{
    server.once('error',fail);
    server.listen(port,'127.0.0.1',()=>done({server,pin,url:'https://127.0.0.1:'+server.address().port+'/app/'}));
  });
}
