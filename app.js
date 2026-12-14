'use strict';
const $=id=>document.getElementById(id), APP='sw-chronology-watchlog', KEY='hisaco-sw-chronology-watchlog-v1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().trim();
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='1900-01-01'&&d<=today()&&!Number.isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
function sanitize(raw){const out=Object.create(null);if(!object(raw))return out;for(const [k,r] of Object.entries(raw)){if(/^[a-z0-9-]{1,80}$/.test(k)&&object(r)&&(r.checked===true||validDate(r.date)))out[k]={checked:r.checked===true,date:validDate(r.date)?r.date:''}}return out}
let saved=Object.create(null),rows=[],eras=[],map=new Map(),mode='main',current=null,noticeTimer;
try{saved=sanitize(JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{setTimeout(()=>notice('保存したデータを読み込めませんでした。'),100)}
function notice(s){$('notice').textContent=s;$('notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,4300)}
function persist(next){try{localStorage.setItem(KEY,JSON.stringify(next));saved=next;return true}catch{notice('保存できませんでした。ブラウザの設定をご確認ください。');return false}}
function set(id,v){const next={...saved};if(v.checked||v.date)next[id]=v;else delete next[id];return persist(next)}
function counts(){
 const all=rows.length, done=rows.filter(c=>saved[c.id]?.checked).length,cw=rows.filter(c=>c.rank),cwDone=cw.filter(c=>saved[c.id]?.checked).length, pct=all?Math.round(100*done/all):0;
 $('progressText').textContent='視聴済み '+done+' / '+all+' 項目';
 $('cwProgress').textContent='クローン・ウォーズ '+cwDone+' / '+cw.length+'（TV133話＋劇場版）';
 $('progressBar').style.width=pct+'%';$('meter').setAttribute('aria-valuenow',String(pct));$('next').disabled=!rows.some(c=>(mode!=='cw'||c.rank)&&!saved[c.id]?.checked);
}
function link(url){try{const u=new URL(url);return u.protocol==='https:'&&['www.starwars.com','www.disneyplus.com','www.starwars.jp'].includes(u.hostname)?esc(u.href):''}catch{return ''}}
function entry(c){
 const r=saved[c.id]||{}, source=link(c.source);
 return '<article id="item-'+c.id+'" class="card entry"><label class="checklabel"><input type="checkbox" aria-label="'+esc(c.title)+'を視聴済みにする" data-check="'+c.id+'" '+(r.checked?'checked':'')+'></label><div><div class="topline">'+(c.rank?'公式順 '+String(c.rank).padStart(3,'0')+' ・ ':'')+esc(c.slot)+(c.slot?' ・ ':'')+esc(c.kind)+'</div><div class="title">'+esc(c.title)+'</div>'+(c.en?'<div class="meta">'+esc(c.en)+'</div>':'')+(c.why?'<span class="pill">'+esc(c.why)+'</span>':'')+
 (c.note||source?'<details><summary>時系列の補足・出典</summary>'+(c.note?'<p class="meta">'+esc(c.note)+'</p>':'')+(source?'<a target="_blank" rel="noopener" href="'+source+'">公式情報 ↗</a>':'')+'</details>':'')+
 '<div class="row"><button type="button" data-date="'+c.id+'">'+(r.date?'視聴日を編集':'視聴日を入れる')+'</button>'+(r.date?'<time class="date" datetime="'+esc(r.date)+'">'+esc(r.date.replaceAll('-','/'))+'</time>':'')+'</div></div></article>';
}
function render(keep=true){
 counts();if(mode==='settings')return;
 const keepBlocks=keep?new Set([...document.querySelectorAll('.block[open]')].map(x=>x.id)):new Set();
 const query=norm($('q').value).split(/\s+/).filter(Boolean),era=$('era').value,filter=$('filter').value;
 const matching=rows.filter(c=>(mode!=='cw'||c.rank)&&(!era||c.era===era)&&(!filter||(filter==='done')===!!saved[c.id]?.checked)&&query.every(x=>norm([c.title,c.en,c.slot,c.era,c.rank?'クローン・ウォーズ clone wars':''].join(' ')).includes(x)));
 let html='',lastEra='',buf=[],group=0, open=!!(query.length||filter);
 function flush(){if(!buf.length)return;const id='cw-block-'+buf[0].rank,key=buf[0].rank+'〜'+buf[buf.length-1].rank;
 html+='<details class="block" id="'+id+'" '+(open||keepBlocks.has(id)?'open':'')+'><summary>クローン・ウォーズ ｜公式順 '+key+'（'+buf.length+'項目）</summary>'+buf.map(entry).join('')+'</details>';buf=[];group++;}
 for(const c of matching){
  if(mode==='main'&&lastEra!==c.era){flush();lastEra=c.era;html+='<h2>'+esc(c.era)+'</h2>'}
  if(mode==='main'&&c.rank){buf.push(c);continue}
  flush();html+=entry(c);
 }
 flush();$('list').innerHTML=html||'<p class="empty">該当する項目はありません。</p>';
}
function repaint(id){const old=$('item-'+id);if(!old)return;const detail=old.querySelector('details')?.open;old.outerHTML=entry(map.get(id));if(detail){const d=$('item-'+id).querySelector('details');if(d)d.open=true}}
function view(to,reset=false){
 mode=to;$('timeline').hidden=to==='settings';$('settings').hidden=to!=='settings';$('era').hidden=to==='cw';
 for(const b of $('modes').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.mode===to));
 $('hint').textContent=to==='cw'?'StarWars.comの全133話＋劇場版の公式時系列順。通常のシーズン順とは違います。':'公式が全シーンを一列に並べたものではありません。並行・回想・推定は各項目に表示。BBYはエピソード4の基準となる戦いより前、ABYは後。';
 if(reset){$('era').value='';$('q').value='';$('filter').value=''}
 render(false);
}
$('modes').onclick=e=>{const b=e.target.closest('[data-mode]');if(b)view(b.dataset.mode,true)};
$('q').oninput=$('era').onchange=$('filter').onchange=()=>render();
$('list').onchange=e=>{
 const input=e.target.closest('[data-check]');if(!input||!map.has(input.dataset.check))return;
 const id=input.dataset.check,r=saved[id]||{date:''};
 if(!set(id,{...r,checked:input.checked})){input.checked=!!r.checked;return}
 if($('filter').value)render();else counts();
};
$('list').onclick=e=>{
 const b=e.target.closest('[data-date]');if(!b||!map.has(b.dataset.date))return;
 current=b.dataset.date;$('dateName').textContent=map.get(current).title;$('date').max=today();$('date').value=saved[current]?.date||'';$('erase').hidden=!$('date').value;$('dialog').showModal();
};
$('today').onclick=()=>$('date').value=today();
$('cancel').onclick=()=>$('dialog').close();
$('erase').onclick=()=>{if(current&&set(current,{checked:!!saved[current]?.checked,date:''})){repaint(current);$('dialog').close()}};
$('dateForm').onsubmit=e=>{e.preventDefault();const d=$('date').value;if(!current||!validDate(d))return;
 if(set(current,{checked:true,date:d})){if($('filter').value)render();else{repaint(current);counts()}$('dialog').close();notice('視聴日を保存しました')}
};
$('next').onclick=()=>{
 const target=rows.find(c=>(mode!=='cw'||c.rank)&&!saved[c.id]?.checked);if(!target)return;
 view(mode==='cw'?'cw':'main',true);const el=$('item-'+target.id);const block=el?.closest('.block');if(block)block.open=true;el?.scrollIntoView({block:'center',behavior:'smooth'});el?.querySelector('input')?.focus({preventScroll:true});
};
$('toTop').onclick=()=>scrollTo({top:0,behavior:'smooth'});
addEventListener('scroll',()=>$('toTop').hidden=scrollY<350,{passive:true});
$('backup').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify({app:APP,version:1,records:saved},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='starwars-watchlog-'+today()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),45000)};
$('restore').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const f=$('file').files?.[0];$('file').value='';if(!f)return;
 try{
 const raw=f.size<=2e6?JSON.parse(await f.text()):null;if(raw?.app!==APP||raw.version!==1||!object(raw.records))throw Error('file');
 const entries=sanitize(raw.records), next={...entries,...saved};
 for(const [key,r] of Object.entries(entries))if(saved[key])next[key]={checked:r.checked||saved[key].checked,date:saved[key].date||r.date};
 if(confirm('今ある記録を残し、バックアップから追加しますか？')&&persist(next)){counts();notice('記録を読み込みました')}
 }catch{notice('銀河視聴手帳のバックアップを読み込めませんでした')}
};
async function init(){
 try{
 const r=await fetch('./catalog.json');if(!r.ok)throw Error('http');const data=await r.json();
 if(!Array.isArray(data.cards)||!data.cards.length)throw Error('data');rows=data.cards;eras=data.eras;map=new Map(rows.map(c=>[c.id,c]));
 $('era').insertAdjacentHTML('beforeend',eras.map(x=>'<option>'+esc(x)+'</option>').join(''));
 $('sources').innerHTML=Object.entries(data.refs).filter(([,u])=>link(u)).map(([t,u])=>'<p><a target="_blank" rel="noopener" href="'+link(u)+'">'+esc(t)+' ↗</a></p>').join('');
 $('version').textContent='リスト更新：'+data.updated;render();if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{});
 }catch{$('list').textContent='一覧を読み込めません。GitHub Pagesの公開ページを開き、catalog.jsonがindex.htmlと同じ場所にあるか確認してください。'}
 finally{$('list').setAttribute('aria-busy','false')}
}
init();
