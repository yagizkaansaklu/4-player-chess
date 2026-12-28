export const colors = ['Kırmızı','Mavi','Sarı','Yeşil']
export const names = {K:'Şah',Q:'Vezir',R:'Kale',B:'Fil',N:'At',P:'Piyon'}
export const players = [0,1,2,3]
export const x = i => i%14, y = i => Math.floor(i/14)
export const label = i => 'abcdefghijklmn'[x(i)] + (14-y(i))
export const cell = (a,b) => a>=0 && a<14 && b>=0 && b<14 &&
  ((a>=3 && a<11) || (b>=3 && b<11)) ? b*14+a : -1
export function rotate(i,p){
  for(let t=(p+4)%4;t>0;t--) i=(13-y(i))+x(i)*14
  return i
}
export function initial(mode='team',minutes=5,now=Date.now()){
  const b=Array(196).fill(null)
  for(const p of players) for(let j=0;j<8;j++){
    b[rotate(cell(j+3,13),p)]={p,t:'RNBQKBNR'[j]}
    b[rotate(cell(j+3,12),p)]={p,t:'P'}
  }
  return {mode,b,turn:0,at:now,clocks:players.map(()=>minutes*60000),minutes,
    out:[null,null,null,null],ep:[],last:null,log:[],ply:0,result:null}
}
export const allied=(g,a,b)=>a===b || (g.mode==='team' && a%2===b%2)
const lines=[[0,1],[1,0],[0,-1],[-1,0]], diag=[[1,1],[1,-1],[-1,1],[-1,-1]]
const knight=[[1,2],[1,-2],[-1,2],[-1,-2],[2,1],[2,-1],[-2,1],[-2,-1]]
const around=[...lines,...diag]
const dirs={R:lines,B:diag,Q:around,K:around,N:knight}
const forward=[[0,-1],[1,0],[0,1],[-1,0]]
export function attacked(g,i,p){
  for(const [dx,dy] of knight){
    const a=g.b[cell(x(i)+dx,y(i)+dy)]
    if(a?.t==='N' && !g.out[a.p] && !allied(g,a.p,p))return true
  }
  for(const [dx,dy] of around){
    for(let n=1;n<14;n++){
      const j=cell(x(i)+n*dx,y(i)+n*dy)
      if(j<0)break
      const a=g.b[j]
      if(!a)continue
      if(!g.out[a.p]&&!allied(g,a.p,p)){
        if(a.t==='Q' || a.t===(dx*dy?'B':'R') || n===1&&a.t==='K')return true
        if(a.t==='P'&&n===1&&dx*dy){
          const [u,v]=forward[a.p]
          if(u*dx+v*dy===-1)return true
        }
      }
      break
    }
  }
  return false
}
export function check(g,p){
  if(g.out[p])return -1
  const i=g.b.findIndex(a=>a?.p===p&&a.t==='K')
  return i>=0&&attacked(g,i,p)?i:-1
}
function apply(b,m,promo='Q'){
  const r=b.slice(), a=r[m.from]
  r[m.from]=null
  if(m.ep!=null)r[m.ep]=null
  if(m.rook!=null){
    r[(m.from+m.to)/2]={...r[m.rook],m:true}
    r[m.rook]=null
  }
  r[m.to]={p:a.p,t:m.promo?promo:a.t,m:true}
  return r
}
export function legal(g,from){
  const a=g.b[from], moves=[]
  if(!a||g.out[a.p]||g.result)return moves
  const {p,t}=a
  function add(to,attrs={}){
    if(to<0)return
    const v=g.b[to]
    if(v&&(allied(g,p,v.p)||v.t==='K'&&!g.out[v.p]))return
    const move={from,to,...attrs}
    if(t==='P'&&y(rotate(to,-p))<=(g.mode==='team'?3:6))move.promo=true
    if(check({...g,b:apply(g.b,move)},p)===-1)moves.push(move)
  }
  if(t==='P'){
    const [u,v]=forward[p], one=cell(x(from)+u,y(from)+v)
    if(one>=0&&!g.b[one]){
      add(one)
      const two=cell(x(from)+2*u,y(from)+2*v)
      if(!a.m&&two>=0&&!g.b[two]&&y(rotate(from,-p))===12)add(two,{pass:one})
    }
    for(const s of [-1,1]){
      const to=cell(x(from)+u+s*v,y(from)+v+s*u)
      if(to<0)continue
      if(g.b[to])add(to)
      else for(const e of g.ep)if(e.i===to&&!allied(g,p,e.p)&&!g.out[e.p]&&
        g.b[e.at]?.t==='P' && g.b[e.at].p===e.p)add(to,{ep:e.at})
    }
  }else{
    for(const [dx,dy] of dirs[t]){
      for(let n=1;n<=('KN'.includes(t)?1:13);n++){
        const to=cell(x(from)+dx*n,y(from)+dy*n)
        if(to<0)break
        add(to)
        if(g.b[to])break
      }
    }
    if(t==='K'&&!a.m&&from===rotate(cell(7,13),p)&&check(g,p)<0){
      for(const side of [-1,1]){
        const rook=rotate(cell(side<0?3:10,13),p),r=g.b[rook]
        if(r?.t!=='R'||r.m||r.p!==p)continue
        const step=rotate(cell(7+side,13),p)-from
        let clear=true
        for(let j=from+step;j!==rook;j+=step)if(g.b[j])clear=false
        if(clear&&moves.some(m=>m.to===from+step))add(from+2*step,{rook})
      }
    }
  }
  return moves
}
export function remaining(g,p,now){
  return Math.max(0,g.clocks[p]-(g.turn===p&&!g.result?Math.max(0,now-g.at):0))
}
function record(g,p,text){
  g.log.push({p,text})
  if(g.log.length>160)g.log.shift()
}
function eliminate(g,p,reason){
  g.out[p]=reason
  record(g,p,reason)
  const live=players.filter(s=>!g.out[s])
  if(g.mode==='team'||live.length===1)
    g.result={winners:live.filter(s=>!allied(g,p,s)),reason}
}
function advance(g,now){
  while(!g.result){
    g.turn=(g.turn+1)%4
    if(g.out[g.turn])continue
    const p=g.turn
    g.at=now
    g.ep=g.ep.filter(e=>e.p!==p&&!g.out[e.p])
    if(g.b.some((a,i)=>a?.p===p&&legal(g,i).length))break
    if(check(g,p)<0 && g.mode==='team'){
      g.result={winners:[],reason:'Pat'}
      break
    }
    eliminate(g,p,check(g,p)>=0?'Şah mat':'Pat')
  }
}
export function expire(g,now){
  if(!g.minutes||g.result)return false
  const start=g.turn
  while(!g.result&&remaining(g,g.turn,now)<=0){
    const end=g.at+g.clocks[g.turn]
    g.clocks[g.turn]=0
    eliminate(g,g.turn,'Süre doldu')
    if(!g.result)advance(g,end)
  }
  return !!g.out[start]
}
export function resign(g,p,now){
  if(g.result||g.out[p])throw Error('Bu oyuncu oyunda değil.')
  if(g.turn===p||g.mode==='team')g.clocks[g.turn]=remaining(g,g.turn,now)
  eliminate(g,p,'Terk etti')
  if(g.turn===p&&!g.result)advance(g,now)
}
export function move(g,p,from,to,promo,now){
  if(g.result||p!==g.turn||g.b[from]?.p!==p)throw Error('Hamle sırası sende değil.')
  const m=legal(g,from).find(m=>m.to===to)
  if(!m||m.promo&&!['Q','R','B','N'].includes(promo))throw Error('Geçersiz hamle.')
  const hit=!!g.b[to]||m.ep!=null
  g.clocks[p]=remaining(g,p,now)
  g.b=apply(g.b,m,promo)
  g.last={from,to,hit,p}
  g.ply++
  g.ep=g.ep.filter(e=>e.at!==to&&e.at!==m.ep&&e.i!==to)
  if(m.pass!=null)g.ep.push({p,i:m.pass,at:to})
  const plus=players.some(s=>!allied(g,p,s)&&check(g,s)>=0)
  const notation=m.rook!=null?(x(rotate(m.rook,-p))===3?'O-O-O':'O-O'):
    label(from)+(hit?' × ':' → ')+label(to)+(m.promo?' = '+names[promo]:'')
  record(g,p,notation+(plus?' +':''))
  advance(g,now)
}
