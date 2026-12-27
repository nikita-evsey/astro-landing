// One pseudonymous page-load snapshot. Never read field values, anchor text or private URLs.
(()=>{
"use strict";
const path=location.pathname,query=new URLSearchParams(location.search);
if(location.origin!=="https://astrotherapiest.com" || window.spaceMetricsLoaded ||
   query.has("preview") || String(window.ASTRO_AB||"").startsWith("preview-") || query.has("t") || query.has("order") ||
   /^\/(?:admin|anketa|ankety|login|moi|space-marketing-os)(?:\/|$)/.test(path) ||
   path.includes("/koleso/") || (path==="/zapis/" && (!query.get("p") || window.__zapisT)))return;
try{
  if(query.get("space_qa")==="1")sessionStorage.setItem("space_qa","1");
  if(query.get("space_qa")==="0")sessionStorage.removeItem("space_qa");
  if(sessionStorage.getItem("space_qa")==="1")return;
}catch{}
const allowed=()=>!window.__zapisT && !new URLSearchParams(location.search).has("order") && ["all","auto"].includes(window.astroConsent?.());
if(!allowed())return;
window.spaceMetricsLoaded=true;
const endpoint="https://crm.astrotherapiest.com/v1/engagement",events=[],once=new Set();
let src={};try{src=JSON.parse(sessionStorage.getItem("astro_src")||"{}")||{}}catch{}
const clean=x=>typeof x==="string"&&/^[\p{L}\d ._:+-]{1,100}$/u.test(x)&&!/^\+?\d{7,11}$/.test(x)?x:"";
const utm=k=>clean(query.get("utm_"+k)||src["utm_"+k]);
let placement=clean(query.get("placement"));
try{
  if(placement||query.has("utm_campaign")||query.has("utm_source")||query.has("fbclid"))sessionStorage.setItem("space_placement",placement);
  else placement=clean(sessionStorage.getItem("space_placement"));
}catch{}
const ab=String(window.ASTRO_AB||"").match(/^([ab])$/);
const snapshot={id:Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join(""),page:path,version:"v1"+(ab?"-"+ab[1]:""),
  source:utm("source"),medium:utm("medium"),campaign:utm("campaign"),ad:utm("content"),adset:utm("term"),placement,events,rev:0};
const visible=()=>document.visibilityState==="visible"&&!document.prerendering;
let dirty=false,timer,tries=0;
function flush(exit=false){
  clearTimeout(timer);timer=null;
  if(!dirty||!allowed()||snapshot.rev>=256||!events.length)return;
  dirty=false;snapshot.rev++;
  const body=JSON.stringify(snapshot);
  const retry=()=>{if(++tries<4&&allowed()){dirty=true;schedule()}};
  try{
    if(exit&&navigator.sendBeacon?.(endpoint,new Blob([body],{type:"text/plain"})))return;
    fetch(endpoint,{method:"POST",body,credentials:"omit",referrerPolicy:"no-referrer",keepalive:true})
      .then(r=>{if(!r.ok)retry();else tries=0},retry);
  }catch{retry()}
}
function schedule(){if(!timer)timer=setTimeout(flush,1500)}
// Mask records only an API call, including an API queue, never a delivery receipt.
const targets=[
 name=>window.gtag("event",name,{send_to:"G-HBWEPMMFEG"}),
 name=>{window.ym(114172197,"params",{space:{[name]:1}});window.ym(114172197,"reachGoal",name)},
 name=>window.fbq("trackCustom",name),
 name=>window.clarity("event",name),
 name=>window.hj("event",name)
];
function send(row){
  if(!allowed())return;
  targets.forEach((f,i)=>{
    const bit=1<<i;
    if(row[1]&bit)return;
    try{f(row[0]);row[1]|=bit;dirty=true}catch{}
  });
}
function hit(key,id="",dedup=key){
  if(!visible()||!allowed()||events.length>=128||once.has(dedup))return;
  once.add(dedup);
  const row=["sp_"+key,0,id];events.push(row);dirty=true;send(row);schedule();
}
const pos=a=>a.includes("top")?"top":a.includes("mid")?"mid":a.includes("footer")?"footer":"bottom";
const mirror={view_item:"item",view_item_list:"list",select_item:"select",review_play:"review_play",review_complete:"review_complete",review_open:"review_open",review_scroll:"review_scroll",site_click:"site_click",web_form_start:"form_start",web_form_error:"form_error",add_to_cart:"cart",add_shipping_info:"shipping",accept_terms:"terms",enter_email:"email",select_kids:"kids",select_express:"express"};
// Keep GTM's original events intact. The sp_* comparison series never emits leads or orders.
function read(o){
  if(!o||typeof o.event!=="string")return;
  if(o.event==="button_zapisatsia"&&/^[A-Za-z0-9]{10}$/.test(o.click_id)){
    hit("book_"+(o.booking_flow==="web"?"web":"tg")+"_"+pos(String(o.place||"")),o.click_id,o.click_id);
    flush(true);
  }else if(Object.prototype.hasOwnProperty.call(mirror,o.event)){
    const k=mirror[o.event];hit(k,"",/^(review_|site_click|form_error)/.test(k)?k+events.length:k);
  }
}
let dl=window.dataLayer,original=dl.push;
dl.push=function(...args){
  const n=original.apply(this,args);
  for(const a of args)try{read(a)}catch{}
  return n;
};
let elapsed=0,active=0,last=null,until=0,started=false,ready=document.readyState==="complete";
const thresholds=[1,3,5,10,30,60,120],inView=new Map();
function tick(){
  const now=performance.now();
  if(last!==null){
    elapsed+=now-last;active+=Math.max(0,Math.min(until,now)-last);
  }
  last=visible()?now:null;
  if(!visible()||!allowed()){until=0;return}
  if(!started){started=true;hit("view");dl.slice().forEach(read)}
  if(ready)hit("load");
  for(const s of thresholds){
    if(elapsed>=s*1000)hit("visible_"+s);
    if(active>=s*1000)hit("active_"+s);
  }
  for(const k of inView.values())hit(k);
}
function input(){
  if(!visible()||!allowed())return;
  const now=performance.now();
  if(until<now)tick();
  until=now+5000;
}
for(const t of ["pointerdown","touchstart","wheel","keydown","pointermove"])addEventListener(t,input,{passive:true});
let queued=false;
function depth(){
  queued=false;
  const y=Math.max(0,window.scrollY);
  if(!visible()||!y)return;
  for(const n of [1,100,300])if(y>=n)hit("px_"+n);
  const pct=(y+innerHeight+1)*100/Math.max(1,document.documentElement.scrollHeight);
  for(let n=10;n<=100&&n<=pct;n+=10)hit("depth_"+n)
}
addEventListener("scroll",()=>{input();if(!queued){queued=true;requestAnimationFrame(depth)}},{passive:true});
if(window.IntersectionObserver){
  const keys=new Map(),io=new IntersectionObserver(entries=>{
    for(const e of entries){
      if(e.isIntersecting&&e.intersectionRatio>=.5)inView.set(e.target,keys.get(e.target));
      else inView.delete(e.target);
    }
    tick();
  },{threshold:[0,.5]});
  const watch=(el,key)=>{if(el&&!keys.has(el)){keys.set(el,key);io.observe(el)}};
  document.querySelectorAll("main h2").forEach((el,i)=>{if(i<30)watch(el,"section_"+(i+1))});
  document.querySelectorAll(".price,.fee,.cta-price").forEach(el=>watch(el,"price"));
  document.querySelectorAll(".rv-track,.story .by").forEach(el=>watch(el,"reviews"));
  document.querySelectorAll('a.cta,#cta-web,a[data-web-cta],footer a[href*="t.me/astrotherapiest_bot"]').forEach(el=>watch(el,"cta_"+pos(el.dataset.place||el.dataset.webCta||(el.closest("footer")?"footer":""))));
}
document.addEventListener("toggle",e=>{if(e.target.tagName==="DETAILS"&&e.target.open)hit("faq")},true);
const videos=new WeakMap();let videoId=0;
for(const t of ["playing","timeupdate","ended"])document.addEventListener(t,e=>{
  const v=e.target;if(v.tagName!=="VIDEO"||!visible())return;
  if(!videos.has(v))videos.set(v,++videoId);
  const mark=x=>hit("video_"+x,"","v"+videos.get(v)+"_"+x);
  if(t==="playing")mark("start");
  if(t==="ended")mark("end");
  if(v.duration>0&&Number.isFinite(v.duration)&&!v.seeking)
    for(const n of [25,50,75])if(v.currentTime/v.duration>=n/100)mark(n);
},true);
addEventListener("load",()=>{ready=true;tick()});
addEventListener("pageshow",tick);
document.addEventListener("prerenderingchange",tick);
document.addEventListener("visibilitychange",()=>{tick();if(!visible())flush(true)});
addEventListener("pagehide",()=>{last=null;until=0;flush(true)});
let retries=0;
setInterval(()=>{
  if(!visible()||!allowed())return;
  tick();
  if(retries++<20){
    for(const row of events)if(row[1]!==31)send(row);
    if(dirty)schedule();
  }
},500);
tick();
})();
