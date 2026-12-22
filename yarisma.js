/* Takma ad, skor tablosu ve ziyaret sayacı.
   Firebase Realtime Database'e doğrudan bağlanır; bilgiler ayar.js dosyasındadır. */
window.Yaris=(()=>{
const A=window.TBD_AYAR||{},db=(A.veritabani||'').replace(/\/+$/,''),acik=!!(A.apiKey&&db);
const UYE=A.uyeAdresi||'https://identitytoolkit.googleapis.com/v1/accounts:signUp',JETON=A.jetonAdresi||'https://securetoken.googleapis.com/v1/token';
const yerel=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&!A.deneme;
const oku=(k,y)=>{try{return JSON.parse(localStorage.getItem(k))??y}catch{return y}};
const yaz=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}};
const uyu=ms=>new Promise(r=>setTimeout(r,ms)),esc=s=>String(s).replace(/[&<>"']/g,h=>`&#${h.charCodeAt()};`);
const SAAT3=10800000,ARTIR={'.sv':{increment:1}},ZAMAN={'.sv':'timestamp'};
const gun=(geri=0)=>new Date(Date.now()+SAAT3-geri*864e5).toISOString().slice(0,10); // Türkiye günü
const hafta=()=>Math.floor((Date.now()+270000000)/604800000); // pazartesi 00.00'da değişir

/* ---------- BAĞLANTI ---------- */
let jeton=null,jetonIsi=null;
async function jetonAl(){
 const k=oku('tbd-kimlik');
 if(k){
  const r=await fetch(`${JETON}?key=${A.apiKey}`,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(k.yenile)});
  if(r.ok){const o=await r.json();yaz('tbd-kimlik',{uid:o.user_id,yenile:o.refresh_token});return{uid:o.user_id,t:o.id_token,bitis:Date.now()+o.expires_in*1000}}
  if(r.status!=400)throw Error('kimlik');
  yaz('tbd-kimlik',null);
 }
 const r=await fetch(`${UYE}?key=${A.apiKey}`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{"returnSecureToken":true}'});
 if(!r.ok)throw Error('kimlik');
 const o=await r.json();yaz('tbd-kimlik',{uid:o.localId,yenile:o.refreshToken});
 return{uid:o.localId,t:o.idToken,bitis:Date.now()+o.expiresIn*1000};
}
async function kimlik(){
 if(jeton&&jeton.bitis>Date.now()+60000)return jeton;
 return jeton=await(jetonIsi||=jetonAl().finally(()=>jetonIsi=null));
}
async function iste(yol,{y='GET',v,yetki,sorgu={},son}={}){
 const p=new URLSearchParams(sorgu);if(yetki)p.set('auth',(await kimlik()).t);
 const r=await fetch(`${db}/${yol}.json?${p}`,{method:y,body:v===undefined?undefined:JSON.stringify(v),keepalive:!!son});
 if(!r.ok)throw Object.assign(Error('istek'),{kod:r.status});
 return r.json();
}

/* ---------- ZİYARET SAYACI ---------- */
function say(...neler){
 if(!acik||yerel)return Promise.resolve();
 const v={};for(const n of neler){const[a,yer]=n.split('@');if(yer!='toplam')v[`gunler/${gun()}/${a}`]=ARTIR;if(yer!='gun')v['toplam/'+a]=ARTIR}
 return iste('',{y:'PATCH',v}).catch(()=>{});
}
function ziyaret(){
 if(!acik||yerel)return;
 let o=null;try{o=sessionStorage.getItem('tbd-oturum')}catch{}
 if(!o){
  o=[...crypto.getRandomValues(new Uint8Array(9))].map(x=>x.toString(36).padStart(2,'0')).join('');try{sessionStorage.setItem('tbd-oturum',o)}catch{}
  const son=oku('tbd-ziyaret'),n=['ziyaret'];if(son!=gun())n.push('tekil@gun');if(!son)n.push('tekil@toplam');
  say(...n);yaz('tbd-ziyaret',gun());
 }
 const vur=()=>{if(!document.hidden)iste('burada/'+o,{y:'PUT',v:ZAMAN}).catch(()=>{})};
 vur();setInterval(vur,60000);document.addEventListener('visibilitychange',vur);
 addEventListener('pagehide',()=>iste('burada/'+o,{y:'DELETE',son:1}).catch(()=>{}));
}

/* ---------- OYUNCU ---------- */
let ben=oku('tbd-ben'),kuyruk=oku('tbd-kuyruk',[]),sonOyun=0,calisiyor=false,ret=0;
const KUFUR=['amk','amq','aminak','aminiz','amcik','orospu','orosbu','pic','sikeyim','siktir','sikim','sikik','yarrak','yarak','gavat','pezevenk','ibne','gotveren','kahpe','kaltak','serefsiz','pust','fuck','bitch','nigger','nigga','hitler','porno'];
const anahtar=ad=>ad.toLocaleLowerCase('tr').replace(/[ıçğöşüâîû]/g,h=>({'ı':'i','ç':'c','ğ':'g','ö':'o','ş':'s','ü':'u','â':'a','î':'i','û':'u'}[h])).replace(/[^a-z0-9]/g,'');
const hata=m=>Object.assign(Error(m),{bizden:1});
async function katil(ham){
 const ad=ham.replace(/\s+/g,' ').trim(),adk=anahtar(ad);
 if(ad.length<2||ad.length>16)throw hata('Takma ad 2 ile 16 karakter arasında olmalı.');
 if(adk.length<2)throw hata('Takma adda en az iki harf ya da rakam olmalı.');
 if(KUFUR.some(k=>k.length<4?adk==k:adk.includes(k)))throw hata('Bu takma ad uygun değil, başka bir tane dene.');
 const{uid}=await kimlik(),[sahip,e]=await Promise.all([iste('adlar/'+adk),iste('oyuncular/'+uid)]);
 if(sahip&&sahip!=uid)throw hata('Bu takma ad alınmış, başka bir tane dene.');
 const w=hafta(),v={['adlar/'+adk]:uid,['oyuncular/'+uid]:e?{...e,ad,adk}:{ad,adk,toplam:0,skor:0,rekor:0,oyun:0,bilinen:0,hafta:w,haftaPuan:0,haftaSira:w*1e6,son:0}};
 if(e&&e.adk!=adk)v['adlar/'+e.adk]=null;
 try{await iste('',{y:'PATCH',v,yetki:1})}catch(h){throw h.kod==401?hata('Bu takma ad alınmış, başka bir tane dene.'):h}
 ben={ad,uid};yaz('tbd-ben',ben);
 if(!e&&sonOyun){kuyruk.push(sonOyun);yaz('tbd-kuyruk',kuyruk)}sonOyun=0;
 await isle();
 const b=$('sonkatil');if(b){const p=document.createElement('p');p.className='puan';p.setAttribute('role','status');p.textContent=kuyruk.length?'Takma adın alındı, puanın birazdan tabloya girecek.':'Takma adın alındı, puanın tabloda.';b.replaceWith(p)}
}
async function sil(){
 const{uid}=await kimlik(),e=await iste('oyuncular/'+uid);
 if(e)await iste('',{y:'PATCH',yetki:1,v:{['oyuncular/'+uid]:null,['adlar/'+e.adk]:null}});
 unut();
}
function unut(){ben=null;kuyruk=[];yaz('tbd-ben',null);yaz('tbd-kuyruk',null);ciz()}
function oyunBitti(p){
 if(!acik)return;
 say(...(p?['oyun','bilinen']:['oyun']));
 if(!ben){sonOyun=p;return}
 kuyruk.push(p);yaz('tbd-kuyruk',kuyruk);isle();
}
/* Biten oyunları sırayla yazar. İnternet yoksa sırada bekler, sonra gönderir. */
async function isle(){
 if(calisiyor||!ben)return;calisiyor=true;let tekrar=0;
 try{
  while(kuyruk.length){
   const p=kuyruk[0],{uid}=await kimlik(),e=await iste('oyuncular/'+uid);
   if(!e){unut();break}
   const bekle=e.son+4600-Date.now();if(bekle>0)await uyu(Math.min(bekle,5000));
   const w=hafta(),hp=(e.hafta==w?e.haftaPuan:0)+p,sk=p?e.skor+p:0;
   await iste('oyuncular/'+uid,{y:'PUT',yetki:1,v:{...e,toplam:e.toplam+p,skor:sk,rekor:Math.max(e.rekor,sk),oyun:e.oyun+1,bilinen:e.bilinen+(p?1:0),hafta:w,haftaPuan:hp,haftaSira:w*1e6+hp,son:ZAMAN}});
   ret=0;kuyruk.shift();yaz('tbd-kuyruk',kuyruk);
  }
 }catch(h){
  if(h.kod==401&&++ret>2){ret=0;kuyruk.shift();yaz('tbd-kuyruk',kuyruk)}
  if(h.kod==401)tekrar=6000;
 }finally{calisiyor=false}
 if(tekrar)setTimeout(isle,tekrar);
 return tabloCiz();
}

/* ---------- TABLO ---------- */
const $=i=>document.getElementById(i),SEKME={hafta:['Bu hafta','haftaPuan'],toplam:['Tüm zamanlar','toplam'],rekor:['En iyi seri','rekor']};
const ACIKLAMA={hafta:'Pazartesiden beri toplanan puanlar. Her hafta sıfırdan başlar.',toplam:'Başından beri toplanan bütün puanlar.',rekor:'Hiç yanılmadan üst üste toplanan en yüksek puan.'};
let sekme='hafta',ADET=20,cizimNo=0;
async function sirala(s){
 const alan=s=='hafta'?'haftaSira':s,bas=s=='hafta'?hafta()*1e6+1:1;
 const o=await iste('oyuncular',{sorgu:{orderBy:JSON.stringify(alan),startAt:bas,limitToLast:ADET}});
 return Object.entries(o||{}).map(([uid,x])=>({uid,ad:x.ad,puan:x[SEKME[s][1]],bilinen:x.bilinen,oyun:x.oyun,son:x.son})).sort((a,b)=>b.puan-a.puan||a.son-b.son);
}
async function tabloCiz(){
 if(!acik||!$('sira'))return;
 const no=++cizimNo;ciz();
 try{
  const l=await sirala(sekme),e=ben?await iste('oyuncular/'+ben.uid):null;if(no!=cizimNo)return;
  if(ben&&e&&e.ad!=ben.ad){ben.ad=e.ad;yaz('tbd-ben',ben);ciz()}
  let onceki=null,sira=0;
  $('sira').innerHTML=l.length?`<table><thead><tr><th>Sıra</th><th>Takma ad</th><th>Puan</th><th>Bildiği</th></tr></thead><tbody>${l.map((x,i)=>{if(x.puan!=onceki){sira=i+1;onceki=x.puan}return`<tr class="${ben&&x.uid==ben.uid?'ben':''}"><td>${sira}</td><td>${esc(x.ad)}${ben&&x.uid==ben.uid?' <small>sen</small>':''}</td><td>${+x.puan}</td><td>${+x.bilinen}/${+x.oyun}</td></tr>`}).join('')}</tbody></table>`:`<p class="bos">${sekme=='hafta'?'Bu hafta henüz kimse puan almadı.':'Tabloda henüz kimse yok.'} İlk sen ol.</p>`;
  let n='';
  if(e&&!l.some(x=>x.uid==ben.uid)){
   const p=sekme=='hafta'?(e.hafta==hafta()?e.haftaPuan:0):e[SEKME[sekme][1]];
   n=l.length<ADET?`Senin puanın ${p}. Bir karakter bil, tabloya gir.`:`Senin puanın ${p}. İlk ${ADET} için ${l.at(-1).puan-p+1} puan daha gerek.`;
  }else if(!ben)n='Tabloya girmek için bir takma ad al.';
  $('siranot').textContent=n;
 }catch{if(no==cizimNo){$('sira').innerHTML='<p class="bos">Tablo şu an açılmıyor. Birazdan yeniden denenecek.</p>';$('siranot').textContent=''}}
}
function ciz(){
 if(!acik||!$('sekmeler'))return;
 $('sekmeler').innerHTML=Object.entries(SEKME).map(([k,[b]])=>`<button type="button" data-s="${k}" aria-pressed="${k==sekme}">${b}</button>`).join('');
 $('sekmenot').textContent=ACIKLAMA[sekme];
 $('adac').textContent=ben?ben.ad:'Takma ad al';$('adac2').textContent=ben?'Takma adımı değiştir':'Takma ad al';
}

/* ---------- TAKMA AD PENCERESİ ---------- */
function adSor(){
 $('takmabas').textContent=ben?'Takma adın':'Yarışa katıl';$('takmaad').value=ben?ben.ad:'';$('takmahata').textContent='';
 $('takmagir').textContent=ben?'Kaydet':'Yarışa katıl';$('takmasil').hidden=!ben;$('takmasil').textContent='Takma adımı ve puanlarımı sil';delete $('takmasil').dataset.emin;
 $('takma').showModal();$('takmaad').focus();
}
async function mesgul(is){
 const d=[$('takmagir'),$('takmasil')];d.forEach(b=>b.disabled=true);$('takmahata').textContent='';
 try{await is();$('takma').close()}catch(h){$('takmahata').textContent=h.bizden?h.message:'Bağlanılamadı. İnternetini kontrol edip yeniden dene.'}
 d.forEach(b=>b.disabled=false);
}
function kur(){
 if(!acik)return;
 document.querySelectorAll('[data-yaris]').forEach(e=>e.hidden=false);
 $('sekmeler').addEventListener('click',e=>{const b=e.target.closest('button');if(b){sekme=b.dataset.s;tabloCiz();$('sekmeler').querySelector('[aria-pressed=true]').focus()}});
 $('adac').addEventListener('click',adSor);$('adac2').addEventListener('click',adSor);
 $('takmaform').addEventListener('submit',e=>{e.preventDefault();mesgul(()=>katil($('takmaad').value))});
 $('takmasil').addEventListener('click',()=>{const b=$('takmasil');if(!b.dataset.emin){b.dataset.emin=1;b.textContent='Emin misin? Geri alınamaz, silmek için yine bas';return}mesgul(async()=>{await sil();tabloCiz()})});
 $('takmakapat').addEventListener('click',()=>$('takma').close());
 addEventListener('online',isle);setInterval(()=>{if(!document.hidden)tabloCiz()},60000);
 ziyaret();ciz();isle();if(!ben)tabloCiz();
}
return{acik,kur,oyunBitti,adSor,iste,gun,hafta,get ben(){return ben}};
})();
