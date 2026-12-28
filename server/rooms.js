import {randomInt,createHash} from 'node:crypto'
import {initial,move,resign,expire} from '../public/game.js'

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code=()=>Array.from({length:7},()=>alphabet[randomInt(alphabet.length)]).join('')
const storage=new Map()
const ttl=86400
export class Issue extends Error {}
const requireThat=(ok,msg)=>{if(!ok)throw new Issue(msg)}
const url=process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL
const key=process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN
async function redis(...cmd){
  const res=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify(cmd),signal:AbortSignal.timeout(5500)})
  if(!res.ok)throw Error('Redis '+res.status)
  const data=await res.json()
  if(data.error)throw Error('Redis command failed')
  return data.result
}
function local(){
  if(url&&key)return false
  requireThat(!process.env.VERCEL&&!url&&!key,'Çevrim içi oyun için Vercel projesine Upstash Redis bağlayıp yeniden dağıt.')
  return true
}
async function read(id){
  if(!local())return redis('GET','dortsah:'+id)
  const entry=storage.get(id)
  return entry?.expires>Date.now()?entry.value:null
}
// Keep changes to all four seats, clocks and the board atomic across function instances.
async function save(id,old,r){
  const value=JSON.stringify(r)
  if(local()){
    if((storage.get(id)?.value??null)!==old)return false
    storage.set(id,{value,expires:Date.now()+ttl*1000})
    if(storage.size>500)for(const [k,v] of storage)if(v.expires<Date.now())storage.delete(k)
    return true
  }
  if(old===null)return redis('SET','dortsah:'+id,value,'EX',ttl,'NX')
  const cas="if redis.call('GET',KEYS[1])==ARGV[1] then redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3]) return 1 end return 0"
  return redis('EVAL',cas,1,'dortsah:'+id,old,value,ttl)
}
function nickname(input){
  const n=typeof input==='string'?input.trim().normalize('NFC'):''
  requireThat(/^[\p{L}\p{N}_ .-]{1,18}$/u.test(n)&&/[\p{L}\p{N}]/u.test(n),'Takma ad 1–18 karakter olmalı. Harf, rakam, boşluk, nokta, - ve _ kullanabilirsin.')
  return n
}
function view(r,user,now){
  return {id:r.id,rev:r.rev,mode:r.mode,minutes:r.minutes,round:r.round,
    seats:r.seats.map(a=>a?.name??null),me:r.seats.findIndex(a=>a?.user===user),
    host:r.seats.findIndex(a=>a?.user===r.host),votes:r.votes,g:r.g,now}
}
function act(r,user,d,now){
  const me=r.seats.findIndex(a=>a?.user===user)
  const g=r.g
  if(d.action==='join'){
    if(me>=0)return false
    const slot=r.seats.indexOf(null),name=nickname(d.name)
    requireThat(!g&&slot!==-1,'Bu oda dolu veya oyun başladı.')
    requireThat(!r.seats.some(a=>a?.name.toLocaleLowerCase('tr')===name.toLocaleLowerCase('tr')),'Bu ad kullanımda. Başka bir ad seç.')
    r.seats[slot]={user,name}
    if(!r.host)r.host=user
    return true
  }
  requireThat(me>=0,'Önce odaya katıl.')
  if(!g){
    if(d.action==='seat'){
      requireThat(r.seats[d.seat]===null&&Number.isInteger(d.seat),'Bu renk artık dolu.')
      r.seats[d.seat]=r.seats[me]
      r.seats[me]=null
    }else if(d.action==='leave'||d.action==='kick'){
      const s=d.action==='leave'?me:d.seat
      requireThat(s===me||r.host===user&&Number.isInteger(s)&&r.seats[s],'Bu işlem yapılamadı.')
      r.seats[s]=null
      if(s===me&&user===r.host)r.host=r.seats.find(Boolean)?.user??null
    }else if(d.action==='start'){
      requireThat(r.host===user&&r.seats.every(Boolean),'Odayı kuran kişi dört oyuncu hazır olunca başlatabilir.')
      r.g=initial(r.mode,r.minutes,now)
    }else throw new Issue('Oyun henüz başlamadı.')
  }else if(g.result){
    requireThat(d.action==='rematch'&&d.round===r.round,'Oyun sona erdi.')
    if(!r.votes.includes(me))r.votes.push(me)
    if(r.votes.length===4){
      r.g=initial(r.mode,r.minutes,now)
      r.votes=[]
      r.round++
    }
  }else{
    requireThat(d.round===r.round,'Yeni bir oyun başladı.')
    if(d.action==='resign'&&!g.out[me])resign(g,me,now)
    else if(d.action==='move'){
      requireThat(d.rev===r.rev,'Tahta değişti. Tekrar dene.')
      requireThat(Number.isInteger(d.from)&&Number.isInteger(d.to),'Geçersiz kare.')
      try{move(g,me,d.from,d.to,d.promo,now)}catch(e){throw new Issue(e.message)}
    }else throw new Issue('İşlem geçersiz.')
  }
  return true
}
export async function request(d){
  requireThat(typeof d?.token==='string'&&/^[a-f0-9]{48}$/.test(d.token),'Oturum geçersiz.')
  const user=createHash('sha256').update(d.token).digest('hex')
  if(d.action==='create'){
    const name=nickname(d.name)
    requireThat(['team','solo'].includes(d.mode)&&[0,2,5,10].includes(d.minutes),'Ayarlar geçersiz.')
    const r={id:code(),seats:[{user,name},null,null,null],host:user,mode:d.mode,
      minutes:d.minutes,rev:1,round:1,g:null,votes:[]}
    requireThat(await save(r.id,null,r),'Tekrar dene.')
    return view(r,user,Date.now())
  }
  requireThat(typeof d.id==='string'&&/^[A-Z2-9]{7}$/.test(d.id),'7 karakterli oda kodunu gir.')
  for(let attempt=0;attempt<6;attempt++){
    const old=await read(d.id)
    requireThat(old,'Oda bulunamadı veya süresi doldu.')
    const r=JSON.parse(old), now=Date.now()
    const timedOut=r.g&&expire(r.g,now)
    if(!timedOut&&(d.action==='poll'||!act(r,user,d,now)))
      return d.action==='poll'&&r.rev===d.rev?{now,rev:r.rev}:view(r,user,now)
    r.rev++
    if(await save(r.id,old,r))return view(r,user,now)
  }
  throw new Issue('Oda güncellendi. Yeniden dene.')
}
