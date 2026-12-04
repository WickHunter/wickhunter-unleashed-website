/* Source attribution (2026-12-04): remember how a visitor first arrived (utm_* / ref / src)
   for 30 days and pass it to Hub trial and checkout links, so trials can be attributed
   to outreach, partner articles and campaigns. Stores only campaign tags, nothing personal. */
(function(){
  var KEY='wh_src', TTL=30*24*3600*1000, P=['utm_source','utm_medium','utm_campaign','utm_content','ref','src'];
  function read(){try{var v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&Date.now()-v.t<TTL)return v.p;}catch(e){}return null;}
  function save(p){try{localStorage.setItem(KEY,JSON.stringify({t:Date.now(),p:p}));}catch(e){}}
  var q=new URLSearchParams(location.search), found={}, any=false;
  P.forEach(function(k){var v=q.get(k);if(v){found[k]=v.slice(0,80);any=true;}});
  if(!any&&document.referrer){try{var h=new URL(document.referrer).hostname;if(h&&!/wickhunterunleashed\.com$/.test(h)){found.utm_source=h.slice(0,80);found.utm_medium='referral';any=true;}}catch(e){}}
  var cur=read(); if(any&&!cur){save(found);cur=found;}
  if(!cur)return;
  function tag(a){try{var u=new URL(a.href);if(u.hostname!=='hub.wickhunterunleashed.com')return;
    Object.keys(cur).forEach(function(k){if(!u.searchParams.has(k))u.searchParams.set(k,cur[k]);});a.href=u.toString();}catch(e){}}
  function all(){Array.prototype.forEach.call(document.querySelectorAll('a[href*="hub.wickhunterunleashed.com"]'),tag);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',all);else all();
  window.whAttribution=cur;
})();
