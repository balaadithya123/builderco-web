(function(){
'use strict';
document.documentElement.classList.add('js');
var $=function(s,r){return (r||document).querySelector(s)};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var clamp=function(v,a,b){a=a==null?0:a;b=b==null?1:b;return Math.min(b,Math.max(a,v))};
var ease=function(t){return 1-Math.pow(1-t,3)};
var vh=function(){return window.innerHeight||800};

/* ---------- 1. PROFILES / FLIP CARD ---------- */
var profiles=[
 {i:'KA',n:'K. Arumugam',r:'Electrician · 8 yrs exp',l:'1 of 3 · Electrician',a:'Adyar, Chennai',s:['Distribution board & MCB repair','Inverter & wiring troubleshooting','Switchboard & ceiling fan installation'],v:'“Prompt service, diagnosed the faulty MCB quickly and replaced it at fair rates.”'},
 {i:'RV',n:'Rajan V.',r:'Plumber · 11 yrs exp',l:'2 of 3 · Plumber',a:'Guindy, Chennai',s:['Concealed pipe leak detection & repair','Overhead tank & booster pump setup','Bathroom fitting & drainage clearing'],v:'“Fixed the main line leak in one visit with zero hidden charges.”'},
 {i:'SM',n:'S. Murugan',r:'Carpenter · 10 yrs exp',l:'3 of 3 · Carpenter',a:'Porur, Chennai',s:['Modular wardrobe & hinge alignment','Main door lock & latch installation','Custom shelving & wood repair'],v:'“Clean finish on our teak door frame and arrived right on time.”'}
];
var cur=0,flipper=$('#flipper'),tilt=$('#tilt'),pillBtns=$$('.pillbtn');
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')}
function renderProfile(i){
  cur=(i+profiles.length)%profiles.length;var p=profiles[cur];
  flipper.classList.remove('flipped');
  $('#c-av').textContent=p.i;$('#c-name').textContent=p.n;$('#c-role').textContent=p.r;$('#c-count').textContent=p.l;$('#c-rev').textContent=p.v;
  $('#c-spec').innerHTML=p.s.map(function(s){return '<li><svg class="i"><use href="#i-check"/></svg><span>'+esc(s)+'</span></li>'}).join('');
  pillBtns.forEach(function(b,k){b.classList.toggle('on',k===cur)});
}
renderProfile(0);
$('#to-back').onclick=function(){flipper.classList.add('flipped')};
$('#to-front').onclick=function(){flipper.classList.remove('flipped')};
$('#c-flip').onclick=function(){flipper.classList.toggle('flipped')};
$('#c-prev').onclick=function(){renderProfile(cur-1)};
$('#c-next').onclick=function(){renderProfile(cur+1)};
pillBtns.forEach(function(b){b.onclick=function(){renderProfile(+b.dataset.t)}});
tilt.addEventListener('mousemove',function(e){var r=tilt.getBoundingClientRect();var x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;tilt.style.transform='rotateY('+(x*8)+'deg) rotateX('+(-y*8)+'deg)'});
tilt.addEventListener('mouseleave',function(){tilt.style.transform='none'});

/* hero: split "Direct" into letters, cursor spotlight */
(function(){
  var d=$('#direct');if(!d)return;var tn=null;
  for(var k=0;k<d.childNodes.length;k++){var n=d.childNodes[k];if(n.nodeType===3&&n.textContent.trim()){tn=n;break}}
  if(!tn)return;var f=document.createDocumentFragment();
  tn.textContent.trim().split('').forEach(function(ch,i){var s=document.createElement('span');s.className='ch';s.style.setProperty('--i',i);s.textContent=ch;f.appendChild(s)});
  tn.replaceWith(f);
})();
var hero=$('#hero'),spot=$('#spot');
hero.addEventListener('pointermove',function(e){var r=hero.getBoundingClientRect();spot.style.setProperty('--mx',(e.clientX-r.left)+'px');spot.style.setProperty('--my',(e.clientY-r.top)+'px')});

/* hero entrance plays when you reach it */
(function(){
  if(RM||!('IntersectionObserver' in window)){hero.classList.add('go');return}
  var o=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){hero.classList.add('go');o.disconnect()}})},{threshold:.25});
  o.observe(hero);setTimeout(function(){hero.classList.add('go')},15000);
})();
/* ---------- 2. MATERIALS ---------- */
var rate=395,unit='bag',mats=$$('.mat'),fbtn=$$('.f');
function est(){var q=Math.max(1,Number($('#e-qty').value)||1);$('#e-tot').textContent='₹'+(q*rate).toLocaleString('en-IN')}
$('#e-qty').addEventListener('input',est);
mats.forEach(function(c){c.onclick=null;return;c.onclick=function(){
  rate=+c.dataset.rate;unit=c.dataset.unit;
  mats.forEach(function(m){m.classList.toggle('sel',m===c)});
  $('#e-name').innerHTML=c.dataset.name+' (₹'+rate+'/'+unit+')';$('#e-unit').textContent=unit+'s';est();
}});
fbtn.forEach(function(b){b.onclick=function(){
  fbtn.forEach(function(x){x.classList.toggle('on',x===b)});
  var s=b.dataset.f;mats.forEach(function(m){m.style.display=(s==='All'||m.dataset.c===s)?'':'none'});
  measure();
}});


/* materials motion */
(function(){
  var grid=$('#mats');if(!grid)return;
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){grid.classList.add('is-in');countUp();io.disconnect()}})},{threshold:.25});io.observe(grid);
  function countUp(){if(RM)return;$$('.mat .price b').forEach(function(b){var m=b.textContent.match(/₹(\d+)/);if(!m)return;var n=+m[1],t0=performance.now(),pre=b.textContent.replace(/\d+/,'');
    (function f(t){var k=Math.min(1,(t-t0)/900),e=1-Math.pow(1-k,3);b.textContent=pre.replace('₹','₹')+'';b.textContent='From ₹'+Math.round(n*e);if(k<1)requestAnimationFrame(f)})(t0)})}
  grid.addEventListener('pointermove',function(e){var c=e.target.closest('.mat');$$('.mat').forEach(function(x){x.classList.toggle('spot',x===c)});if(!c)return;var r=c.getBoundingClientRect();c.style.setProperty('--mx',(e.clientX-r.left)+'px');c.style.setProperty('--my',(e.clientY-r.top)+'px')});
  grid.addEventListener('pointerleave',function(){$$('.mat').forEach(function(x){x.classList.remove('spot')})});
  var q=$('#e-qty'),tot=$('#e-tot');function pop(){tot.classList.remove('pop');void tot.offsetWidth;tot.classList.add('pop')}
  q.addEventListener('input',pop);
})();

/* ---------- 3. FAQ ---------- */
$$('.q button').forEach(function(btn){btn.onclick=function(){
  var q=btn.parentNode,open=q.getAttribute('data-open')==='true';
  $$('.q').forEach(function(x){x.setAttribute('data-open','false')});
  q.setAttribute('data-open',open?'false':'true');
}});

/* ---------- 4. MODAL ---------- */
var modal=$('#modal'),mbody=$('#mbody');
function openModal(html){mbody.innerHTML=html;modal.classList.add('open');document.body.style.overflow='hidden'}
function closeModal(){modal.classList.remove('open');document.body.style.overflow=''}
$('#mx').onclick=closeModal;
modal.addEventListener('click',function(e){if(e.target===modal)closeModal()});
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeModal()});
function dirModal(cat){
  openModal('<span class="eyebrow">Chennai directory · '+esc(cat)+'</span><h3>Verified '+esc(cat)+' pros</h3><p class="sub">Message any tradesperson directly to confirm availability and rates.</p>'+
   profiles.map(function(p,i){return '<div class="row-pro"><div><b>'+esc(p.n)+'<em>✓ ID verified</em></b><small>'+esc(p.r)+' · '+esc(p.a)+'</small></div><button class="btn btn-green" data-pick="'+i+'">Preview card</button></div>'}).join(''));
  $$('[data-pick]',mbody).forEach(function(b){b.onclick=function(){renderProfile(+b.dataset.pick);closeModal();window.scrollTo({top:0,behavior:RM?'auto':'smooth'})}});
}
function joinModal(){
  openModal('<span class="eyebrow">Tradespeople &amp; depots</span><h3>List your service for free</h3><p class="sub">Submit your details for quick ID &amp; phone verification.</p>'+
   '<form id="jf"><input class="fi" required placeholder="Full name or depot name"><input class="fi" required placeholder="Trade (e.g. Electrician, Cement depot)"><input class="fi" required type="tel" placeholder="WhatsApp number (+91)"><button class="btn btn-dark" type="submit" style="margin-top:6px">Submit verification request →</button></form>');
  $('#jf').onsubmit=function(e){e.preventDefault();mbody.innerHTML='<div class="center" style="padding:24px 0"><div style="font-size:40px;color:var(--emerald)">✓</div><h3>Request received</h3><p class="sub">Our Chennai verification team will message you on WhatsApp within 24 hours.</p></div>'};
}
function waModal(){
  var p=profiles[cur];
  openModal('<span class="eyebrow" style="background:#ECFDF5;color:var(--emerald)">Direct WhatsApp handoff</span><h3>Message '+esc(p.n)+'</h3><p class="sub">'+esc(p.r)+' · '+esc(p.a)+'</p><div class="msg">“Hi '+esc(p.n)+', I found your verified profile on Builderco and need help with '+esc(p.s[0].toLowerCase())+'. Are you available today?”</div><button class="btn btn-green" id="cp" style="width:100%;justify-content:center;padding:13px">Copy message &amp; continue</button>');
  $('#cp').onclick=function(){var t='Hi '+p.n+', I found your verified profile on Builderco and need help with '+p.s[0]+'.';try{navigator.clipboard.writeText(t)}catch(e){}this.textContent='Copied ✓'};
}
document.addEventListener('click',function(e){
  var t=e.target.closest&&e.target.closest('[data-modal],[data-cat],[data-wa]');if(!t)return;
  if(t.hasAttribute('data-wa'))return waModal();
  if(t.hasAttribute('data-cat'))return dirModal(t.dataset.cat);
  if(t.dataset.modal==='join')return joinModal();
  dirModal('All trades');
});
/* smooth anchors */
$$('a[href^="#"]').forEach(function(a){a.addEventListener('click',function(e){
  var el=$(a.getAttribute('href'));if(!el)return;e.preventDefault();
  var y=el.getBoundingClientRect().top+window.scrollY-60;window.scrollTo({top:y,behavior:RM?'auto':'smooth'});
})});

/* ---------- 5. REVEAL (IntersectionObserver; content is visible if anything fails) ---------- */
var reveals=$$('[data-r]');
function countUp(el){
  if(el.__c)return;el.__c=1;var t=+el.dataset.count,suf=el.dataset.suffix||'',s=performance.now(),dur=1100;
  (function step(n){var k=clamp((n-s)/dur),e=1-Math.pow(1-k,3);el.textContent=Math.round(t*e)+suf;if(k<1)requestAnimationFrame(step)})(s);
}
if('IntersectionObserver' in window&&!RM){
  var io=new IntersectionObserver(function(es){es.forEach(function(en){
    if(en.isIntersecting){en.target.classList.add('in');$$('[data-count]',en.target).forEach(countUp);io.unobserve(en.target)}
  })},{threshold:.12,rootMargin:'0px 0px -6% 0px'});
  reveals.forEach(function(el){io.observe(el)});
  setTimeout(function(){reveals.forEach(function(el){var r=el.getBoundingClientRect();if(r.top<vh()&&r.bottom>0)el.classList.add('in')})},60);
  setTimeout(function(){reveals.forEach(function(el){el.classList.add('in')})},6000); /* absolute fail-safe */
}else{reveals.forEach(function(el){el.classList.add('in')})}
$$('[data-count]').forEach(function(el){ if(!reveals.some(function(r){return r.contains(el)})){ setTimeout(function(){countUp(el)},900) } });

/* word-by-word heading fill (scrubbed) */
var headWords=[];
if(!RM)$$('main h2.h2').forEach(function(h){
  if(h.closest('#categories'))return;
  var words=[];
  (function walk(n){Array.prototype.slice.call(n.childNodes).forEach(function(c){
    if(c.nodeType===3){var f=document.createDocumentFragment();c.textContent.split(/(\s+)/).forEach(function(t){
      if(!t)return;if(/^\s+$/.test(t)){f.appendChild(document.createTextNode(' '));return}
      var w=document.createElement('span');w.className='wd';w.textContent=t;words.push(w);f.appendChild(w)});c.replaceWith(f)}
    else if(c.nodeType===1)walk(c)})})(h);
  headWords.push({el:h,words:words});
});

/* ---------- 6. FINALE SIGN BUILD ---------- */
var NS='http://www.w3.org/2000/svg';
var LET=[
 ['B',99.4,'M4 0Q8.1 0.1 14.8 0.3Q21.5 0.4 28.2 0.4Q35.3 0.4 41.8 0.3Q48.3 0.1 51 0.1Q70.3 0.1 79.8 6.4Q89.3 12.6 89.3 22.3Q89.3 27.3 85.7 32.6Q82.2 37.9 75 41.9Q67.8 45.9 56.6 47.3V47.6Q71.2 48.3 79.9 52.1Q88.7 55.9 92.7 61.4Q96.6 66.8 96.6 72.6Q96.6 82.1 91.5 88.1Q86.4 94.2 76.9 97.1Q67.4 100 54.2 100Q50.8 100 44.3 99.8Q37.8 99.6 28.5 99.6Q21.5 99.6 14.8 99.6Q8.1 99.7 4 100V97.2Q8.3 96.9 10.4 96Q12.5 95.2 13.3 92.7Q14 90.1 14 85V15Q14 9.7 13.2 7.3Q12.5 4.8 10.3 3.9Q8.2 3 4 2.8ZM50.3 2.8Q45.5 2.8 44.1 5.2Q42.7 7.6 42.7 15V85Q42.7 90 43.4 92.5Q44.1 95.1 46.1 95.9Q48 96.8 51.8 96.8Q59.8 96.8 63.4 90.3Q66.9 83.9 66.9 72Q66.9 61.2 61.8 55.2Q56.6 49.3 44.6 49.3H34.3Q34.3 49.3 34.3 48.1Q34.3 46.9 34.3 46.9H46.5Q52 46.9 55 43.7Q57.9 40.5 59.1 35.2Q60.2 29.9 60.2 23.9Q60.2 13.4 57.9 8.1Q55.6 2.8 50.3 2.8Z'],
 ['U',97.9,'M96.2 0V2.8Q91.9 3.7 89.8 5.8Q87.6 7.9 86.9 12.4Q86.2 16.8 86.2 24.9V58.9Q86.2 67.7 85 75.4Q83.8 83.2 80.4 88.8Q76.7 94.9 69.4 98.4Q62.1 102 50 102Q43.5 102 36.3 100.6Q29.1 99.2 23.4 95.2Q18.6 91.7 16.1 86.6Q13.6 81.5 12.7 74.7Q11.9 67.9 11.9 59.3V15Q11.9 9.7 11.2 7.3Q10.5 4.8 8.3 3.9Q6.2 3 1.8 2.8V0Q5.9 0.1 12.6 0.3Q19.4 0.4 26.7 0.4Q34 0.4 40.8 0.3Q47.6 0.1 52 0V2.8Q47.2 3 44.7 3.9Q42.2 4.8 41.4 7.3Q40.5 9.7 40.5 15V72.6Q40.5 79.5 41.7 84.3Q42.8 89 45 91.8Q47.2 94.6 50.5 95.8Q53.8 97 58.2 97Q67.7 97 73 92.4Q78.4 87.9 80.6 79.6Q82.9 71.3 82.9 60.5V27.7Q82.9 18.2 82.1 13.2Q81.4 8.2 78.4 5.9Q75.4 3.7 68.6 2.8V0Q71.5 0.1 76 0.3Q80.5 0.4 84.5 0.4Q87.7 0.4 90.9 0.3Q94.1 0.1 96.2 0Z'],
 ['I',56.6,'M52.7 0V2.8Q48.4 3 46.3 3.9Q44.1 4.8 43.4 7.3Q42.7 9.7 42.7 15V85Q42.7 90.1 43.4 92.7Q44.1 95.2 46.3 96Q48.5 96.9 52.7 97.2V100Q48.6 99.7 42.2 99.6Q35.7 99.6 29.1 99.6Q21.4 99.6 14.8 99.6Q8.1 99.7 4 100V97.2Q8.3 96.9 10.4 96Q12.5 95.2 13.3 92.7Q14 90.1 14 85V15Q14 9.7 13.2 7.3Q12.5 4.8 10.3 3.9Q8.2 3 4 2.8V0Q8.1 0.1 14.8 0.3Q21.4 0.4 29.1 0.4Q35.7 0.4 42.2 0.3Q48.6 0.1 52.7 0Z'],
 ['L',88.4,'M54.1 0V2.8Q49.3 3 46.8 3.9Q44.4 4.8 43.5 7.3Q42.7 9.7 42.7 15V87.9Q42.7 91.7 43.2 93.6Q43.8 95.5 45.3 96.1Q46.9 96.8 49.9 96.8H54.5Q58.2 96.8 62.4 93.9Q66.7 91.1 70.7 86.2Q74.7 81.2 77.7 74.9Q80.6 68.6 81.9 61.9H85.2Q84.7 66.9 84.7 74.9Q84.7 78.5 84.9 85.5Q85 92.5 85.7 100Q78.5 99.7 69.5 99.6Q60.5 99.6 53.4 99.6Q49.6 99.6 43.7 99.6Q37.9 99.6 31 99.6Q24.2 99.7 17.2 99.8Q10.2 99.9 4 100V97.2Q8.3 96.9 10.5 96Q12.6 95.2 13.3 92.7Q14 90.1 14 85V15Q14 9.7 13.3 7.3Q12.6 4.8 10.4 3.9Q8.2 3 4 2.8V0Q8.1 0.1 14.8 0.3Q21.5 0.4 29.1 0.4Q36.2 0.4 42.9 0.3Q49.7 0.1 54.1 0Z'],
 ['D',114.5,'M51 0Q80.6 0 95 12.6Q109.3 25.3 109.3 48.9Q109.3 64.3 102.3 75.8Q95.2 87.3 81.9 93.6Q68.5 100 49.7 100Q47.5 100 43.7 99.9Q40 99.7 35.9 99.6Q31.8 99.6 28.5 99.6Q21.5 99.6 14.8 99.6Q8.1 99.7 4 100V97.2Q8.3 96.9 10.5 96Q12.6 95.2 13.3 92.7Q14 90.1 14 85V15Q14 9.7 13.3 7.3Q12.6 4.8 10.4 3.9Q8.2 3 4 2.8V0Q8.1 0.1 14.8 0.4Q21.5 0.6 28.2 0.4Q33.5 0.3 40 0.1Q46.6 0 51 0ZM53.1 2.5Q46.6 2.5 44.6 4.9Q42.7 7.3 42.7 14.7V85.3Q42.7 92.7 44.7 95.1Q46.8 97.5 53.2 97.5Q62.9 97.5 68.6 91.9Q74.4 86.3 77 75.6Q79.7 64.8 79.7 49.4Q79.7 33.6 76.9 23.2Q74.2 12.9 68.3 7.7Q62.4 2.5 53.1 2.5Z'],
 ['E',91.8,'M82.9 0Q82.3 7.1 82.1 13.6Q81.9 20.2 81.9 23.7Q81.9 26.7 82.1 29.4Q82.2 32.1 82.3 33.9H79.1Q77.4 22.2 73.4 15.5Q69.5 8.8 64.2 6Q58.9 3.2 53.1 3.2H51.3Q47.7 3.2 45.8 3.9Q43.9 4.5 43.3 6.4Q42.7 8.2 42.7 12.1V87.9Q42.7 91.7 43.3 93.6Q43.9 95.5 45.8 96.1Q47.7 96.8 51.3 96.8H55.9Q60.6 96.8 65.7 93.7Q70.9 90.7 75.3 83.3Q79.7 76 81.9 63.3H85.2Q84.7 68.4 84.7 76.3Q84.7 79.8 84.9 86.4Q85 92.9 85.7 100Q78.5 99.7 69.5 99.6Q60.5 99.6 53.4 99.6Q49.6 99.6 43.7 99.6Q37.8 99.6 31 99.6Q24.2 99.7 17.2 99.8Q10.2 99.9 4 100V97.2Q8.3 96.9 10.4 96Q12.5 95.2 13.3 92.7Q14 90.1 14 85V15Q14 9.7 13.2 7.3Q12.5 4.8 10.3 3.9Q8.2 3 4 2.8V0Q10.2 0.1 17.2 0.2Q24.2 0.3 31 0.4Q37.8 0.4 43.7 0.4Q49.6 0.4 53.4 0.4Q59.9 0.4 68.1 0.4Q76.4 0.3 82.9 0ZM62.4 48.3Q62.4 48.3 62.4 49.7Q62.4 51.1 62.4 51.1H38.4Q38.4 51.1 38.4 49.7Q38.4 48.3 38.4 48.3ZM66.5 29.7Q66 37.7 66 41.9Q66.1 46.2 66.1 49.7Q66.1 53.2 66.2 57.5Q66.4 61.7 66.9 69.8H63.7Q62.9 64.5 60.2 60.3Q57.6 56.1 53.5 53.6Q49.4 51.1 44.1 51.1V48.3Q48 48.3 51.3 46.6Q54.5 44.9 57 42.1Q59.5 39.3 61.1 36Q62.7 32.8 63.3 29.7Z'],
 ['R',101.8,'M4 0Q8.1 0.1 14.8 0.3Q21.5 0.4 28.2 0.4Q35.3 0.4 41.8 0.3Q48.3 0.1 51 0.1Q65.4 0.1 74.8 2.8Q84.2 5.5 88.8 10.9Q93.5 16.4 93.5 24.7Q93.5 29.9 91.4 34.9Q89.3 39.8 84.2 43.9Q79.1 47.9 70.3 50.2Q61.4 52.5 47.9 52.5H34.3V49.7H46.5Q53.7 49.7 57.4 46.5Q61.2 43.4 62.5 38.1Q63.8 32.8 63.8 26.3Q63.8 15.1 60.8 9Q57.8 2.8 50.3 2.8Q45.5 2.8 44.1 5.2Q42.7 7.6 42.7 15V85Q42.7 90.1 43.4 92.7Q44.2 95.2 46.3 96Q48.4 96.9 52.7 97.2V100Q48.6 99.7 42.2 99.6Q35.7 99.6 29.1 99.6Q21.5 99.6 14.8 99.6Q8.1 99.7 4 100V97.2Q8.3 96.9 10.5 96Q12.6 95.2 13.3 92.7Q14 90.1 14 85V15Q14 9.7 13.3 7.3Q12.6 4.8 10.4 3.9Q8.2 3 4 2.8ZM33.5 50.1Q38.6 50.3 43.1 50.7Q47.6 51.1 51.4 51.5Q55.2 51.8 57.9 52Q73 52.7 80.6 57.2Q88.1 61.7 89.8 70.5L92.8 85.2Q93.9 90.4 95.3 92.4Q96.8 94.4 99.2 94.4Q100.6 94.4 101.6 93.9Q102.5 93.5 103.5 92.5L105.4 94.4Q101 98.7 95.8 100.4Q90.7 102 84.2 102Q75 102 69.4 98.7Q63.7 95.3 62.4 86.7L60.3 72.6Q59.5 66.8 58.2 62.3Q56.9 57.8 54.8 55.2Q52.7 52.5 49 52.5H33.8Z'],
 ['C',101.3,'M58.5 -2Q67.8 -2 73.8 0.8Q79.8 3.5 84.5 7.2Q87.3 9.3 88.8 7.7Q90.3 6.1 90.8 0H94.1Q93.8 5.6 93.6 13.8Q93.5 21.9 93.5 35.3H90.3Q89.7 28.5 88.4 23.2Q87.1 17.9 84.6 13.8Q82.1 9.7 77.3 6.6Q74.3 4.7 71 3.5Q67.7 2.4 64.1 2.4Q56.1 2.4 50.8 6.9Q45.6 11.3 42.7 18.4Q39.8 25.6 38.7 34Q37.6 42.4 37.6 50.3Q37.6 58.2 38.7 66.6Q39.8 75 42.7 82.1Q45.6 89.3 50.8 93.7Q56.1 98.2 64.1 98.2Q67.7 98.2 71 97Q74.3 95.8 77.3 93.9Q84.3 89.5 86.8 82.2Q89.3 74.9 90.3 63.3H93.5Q93.5 77.1 93.6 85.7Q93.8 94.2 94.1 100H90.8Q90.3 93.9 88.9 92.4Q87.6 90.8 84.5 92.8Q79.2 96.5 73.4 99.2Q67.5 102 58.3 102Q42.4 102 30.4 95.9Q18.4 89.8 11.7 78.4Q5.1 66.9 5.1 50.8Q5.1 35 11.9 23.2Q18.8 11.3 30.8 4.7Q42.8 -2 58.5 -2Z'],
 ['O',116.8,'M58.5 -2Q74.4 -2 86.4 4.1Q98.4 10.2 105.1 21.5Q111.7 32.9 111.7 49.2Q111.7 65 104.9 76.8Q98.1 88.7 86 95.3Q73.9 102 58.3 102Q42.4 102 30.4 95.9Q18.4 89.8 11.7 78.4Q5.1 66.9 5.1 50.8Q5.1 35 12 23.2Q18.9 11.3 30.9 4.7Q42.9 -2 58.5 -2ZM57.9 0.6Q50.8 0.6 45.6 6.9Q40.4 13.3 37.6 24.4Q34.7 35.6 34.7 50.3Q34.7 65.3 38 76.3Q41.2 87.4 46.7 93.4Q52.2 99.4 58.9 99.4Q65.9 99.4 71.2 93.1Q76.4 86.7 79.2 75.5Q82.1 64.3 82.1 49.7Q82.1 34.6 78.8 23.6Q75.6 12.6 70.1 6.6Q64.5 0.6 57.9 0.6Z']
];
var TRK=9;
var NL=18,DX=.85,DY=.85;
var fin=$('#finale'),fs=$('#fs'),fsvg=$('#fsvg'),LS=[],spark=null,dims=null,phase=$('#phase');
function el(tag,attrs,parent){var e=document.createElementNS(NS,tag);for(var k in attrs)e.setAttribute(k,attrs[k]);if(parent)parent.appendChild(e);return e}
function mix(a,b,t){return Math.round(a+(b-a)*t)}
function buildSign(){
  var defs=el('defs',{},fsvg);
  var sg=el('radialGradient',{id:'sg'},defs);
  el('stop',{offset:'0','stop-color':'#fff'},sg);el('stop',{offset:'.35','stop-color':'#ffd9a8'},sg);el('stop',{offset:'1','stop-color':'#DE542C','stop-opacity':'0'},sg);
  var f3=el('filter',{id:'bl3',x:'-20%',y:'-40%',width:'140%',height:'180%'},defs);el('feGaussianBlur',{stdDeviation:'2.6'},f3);
  var f8=el('filter',{id:'bl8',x:'-20%',y:'-400%',width:'140%',height:'900%'},defs);el('feGaussianBlur',{stdDeviation:'9'},f8);
  var shg=el('linearGradient',{id:'shg',x1:0,y1:0,x2:0,y2:1},defs);
  el('stop',{offset:'0','stop-color':'#000','stop-opacity':'0'},shg);el('stop',{offset:'1','stop-color':'#000','stop-opacity':'.62'},shg);
  var vg=el('linearGradient',{id:'vg',gradientUnits:'userSpaceOnUse',x1:0,y1:0,x2:0,y2:100},defs);
  [['0','#fff','.6'],['.3','#fff','.1'],['.62','#000','0'],['1','#000','.42']].forEach(function(a){el('stop',{offset:a[0],'stop-color':a[1],'stop-opacity':a[2]},vg)});
  var tw=0;LET.forEach(function(l,i){tw+=l[1]+(i<LET.length-1?TRK:0)});
  el('ellipse',{id:'gshadow',cx:tw/2,cy:103,rx:tw/2+10,ry:6,fill:'#000',filter:'url(#bl8)',opacity:0},fsvg);
  dims=el('g',{opacity:0,stroke:'#DE542C','stroke-width':'1',fill:'none'},fsvg);
  el('path',{d:'M0 -24H'+tw+'M0 -32V-16M'+tw+' -32V-16'},dims);
  var t1=el('text',{x:tw/2,y:-38,'text-anchor':'middle',fill:'#DE542C',stroke:'none','font-size':'11','letter-spacing':'3','font-family':'Space Grotesk,system-ui,sans-serif'},dims);t1.textContent='9.20 M';
  el('path',{d:'M-24 0V100M-32 0H-16M-32 100H-16'},dims);
  var t2=el('text',{x:-34,y:50,'text-anchor':'middle',fill:'#DE542C',stroke:'none','font-size':'10','letter-spacing':'2','font-family':'Space Grotesk,system-ui,sans-serif',transform:'rotate(-90 -34 50)'},dims);t2.textContent='1.00 M';
  var rf=el('g',{id:'rf',opacity:0,filter:'url(#bl3)',transform:'translate(0 100) skewX(-24) scale(1 -.42) translate(0 -100)'},fsvg);
  var rx=0;LET.forEach(function(l){var gg=el('g',{transform:'translate('+rx+' 0)'},rf);el('path',{d:l[2],fill:'url(#shg)'},gg);rx+=l[1]+TRK});
  var x=0;
  LET.forEach(function(l,i){
    var g=el('g',{transform:'translate('+x+' 0)'},fsvg);
    var d=l[2];
    var gr=el('linearGradient',{id:'fg'+i,gradientUnits:'userSpaceOnUse',x1:0,y1:0,x2:200,y2:0},defs);
    [['0','#cfc6ba'],['.38','#cfc6ba'],['.5','#ffffff'],['.62','#cfc6ba'],['1','#e9e1d6']].forEach(function(s){el('stop',{offset:s[0],'stop-color':s[1]},gr)});
    el('path',{d:d,fill:'rgba(255,255,255,.07)'},g);
    var layers=[];
    for(var j=NL;j>=1;j--){
      var t=j/NL,c='rgb('+mix(222,62,1-t)+','+mix(84,18,1-t)+','+mix(44,10,1-t)+')';
      var q=el('path',{d:d,fill:c,stroke:c,'stroke-width':1.4,'stroke-linejoin':'round',opacity:0},g);
      layers.push({p:q,j:j});
    }
    var fr=el('path',{d:d,fill:'url(#fg'+i+')',stroke:'url(#fg'+i+')','stroke-width':.8,'stroke-linejoin':'round',opacity:0},g);
    var ov=el('path',{d:d,fill:'url(#vg)',opacity:0},g);
    var hl=el('path',{d:d,fill:'none',stroke:'rgba(255,255,255,.7)','stroke-width':.9,'stroke-linejoin':'round',opacity:0},g);
    var bp=el('path',{d:d,fill:'none',stroke:'#DE542C','stroke-width':1.3,'stroke-linecap':'round','stroke-linejoin':'round'},g);
    var len=bp.getTotalLength();bp.style.strokeDasharray=len;bp.style.strokeDashoffset=len;
    LS.push({g:g,x:x,w:l[1],layers:layers,fr:fr,ov:ov,hl:hl,bp:bp,len:len,gr:gr});
    x+=l[1]+TRK;
  });
  spark=el('g',{opacity:0},fsvg);
  el('circle',{r:26,fill:'url(#sg)'},spark);el('circle',{r:4.2,fill:'#fff'},spark);
}
/* dust particles */
(function(){var d=$('#dust');for(var i=0;i<26;i++){var b=document.createElement('b');b.style.left=(Math.random()*100)+'%';b.style.top=(40+Math.random()*55)+'%';b.style.animationDelay=(-Math.random()*7)+'s';b.style.animationDuration=(5+Math.random()*5)+'s';d.appendChild(b)}})();
buildSign();

function scene(P){
  var N=LS.length,sparkOn=false,sx=0,sy=0;
  LS.forEach(function(L,i){
    var dd=clamp((P-.02-i*.032)/.2);         /* tracing  */
    var ee=ease(clamp((P-.36-i*.026)/.2));   /* extrusion */
    L.bp.style.strokeDashoffset=(L.len*(1-dd)).toFixed(1);
    L.bp.style.opacity=(1-clamp((ee-.05)/.5)*0.9).toFixed(2);
    if(dd>0&&dd<1&&!sparkOn){
      var pt=L.bp.getPointAtLength(L.len*dd);sx=L.x+pt.x;sy=pt.y;sparkOn=true;
    }
    L.layers.forEach(function(q){
      var o=ee>0.01?(ee):0;
      q.p.setAttribute('transform','translate('+(q.j*DX*ee).toFixed(2)+' '+(-q.j*DY*ee).toFixed(2)+')');
      q.p.setAttribute('opacity',o.toFixed(2));
    });
    var lift=(1-ee)*14;
    L.fr.setAttribute('transform','translate(0 '+lift.toFixed(2)+')');
    L.fr.setAttribute('opacity',clamp(ee*1.6).toFixed(2));
    L.hl.setAttribute('transform','translate(0 '+lift.toFixed(2)+')');
    L.hl.setAttribute('opacity',(clamp(ee*1.6)*.9).toFixed(2));
    L.ov.setAttribute('transform','translate(0 '+lift.toFixed(2)+')');L.ov.setAttribute('opacity',clamp(ee*1.6).toFixed(2));
  });
  /* steel light sweep after extrusion */
  var sw=clamp((P-.76)/.2);
  LS.forEach(function(L){L.gr.setAttribute('gradientTransform','translate('+(-260+sw*1500-L.x).toFixed(1)+' 0)')});
  if(sparkOn){spark.setAttribute('opacity',1);spark.setAttribute('transform','translate('+sx.toFixed(1)+' '+sy.toFixed(1)+')')}else spark.setAttribute('opacity',0);
  dims.setAttribute('opacity',0);
  $('#gshadow').setAttribute('opacity',(clamp((P-.35)/.4)*.7).toFixed(3));$('#rf').setAttribute('opacity',(clamp((P-.38)/.35)*.9).toFixed(3));
  $('#floor').style.opacity=clamp((P-.5)/.35).toFixed(2);
  var b=ease(clamp((P-.3)/.45));
  $('#beamL').style.opacity=b.toFixed(2);$('#beamR').style.opacity=b.toFixed(2);$('#fkey').style.opacity=(.2+.8*b).toFixed(2);
  fsvg.style.filter=P>.5?'drop-shadow(0 22px 26px rgba(0,0,0,.55))':'none';
  fs.classList.toggle('done',P>.93);
}


/* ---------- glass: aurora backgrounds, cursor spotlight, floating chips ---------- */
(function(){
  ['#categories .cat-stick','#materials','#how','#trust','#faq'].forEach(function(sel){
    var host=$(sel);if(!host)return;
    var a=document.createElement('div');a.className='aurora';a.innerHTML='<i></i><i></i><i></i>';host.insertBefore(a,host.firstChild);
  });
  var sc=$('.scene');
  if(sc){
    var c1=document.createElement('div');c1.className='chip c1';c1.innerHTML='<svg class="i"><use href="#i-shield"/></svg>ID verified';
    var c2=document.createElement('div');c2.className='chip c2';c2.innerHTML='<svg class="i"><use href="#i-pct"/></svg>Direct contact';
    sc.appendChild(c1);sc.appendChild(c2);
  }
  var cards=$$('.cat,.mat,.step,.tc,.q,.est,.panel,.front');
  cards.forEach(function(c){c.classList.add('glass')});
  document.addEventListener('pointermove',function(e){
    var t=e.target.closest&&e.target.closest('.glass');if(!t)return;
    var r=t.getBoundingClientRect();t.style.setProperty('--gx',(e.clientX-r.left)+'px');t.style.setProperty('--gy',(e.clientY-r.top)+'px');
  },{passive:true});
})();
/* ---------- 7. SCROLL ENGINE ---------- */

/* rail carousel engine */
var catCur=0,catTarget=0,catRAF=0,railNodes=[],railLabels=[],railLen=0;
(function buildRail(){
  var base=$('#railBase');if(!base)return;railLen=base.getTotalLength();
  var g=$('#railNodes');var cs=$$('.cat');
  cs.forEach(function(c,i){
    var t=cs.length>1?i/(cs.length-1):0,pt=base.getPointAtLength(railLen*t);
    var n=document.createElementNS(NS,'circle');n.setAttribute('cx',pt.x);n.setAttribute('cy',pt.y);n.setAttribute('r',5);n.setAttribute('class','nd');g.appendChild(n);
    var tx=document.createElementNS(NS,'text');tx.setAttribute('x',pt.x);tx.setAttribute('y',pt.y+26);tx.textContent=c.dataset.cat;g.appendChild(tx);
    var h=document.createElementNS(NS,'circle');h.setAttribute('cx',pt.x);h.setAttribute('cy',pt.y+10);h.setAttribute('r',22);h.setAttribute('class','hit');
    h.addEventListener('click',function(){goCat(i)});g.appendChild(h);
    railNodes.push(n);railLabels.push(tx);
  });
})();
var RISE0=112,RISE=112,oM={cw:340,gap:34,pl:0,shift:0,vw:1,k:1,off:0};
function measureCat(){
  var c=cats[0];if(!c)return;var cs=getComputedStyle(catTrack);
  oM={cw:c.offsetWidth,gap:parseFloat(cs.columnGap||cs.gap)||34,pl:parseFloat(cs.paddingLeft)||0,shift:Math.max(0,catTrack.scrollWidth-document.documentElement.clientWidth),vw:document.documentElement.clientWidth,k:1,off:0};
  /* fit cards between the heading block and the progress bar on any screen height */
  var st=$('#catStick');st.classList.toggle('short',vh()<780);
  var sr=st.getBoundingClientRect(),hd=$('#catStick>.wrap').getBoundingClientRect(),rl=$('.orail'),rr=rl.getBoundingClientRect(),vr=catView.getBoundingClientRect();
  var headBot=hd.bottom-sr.top,railTop=rr.top-sr.top,ch=c.offsetHeight,avail=railTop-headBot-18;
  var k=Math.max(.6,Math.min(1,avail/(ch*1.2+RISE0)));
  RISE=RISE0*k;oM.k=k;oM.rh=rr.height;
  var mk0=$('#oMark');if(mk0)mk0.style.top=(oM.rh*92/120-6)+'px';
  var center=headBot+22+RISE+ch*k*.6;
  oM.off=center-(vr.top-sr.top+vr.height/2);
}
function renderCat(pr){
  var p=clamp(pr),half=oM.vw/2;
  catTrack.style.transform='translate3d('+(-p*oM.shift).toFixed(1)+'px,0,0)';
  cats.forEach(function(c,i){
    var center=oM.pl+i*(oM.cw+oM.gap)+oM.cw/2-p*oM.shift,d=(center-half)/half,ad=Math.abs(d);
    if(ad>1.72){c.style.opacity='0';c.style.zIndex='0';return}
    var lift=RISE*Math.max(0,1-d*d),ang=Math.atan(2*RISE*d/half)*180/Math.PI,sc=(.84+.2*Math.max(0,1-ad))*oM.k,dep=(1-Math.min(1,ad))*130*oM.k;
    c.style.transform='translate3d(0,'+(oM.off-lift).toFixed(1)+'px,'+dep.toFixed(1)+'px) rotate('+ang.toFixed(2)+'deg) rotateY('+(-d*26).toFixed(2)+'deg) scale('+sc.toFixed(3)+')';
    c.style.opacity=(.24+.76*Math.max(0,1-Math.max(0,ad-.92)*1.6)).toFixed(2);
    c.style.zIndex=String(Math.round(100-ad*40));
  });
  var bar=$('#oBar');if(bar)bar.style.transform='scaleX('+(.04+.96*p).toFixed(3)+')';
  var mk=$('#oMark');if(mk){var mx=.08+p*.84,dx=mx*2-1;mk.style.left=(mx*100).toFixed(2)+'%';mk.style.transform='translateY('+(-(oM.rh||90)*.5167*Math.max(0,1-dx*dx)).toFixed(1)+'px)'}
}
var catSec=$('#categories'),catTrack=$('#catTrack'),catView=$('#catView'),catBar=$('#catBar');
var pinned=false,catShift=0,catH=0,stickH=800,cats=$$('.cat');
function setupCat(){
  /* below 560px of viewport height the pinned 3D stage has no room: the
     heading and the 361px cards collide. Fall back to the static scroller. */
  if(RM||innerWidth<2||innerHeight<560){
    catSec.classList.remove('pinned');catSec.style.height='';pinned=false;
    catTrack.style.transform='';
    cats.forEach(function(c){c.style.transform='';c.style.opacity='';c.style.zIndex=''});
    return
  }
  catSec.classList.add('pinned');pinned=true;
  stickH=vh();catH=stickH+vh()*1.7;catSec.style.height=catH+'px';
  measureCat();renderCat(0);
}
var elHow=$('#how'),pline=$('#pline'),porb=$('#porb'),steps=$$('.step');
var band=$('#band'),b1=$('#b1'),b2=$('#b2'),navMap=['categories','materials','how','trust','for'].map(function(id){return {id:id,el:$('#'+id),a:$('[data-nav="'+id+'"]')}});
var pill=$('#pill'),prog=$('#progress'),compass=$('#compass'),ring=$('#ring'),arc=$('#arc'),sp=$('#sp'),g1=$('#g1'),g2=$('#g2'),heroL=$('#heroL'),heroR=$('#heroR'),mat=$('#materials');

function frame(){
  var sy=window.pageYOffset||0,H=vh();
  var doc=document.documentElement.scrollHeight-H;
  prog.style.transform='scaleX('+(doc>0?clamp(sy/doc):0).toFixed(4)+')';
  pill.classList.toggle('scrolled',sy>24);
  var fr0=fin.getBoundingClientRect();pill.classList.toggle('dark',fr0.top<70&&fr0.bottom>60);
  if(RM){return}
  /* hero parallax */
  var hrect=hero.getBoundingClientRect(),hs=-hrect.top;
  var hp=clamp(hs/(H*.9));
  if(hs>-H*.2&&hs<H*1.2){
    heroL.style.transform='translate3d(0,'+(-hp*46).toFixed(1)+'px,0)';heroL.style.opacity=(1-hp*.6).toFixed(3);
    heroR.style.transform='translate3d(0,'+(hp*34).toFixed(1)+'px,0) scale('+(1-hp*.05).toFixed(4)+')';
    compass.style.transform='translate3d(0,'+(hs*.16).toFixed(1)+'px,0) rotate('+(hs*.04).toFixed(2)+'deg)';
    g1.style.transform='translate3d(0,'+(hs*.22).toFixed(1)+'px,0)';g2.style.transform='translate3d(0,'+(-hs*.14).toFixed(1)+'px,0)';
  }
  /* categories: cards ride a fixed circular rail, one card per stop */
  if(pinned){
    var r=catSec.getBoundingClientRect();
    var p=clamp((Math.min(0,H-stickH)-r.top)/Math.max(1,catH-stickH));
    renderCat(p);
    ring.style.transform='rotate('+(p*120).toFixed(1)+'deg)';
  }
  /* materials arc */
  var mr=mat.getBoundingClientRect();
  if(mr.top<H&&mr.bottom>0){var mp=clamp((H-mr.top)/(H+mr.height));arc.style.transform='rotate('+(-mp*80).toFixed(1)+'deg) scale('+(1+mp*.1).toFixed(3)+')'}
  /* pipeline scrub */
  var hr=elHow.getBoundingClientRect();
  if(hr.top<H&&hr.bottom>0){
    var pp=clamp((H*.78-hr.top)/(hr.height*.7));
    pline.style.strokeDashoffset=(820*(1-pp)).toFixed(1);porb.setAttribute('cx',(820*pp).toFixed(1));
    steps.forEach(function(s,i){s.classList.toggle('act',pp>=(i===0?.1:i===1?.45:.8))});
  }
  /* kinetic band */
  var br=band.getBoundingClientRect();
  if(br.top<H&&br.bottom>0){
    var bp=clamp((H-br.top)/(H+br.height)),W=innerWidth*.9;
    b1.style.transform='translate3d('+(-bp*W-innerWidth*.1).toFixed(1)+'px,0,0)';
    b2.style.transform='translate3d('+(-W+bp*W-innerWidth*.1).toFixed(1)+'px,0,0)';
  }
  /* CTA spotlight */
  var cr=$('#for').getBoundingClientRect();
  if(cr.top<H&&cr.bottom>0){var sw=clamp((cr.top-H*.5)/H,-1,1);sp.style.transform='translate3d('+(sw*-140).toFixed(1)+'px,'+(sw*30).toFixed(1)+'px,0)'}
  /* headings word fill */
  headWords.forEach(function(h){
    var r=h.el.getBoundingClientRect();if(r.bottom<-40||r.top>H+40)return;
    var p=clamp((H*.9-r.top)/(H*.42)),n=h.words.length;
    h.words.forEach(function(w,i){w.style.opacity=(.18+.82*clamp(p*(1+.25*n)-i*.25)).toFixed(2)});
  });
  /* nav highlight */
  var act='';navMap.forEach(function(m){if(!m.el)return;var r=m.el.getBoundingClientRect();if(r.top<=H*.42&&r.bottom>=H*.2)act=m.id});
  navMap.forEach(function(m){if(m.a)m.a.classList.toggle('on',m.id===act)});
  /* finale */
  var fr=fin.getBoundingClientRect();
  if(fr.top<H*1.2&&fr.bottom>-H*.2)scene(clamp(-fr.top/Math.max(1,fin.offsetHeight-H)));
}
function measure(){setupCat();frame()}
var tick=false;
window.addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(function(){tick=false;frame()})}},{passive:true});
var rz;window.addEventListener('resize',function(){clearTimeout(rz);rz=setTimeout(measure,120)});
window.addEventListener('load',measure);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(measure);
if(RM){fin.style.height='100vh';scene(1)}else scene(0);
measure();setTimeout(measure,700);
})();
