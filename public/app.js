import {initial,check,legal,rotate,cell,players,names,colors,x,y,label,move,expire,remaining,resign} from './game.js'
import {icon,piece,modeArt} from './art.js'

const $=s=>document.querySelector(s)
const board=$('#board'),panel=$('#panel'),modal=$('#modal')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const token=localStorage.dsToken ||= Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('')
const invite=new URL(location.href).searchParams.get('oda')?.toUpperCase()||''
let room=null,local=false,angle=0,selected=-1,targets=[],drag=null,snapshot=null
let mode='team',minutes=5,tab=invite?'join':'create',nickname=localStorage.dsName||'',roomCode=invite
let busy=false,offset=0,pollTimer,noticeTimer,ctx,muted=localStorage.dsMute==='yes',offline=false
const now=()=>Date.now()+offset
const game=()=>room?.g
const myTurn=()=>game()&&!game().result&&(local||game().turn===room.me)
const dot=p=>`<i class="dot c${p}"></i>`
const who=p=>esc(room?.seats[p]||colors[p])
const title=()=>room.mode==='team'?'Takımlı · 2’ye 2':'Herkes tek'
const closeButton=`<button class="square" data-act="close" aria-label="Kapat">${icon('cross')}</button>`
function toast(s){
  clearTimeout(noticeTimer)
  $('#toast').textContent=s
  noticeTimer=setTimeout(()=>$('#toast').textContent='',3500)
}
function dialog(title,body){
  modal.innerHTML=`<div class="between"><h1>${title}</h1>${closeButton}</div>${body}`
  if(!modal.open)modal.showModal()
}
function soundButton(){
  $('#audio').innerHTML=icon(muted?'mute':'sound',21)
  $('#audio').title=$('#audio').ariaLabel=muted?'Sesi aç':'Sesi kapat'
}
function clickSound(hit=false,alert=false){
  if(muted||!ctx)return
  const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime
  osc.type='triangle'
  osc.frequency.setValueAtTime(alert?900:hit?310:520,t)
  osc.frequency.exponentialRampToValueAtTime(alert?650:95,t+.075)
  gain.gain.setValueAtTime(.18,t)
  gain.gain.exponentialRampToValueAtTime(.0001,t+(alert?.29:.11))
  osc.connect(gain).connect(ctx.destination)
  osc.start();osc.stop(t+.32)
}
document.addEventListener('pointerdown',()=>{
  if(!muted&&window.AudioContext){ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume()}
})
$('#audio').onclick=()=>{muted=!muted;localStorage.dsMute=muted?'yes':'no';soundButton();clickSound()}
$('#help').innerHTML=icon('book')+'Nasıl oynanır?'
$('#help').onclick=()=>dialog('Nasıl oynanır?',`
 <p><strong>Başlangıç</strong> · Takma adını yaz, oda oluştur ve bağlantıyı üç arkadaşına gönder. Boş bir renge geçebilirsin. Dört kişi olunca oda sahibi başlatır.</p>
 <p><strong>Hamle</strong> · Kırmızı başlar. Sıra mavi, sarı ve yeşile geçer. Taşını sürükle veya önce taşa, sonra işaretli kareye dokun. Halka, alabileceğin taşı gösterir. Sağ tıkla kare işaretleyebilir, sağ tuşla sürükleyerek ok çizebilirsin. Bu işaretleri yalnız sen görürsün.</p>
 <p><strong>Takımlı</strong> · Kırmızı ve sarı, mavi ve yeşile karşı oynar. Takım arkadaşının taşlarını alamazsın. Kendi şahını korumak zorundasın. Mat, süre kaybı veya terk tüm takıma kaybettirir. Pat beraberliktir.</p>
 <p><strong>Herkes tek</strong> · Sıran geldiğinde matsan veya pattaysan, süren biterse ya da terk edersen elenirsin. Gri taşlar hareket etmez, alınabilir. Son kalan kazanır.</p>
 <p><strong>Özel hamleler</strong> · Rok yapabilirsin. İki kare ilerleyen rakip piyonun geçtiği boş kareye piyonunla çapraz giderek onu alabilirsin. Bu hak rakibin sonraki sırasına kadar sürer. Piyon kendi tarafından sayınca tekli oyunda 8., takımlıda 11. sırada terfi eder. Şah tehlikedeyken karesi kırmızı yanar.</p>
 <p>Bu sürümde tekrar ve 50 hamle beraberliği yok. Süre her oyuncunun tüm maç için sahip olduğu zamandır.</p>`)
function timeLabel(m){return m?m+' dk':'Süresiz'}
function button(a,body,cls='',attr=''){return `<button type="button" data-act="${a}" class="${cls}" ${attr}>${body}</button>`}
function option(a,v,on,body,cls=''){return button(a,body,'option '+cls+(on?' chosen':''),`data-v="${v}" aria-pressed="${on}"`)}
function homeForm(){
  const create=tab==='create'
  document.body.classList.toggle('invite',!create)
  panel.innerHTML=`<div class="tabs">
    ${button('createTab',icon('plus',21)+'Oda kur',create?'chosen':'')}
    ${button('joinTab',icon('join',20)+'Odaya katıl',create?'':'chosen')}
  </div>
  <form id="setup">
    <label for="nick">Takma ad</label>
    <div class="field">${icon('person',20)}<input id="nick" value="${esc(nickname)}" placeholder="Takma adını gir" autocomplete="nickname" required maxlength="18"></div>
    ${create?`<div class="block"><div class="legend">Oyun modu</div>
    <div class="options">
      ${option('mode','team',mode==='team',modeArt(true)+'Takımlı (2v2)','mode')}
      ${option('mode','solo',mode==='solo',modeArt(false)+'Herkes tek','mode')}
    </div></div>
    <div class="block"><div class="legend">Oyuncu başına süre</div>
    <div class="options">${[2,5,10,0].map(m=>option('time',m,minutes===m,m?timeLabel(m):icon('infinity',24)+'<span hidden>Süresiz</span>')).join('')}</div></div>`:
    `<div class="block"><label for="code">Oda kodu veya bağlantı</label><div class="field">${icon('link')}<input id="code" placeholder="Oda kodunu gir" value="${esc(roomCode)}" required autocomplete="off"></div></div>`}
    <button class="primary" type="submit">${create?'Oda oluştur':'Odaya katıl'} ${icon('arrow',22)}</button>
    ${create?button('practice',icon('local')+'Aynı cihazda oyna','text'):''}
  </form>`
  $('#nick').oninput=e=>nickname=e.target.value
  if($('#code'))$('#code').oninput=e=>roomCode=e.target.value
  const unlimited=$('[data-act=time][data-v="0"]')
  if(unlimited)unlimited.ariaLabel=unlimited.title='Süresiz'
  $('#setup').onsubmit=e=>{
    e.preventDefault()
    let id=roomCode.trim()
    try{id=new URL(id).searchParams.get('oda')||''}catch{}
    send(create?'create':'join',{name:nickname.trim(),mode,minutes,id:id.toUpperCase()})
  }
}
function lobby(){
  const count=room.seats.filter(Boolean).length,host=room.host===room.me
  panel.innerHTML=`<div class="between"><h1>Oyun odası</h1><h2>${count} / 4</h2></div>
    <p>${title()} · ${timeLabel(room.minutes)}</p>
    <div class="share between"><b class="code">${room.id}</b>${button('share',icon('copy',16)+'Linki kopyala')}</div>
    <h2>Oyuncular</h2>
    ${players.map(p=>`<div class="slot">${dot(p)}<span>${who(p)}</span>
      ${room.seats[p]?`<small class="muted">${room.me===p?'Sen ':''}${room.host===p?'♛ Kurucu':''}</small>${host&&room.me!==p?button('kick',icon('cross',16),'',`aria-label="Oyuncuyu çıkar" data-v="${p}"`):''}`:button('seat','Bu renge geç','open',`data-v="${p}"`)}</div>`).join('')}
    <p>${room.mode==='team'?'Kırmızı ve sarı, mavi ve yeşile karşı.':'Son kalan oyuncu kazanır.'}</p>
    ${button('start',count<4?'Oyuncu bekleniyor…':host?'Oyunu başlat '+icon('arrow'):'Kurucu bekleniyor…','primary',count<4||!host?'disabled':'')}
    ${button('leave','Odadan ayrıl','text')}`
}
function gamePanel(){
  const g=game(),p=g.turn,r=g.result
  const checks=players.filter(s=>check(g,s)>=0)
  const winner=r?.winners.map(who).join(' & ')
  panel.innerHTML=`<div class="between"><h1>${r?'Oyun bitti':local?'Yerel oyun':title()}</h1>
    ${button('flip',icon('rotate'),'square','aria-label="Tahtayı döndür" title="Tahtayı döndür"')}</div>
    <p>${local?title():dot(room.me)+' '+who(room.me)+' (sen)'} · ${timeLabel(room.minutes)}</p>
    <div class="status">${r?(winner?winner+' kazandı':'Berabere')+' · '+r.reason:
      dot(p)+(myTurn()&&!local?'Sıra sende':'Hamle sırası · '+who(p))}${!r&&checks.length?'<strong class="danger">Şah! '+checks.map(who).join(', ')+'</strong>':''}</div>
    <div class="between"><h2>Hamleler</h2><span class="muted">${g.ply}</span></div>
    <div class="history">${g.log.map(l=>`<div class="slot">${dot(l.p)}<span>${who(l.p)}</span><b>${l.text}</b></div>`).join('')||'<p>İlk hamle bekleniyor.</p>'}</div>
    ${r?button('rematch',local?'Tekrar oyna':`Rövanş (${room.votes.length}/4)`,'primary',!local&&room.votes.includes(room.me)?'disabled':''):
      `<div class="options">${local?button('undo',icon('undo',17)+'Geri al','secondary',snapshot?'':'disabled'):button('share',icon('copy',17)+'Oda linki','secondary')}
      ${button('resign',icon('flag',17)+'Terk et','secondary danger',!local&&g.out[room.me]?'disabled':'')}</div>`}
    ${r||local||g.out[room.me]?button('home','Ana sayfa','text'):''}`
  $('.history').scrollTop=$('.history').scrollHeight
}
function corners(){
  const g=game()
  $('#corners').innerHTML=players.map(p=>`<div class="corner c${g?.out[p]?4:p} pos${(p+4-angle)%4} ${g?.turn===p&&!g.result?'turn':''} ${g?.out[p]?'out':''}">
    <div class="who">${icon('person')}<span>${who(p)}</span></div>
    <div class="timer" id="t${p}"></div></div>`).join('')
  clocks()
}
function clocks(){
  const g=game(),m=room?.minutes??minutes,t=now()
  for(const p of players){
    const ms=g?remaining(g,p,t):m*60000
    const sec=Math.ceil(ms/1000),s=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')
    const el=$('#t'+p),value=g?.out[p]||(!m?'∞':s)
    if(el&&el.dataset.time!==value){
      el.dataset.time=value
      el.innerHTML=g?.out[p]||(!m?icon('infinity'):icon('clock')+s)
    }
  }
}
const preview=initial()
function draw(){
  clearMarks()
  const g=game()||preview,checks=players.map(p=>check(g,p))
  board.classList.toggle('active',!!myTurn())
  let html=''
  for(let j=0;j<196;j++){
    if(cell(x(j),y(j))<0){html+='<div></div>';continue}
    const i=rotate(j,angle),a=g.b[i],dead=a&&g.out[a.p]
    const cls=['sq',(x(j)+y(j))%2===0?'d':'',a?.p===g.turn?'mine':'',
      g.last&&[g.last.from,g.last.to].includes(i)?'last':'',checks.includes(i)?'checked':''].join(' ')
    html+=`<div data-i="${i}" class="${cls}" aria-label="${label(i)}${a?' '+colors[a.p]+' '+names[a.t]:''}">${a?piece(a.t,dead?4:a.p):''}</div>`
  }
  board.innerHTML=html
  corners()
}
function animateMove(){
  const last=game()?.last
  if(!last||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const start=square(last.from),end=square(last.to)
  const dx=start.offsetLeft-end.offsetLeft,dy=start.offsetTop-end.offsetTop
  end.firstElementChild?.animate([
    {transform:'translate('+dx+'px,'+dy+'px)',zIndex:4},
    {transform:'translate(0,0)',zIndex:4}
  ],{duration:160,easing:'ease-out'})
}
function resetPick(){
  $('#ghost')?.remove()
  drag=null;selected=-1;targets=[]
  board.querySelectorAll('.selected,.target,.over,.drag').forEach(e=>e.classList.remove('selected','target','capture','over','drag'))
}
function render(){
  resetPick()
  document.body.classList.remove('invite')
  if(!room)homeForm()
  else if(!game())lobby()
  else gamePanel()
  draw()
}
function localStart(){
  local=true;angle=0;offset=0;snapshot=null
  const seats=[...colors]
  if(nickname.trim())seats[0]=nickname.trim()
  room={me:0,seats,minutes,mode,g:initial(mode,minutes),votes:[]}
  render()
  $('#arena').scrollIntoView({block:'nearest'})
}
function home(){
  clearTimeout(pollTimer);room=null;local=false;offset=0;angle=0;tab='create';roomCode=''
  history.replaceState(null,'','/')
  render()
}
function refresh(next,delta){
  const prev=game(),oldMe=room?.me
  if(next.me===-1){
    if(room){home();toast('Odadan ayrıldın.')}
    return
  }
  if(room&&room.id===next.id&&room.rev>=next.rev)return
  offset=delta
  room=next
  if(oldMe!==room.me||!prev)angle=room.me
  history.replaceState(null,'','/?oda='+room.id)
  localStorage.dsName=room.seats[room.me]
  const g=game()
  if(g&&(!prev||prev.turn!==g.turn||g.result)){
    modal.close()
    if(!prev)$('#arena').scrollIntoView({block:'nearest'})
    if(prev)clickSound(g.last?.hit,!!g.result||check(g,g.turn)>=0)
  }
  render()
  if(g&&prev&&g.ply>prev.ply)animateMove()
}
function schedule(){
  clearTimeout(pollTimer)
  if(room&&!local)pollTimer=setTimeout(()=>send('poll'),document.hidden?4500:game()?.result?2700:myTurn()?1700:950)
}
let pending=Promise.resolve()
function send(action,data={}){
  const current=room
  if(action==='poll'&&busy)return
  pending=pending.then(()=>{if(!local&&(current===room||current?.id&&room?.id===current.id&&current.rev===room.rev))return submit(action,data)})
  return pending
}
async function submit(action,data){
  busy=true
  clearTimeout(pollTimer)
  const before=Date.now()
  try{
    const res=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,token,id:room?.id,rev:room?.rev,round:room?.round,...data}),
      signal:AbortSignal.timeout(9000)})
    const next=await res.json()
    if(!res.ok){
      if(action==='poll'&&room&&res.status===400)home()
      throw Error(next.error)
    }
    offline=false
    const delta=next.now-(before+Date.now())/2
    if(action==='leave')home()
    else if(next.seats)refresh(next,delta)
    else offset=delta
  }catch(e){
    if(!offline||action!=='poll')toast(e.constructor===Error?e.message:'Sunucuya bağlanılamadı.'+(room?' Yeniden deneniyor…':''))
    offline=action==='poll'
  }finally{busy=false;schedule()}
}

document.addEventListener('visibilitychange',()=>{if(!document.hidden&&room&&!local)send('poll')})
function play(m,promo){
  if(!myTurn())return
  if(local){
    const g=game()
    if(!expire(g,now())){
      snapshot=structuredClone(g)
      move(g,g.turn,m.from,m.to,promo,now())
      clickSound(g.last.hit,!!g.result||players.some(p=>check(g,p)>=0))
      render()
      animateMove()
      return
    }
    render()
  }else send('move',{from:m.from,to:m.to,promo})
}
let promotion
function attempt(m){
  resetPick()
  if(m.promo){
    promotion=m
    dialog('Terfi taşı seç','<div class="options">'+['Q','R','B','N'].map(t=>button('promote',piece(t,game().turn),'option',`data-v="${t}" aria-label="${names[t]}"`)).join('')+'</div>')
  }else play(m)
}
function ask(question,a,value=''){
  dialog(question,`<div class="options">${button('close','Vazgeç','secondary')}${button(a,'Onayla','secondary danger',`data-v="${value}"`)}</div>`)
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]')
  if(!b||b.disabled)return
  const a=b.dataset.act,v=b.dataset.v
  if(modal.contains(b))modal.close()
  switch(a){
    case 'createTab':case 'joinTab':tab=a==='joinTab'?'join':'create';homeForm();break
    case 'mode':mode=v;homeForm();break
    case 'time':minutes=Number(v);homeForm();corners();break
    case 'practice':localStart();break
    case 'home':if(local&&!game().result)ask('Oyunu kapatmak istiyor musun?','exit');else home();break
    case 'exit':home();break
    case 'share':
      try{await navigator.clipboard.writeText(location.href);toast('Davet bağlantısı kopyalandı.')}
      catch{dialog('Davet bağlantısı',`<p>Bu bağlantıyı arkadaşlarına gönder.</p><input id="manual" readonly value="${esc(location.href)}">`);$('#manual').select()}
      break
    case 'seat':send('seat',{seat:Number(v)});break
    case 'kick':ask('Oyuncu çıkarılsın mı?','remove',v);break
    case 'remove':send('kick',{seat:Number(v)});break
    case 'start':case 'leave':send(a);break
    case 'resign':ask('Oyunu terk etmek istiyor musun?','confirmResign');break
    case 'confirmResign':
      if(local){snapshot=null;resign(game(),game().turn,now());render()}
      else send('resign')
      break
    case 'rematch':if(local)localStart();else send(a);break
    case 'flip':angle=(angle+1)%4;resetPick();draw();break
    case 'undo':if(local&&snapshot){room.g=snapshot;snapshot=null;game().at=now();render()}break
    case 'promote':play(promotion,v);break
  }
})
$('#brand').onclick=e=>{
  if(local&&game()&&!game().result){e.preventDefault();ask('Oyunu kapatmak istiyor musun?','exit')}
  else if(room&&!game()){e.preventDefault();send('leave')}
}
function square(i){return board.querySelector('[data-i="'+i+'"]')}
function at(e){return document.elementFromPoint(e.clientX,e.clientY)?.closest('.sq')}
let arrowStart=null
const marks=new Map()
function clearMarks(){
  arrowStart=null
  marks.clear()
  $('#marks')?.remove()
}
board.addEventListener('contextmenu',e=>e.preventDefault())
board.addEventListener('pointerdown',e=>{
  if(e.button===0)clearMarks()
  if(e.button!==2||!game())return
  arrowStart=e.target.closest('.sq')
  if(arrowStart)board.setPointerCapture(e.pointerId)
})
board.addEventListener('pointerup',e=>{
  if(e.button!==2||!arrowStart)return
  const end=at(e),start=arrowStart
  arrowStart=null
  if(!end)return
  const key=start.dataset.i+'-'+end.dataset.i
  const center=s=>[s.offsetLeft+s.offsetWidth/2,s.offsetTop+s.offsetHeight/2]
  const [a,b]=center(start),[u,v]=center(end),w=board.clientWidth/14
  const length=Math.hypot(u-a,v-b),angle=Math.atan2(v-b,u-a)*180/Math.PI
  if(marks.has(key))marks.delete(key)
  else marks.set(key,start===end?
    `<circle cx="${a}" cy="${b}" r="${.42*w}" stroke="#ee5833" stroke-width="${w*.12}" fill="none"/>`:
    `<path transform="translate(${a} ${b}) rotate(${angle}) scale(${w})" fill="#ff9324" d="M0 -.09H${length/w-.36}v-.17L${length/w} 0l-.36 .26V.09H0Z"/>`)
  $('#marks')?.remove()
  $('#arena').insertAdjacentHTML('beforeend',`<svg id="marks" viewBox="0 0 ${board.clientWidth} ${board.clientHeight}" style="position:absolute;inset:0;pointer-events:none;opacity:.83">${[...marks.values()].join('')}</svg>`)
})
board.addEventListener('pointerdown',e=>{
  const el=e.target.closest('.sq')
  if(!el||!myTurn()||e.button!==0||!e.isPrimary)return
  e.preventDefault()
  const i=Number(el.dataset.i),g=game(),target=targets.find(m=>m.to===i)
  if(target){attempt(target);return}
  const same=i===selected
  resetPick()
  if(g.b[i]?.p!==g.turn)return
  selected=i
  targets=legal(g,i)
  el.classList.add('selected')
  for(const m of targets){
    const s=square(m.to)
    s.classList.add('target')
    if(g.b[m.to]||m.ep!=null)s.classList.add('capture')
  }
  drag={el,id:e.pointerId,x:e.clientX,y:e.clientY,same,ghost:null}
  board.setPointerCapture(e.pointerId)
})
board.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(!drag.ghost){
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return
    const ghost=drag.el.firstElementChild.cloneNode(true)
    ghost.id='ghost'
    ghost.style.width=ghost.style.height=drag.el.offsetWidth*(e.pointerType==='touch'?1.6:1.08)+'px'
    document.body.append(ghost)
    drag.ghost=ghost
    drag.el.classList.add('drag')
  }
  drag.ghost.style.left=e.clientX+'px'
  drag.ghost.style.top=e.clientY+'px'
  board.querySelector('.over')?.classList.remove('over')
  at(e)?.classList.add('over')
})
board.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return
  const el=at(e)
  const m=el&&targets.find(m=>m.to===Number(el.dataset.i))
  if(m)attempt(m)
  else if(drag.ghost||drag.same)resetPick()
  else drag=null
})
board.addEventListener('pointercancel',resetPick)
document.addEventListener('keydown',e=>{if(e.key==='Escape')resetPick()})
setInterval(()=>{
  if(!game()||game().result)return
  if(local&&expire(game(),now())){modal.close();snapshot=null;render()}
  clocks()
},150)
soundButton()
render()
if(invite)send('poll',{id:invite})

