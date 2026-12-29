const LIBRARY=__HOST_HTML__;
const BIB=__BIB__;
const PDF=__ALLOW__;
const rawBase="https://raw.githubusercontent.com/25126167/reference-documentation/main/";
const enc=path=>path.split('/').map(encodeURIComponent).join('/');
const simple=(message,code=404,headers={})=>new Response(message,{status:code,headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store",...headers}});
const common={"X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow"};
function backup(path){
 const safe=enc(path).replace(/'/g,'%27');
 const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>打开 PDF</title><style>body{max-width:590px;margin:12vh auto;padding:26px;color:#133548;font:17px/1.8 system-ui}a{color:#08665e;margin-right:18px}</style><h1>打开 PDF</h1><p id="status">正在尝试从 GitHub 直接读取文件…</p><a href="https://github.com/25126167/reference-documentation/blob/main/'+safe+'">GitHub 预览</a><a id="get" href="'+rawBase+safe+'">下载 PDF</a><a href="/">返回文献库</a><script>(async()=>{try{const r=await fetch(document.getElementById("get").href,{referrerPolicy:"no-referrer"});if(!r.ok)throw Error();const b=await r.blob();if(!(await b.slice(0,64).text()).includes("%PDF-"))throw Error();location.replace(URL.createObjectURL(b.slice(0,b.size,"application/pdf")))}catch{document.getElementById("status").textContent="暂时无法直接打开文件，可使用下方的预览或下载链接。"}})();</script></html>';
 return new Response(html,{status:200,headers:{...common,"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})
}
function filename(s){return encodeURIComponent(s).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase())}
export default {
 async fetch(request) {
  const u=new URL(request.url),head=request.method==='HEAD';
  if(request.method!=='GET'&&!head)return simple('Method not allowed',405,{Allow:'GET, HEAD'});
  if(u.pathname==='/'||u.pathname==='/index.html'){
   return new Response(head?null:LIBRARY,{headers:{...common,'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'}})
  }
  if(u.pathname==='/references.bib')return new Response(head?null:BIB,{headers:{...common,'Content-Type':'application/x-bibtex; charset=utf-8','Content-Disposition':'attachment; filename="references.bib"'}});
  if(u.pathname==='/zotero'||u.pathname==='/zotero/')return Response.redirect(u.origin+'/#zotero',302);
  if(u.pathname==='/favicon.ico')return new Response(null,{status:204});
  if(!u.pathname.startsWith('/pdf/'))return simple('Not found');
  let path;
  try{path=decodeURIComponent(u.pathname.slice(5))}catch{return simple('Invalid path',400)}
  if(!Object.prototype.hasOwnProperty.call(PDF,path))return simple('文献库中没有这份 PDF。');
  const [size,name]=PDF[path],download=u.searchParams.get('download')==='1';
  const headers=new Headers({...common,'Content-Type':'application/pdf','Content-Disposition':(download?'attachment':'inline')+"; filename=\"paper.pdf\"; filename*=UTF-8''"+filename(name),'Accept-Ranges':'bytes','Cache-Control':'public, max-age=3600, no-transform','Content-Length':String(size)});
  if(head)return new Response(null,{headers});
  const range=request.headers.get('Range'),remote=new Headers({'Accept':'application/pdf, application/octet-stream','Accept-Encoding':'identity','User-Agent':'Jumping-Leg-Research-Library/1.0'});
  const invalid=()=>new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size,'Cache-Control':'no-store'}});
  if(range){
   const m=/^bytes=(\d*)-(\d*)$/i.exec(range.trim());
   if(!m||(!m[1]&&!m[2])||Number(m[1])>=size||(!m[1]&&m[2]==='0')||(m[1]&&m[2]&&Number(m[1])>Number(m[2])))return invalid();
   remote.set('Range',range)
  }
  const source=rawBase+enc(path);
  try{
   const r=await fetch(source,{headers:remote,redirect:'error'});
   if(r.status===416)return invalid();
   if(![200,206].includes(r.status)||!r.body||/text\/html|text\/plain|application\/json/i.test(r.headers.get('content-type')||''))throw Error('Unexpected reply');
   if(r.status===206){
    const contentRange=r.headers.get('Content-Range')||'',m=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(contentRange);
    if(!m||!range||Number(m[3])!==size)throw Error('Unexpected range');
    headers.set('Content-Range',contentRange);
    headers.set('Content-Length',String(Number(m[2])-Number(m[1])+1))
   }else if(r.headers.get('Content-Length')&&Number(r.headers.get('Content-Length'))!==size&&!r.headers.get('Content-Encoding'))throw Error('Wrong size');
   return new Response(r.body,{status:r.status,headers})
  }catch{
   if(download)return Response.redirect(source,302);
   return backup(path)
  }
 }
};
