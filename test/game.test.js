import test from 'node:test'
import assert from 'node:assert/strict'
import {cell,initial,check,legal,players,rotate,move,expire,resign,remaining} from '../public/game.js'
const empty=(mode='solo')=>{
  const g=initial(mode,5,0)
  g.b.fill(null)
  return g
}
const put=(g,p,t,x,y)=>{g.b[cell(x,y)]={p,t};return cell(x,y)}
const can=(g,i,j)=>legal(g,i).some(m=>m.to===j)

test('160 kare, 64 taş, dört yönde açılış',()=>{
  const g=initial('team',5,0)
  assert.equal(g.b.filter(Boolean).length,64)
  assert.equal(g.b.filter((_,i)=>cell(i%14,Math.floor(i/14))>=0).length,160)
  for(const p of players){
    const from=rotate(cell(7,12),p),to=rotate(cell(7,10),p)
    assert.equal(g.turn,p)
    assert.equal(check(g,p),-1)
    assert.ok(can(g,from,to))
    move(g,p,from,to,null,(p+1)*1000)
  }
  assert.deepEqual(g.clocks,[299000,299000,299000,299000])
  assert.equal(g.turn,0)
})
test('Şahı açıkta bırakan hamle engellenir, şah görünür',()=>{
  const g=empty(),k=put(g,0,'K',7,13),r=put(g,0,'R',7,12)
  put(g,3,'R',7,3)
  assert.equal(check(g,0),-1)
  assert.ok(!can(g,r,cell(6,12)))
  g.b[r]=null
  assert.equal(check(g,0),k)
  assert.ok(!can(g,k,cell(7,12)))
})
test('Takım taşı alınamaz, rakip taşı alınabilir',()=>{
  const g=empty('team'),a=put(g,0,'Q',7,8),b=put(g,2,'K',7,6)
  assert.equal(check(g,2),-1)
  g.b[b].t='N'
  assert.ok(!can(g,a,b))
  g.mode='solo'
  assert.ok(can(g,a,b))
})
test('Rok dört yönde yapılır, tehdit altındaki ara kareden yapılamaz',()=>{
  for(const p of players){
    const g=initial('team',5,0),i=x=>rotate(cell(x,13),p)
    g.turn=p
    g.b[i(8)]=g.b[i(9)]=null
    assert.ok(can(g,i(7),i(9)))
    const threat=rotate(cell(8,12),p)
    g.b[threat]={p:(p+1)%4,t:'R'}
    assert.ok(!can(g,i(7),i(9)))
    g.b[threat]=null
    move(g,p,i(7),i(9),null,40)
    assert.equal(g.b[i(8)].t,'R')
    assert.equal(g.b[i(9)].t,'K')
  }
})
test('Geçerken alma ile terfi aynı hamlede gerçekleşebilir',()=>{
  const g=initial('solo',5,0)
  const red=cell(7,12),blue=put(g,1,'P',6,10)
  move(g,0,red,cell(7,10),null,1000)
  move(g,1,blue,cell(7,11),'Q',2000)
  assert.equal(g.b[cell(7,10)],null)
  assert.deepEqual(g.b[cell(7,11)],{p:1,t:'Q',m:true})
})
test('Terfide at seçilebilir',()=>{
  const g=initial('solo',5,0)
  const p=put(g,0,'P',7,7)
  assert.throws(()=>move(g,0,p,cell(7,6),'K',1000))
  move(g,0,p,cell(7,6),'N',1000)
  assert.equal(g.b[cell(7,6)].t,'N')
})
test('Mat oyunu bitirir',()=>{
  const g=empty('team')
  put(g,1,'K',0,3)
  put(g,0,'K',2,5)
  const queen=put(g,0,'Q',4,4)
  move(g,0,queen,cell(1,4),null,100)
  assert.deepEqual(g.result,{reason:'Şah mat',winners:[0,2]})
})
test('Süre kaybı, birden fazla gecikmiş saat ve süresiz oyun',()=>{
  const g=initial('solo',2,0)
  expire(g,245000)
  assert.equal(g.turn,2)
  assert.equal(remaining(g,2,245000),115000)
  resign(g,3,245001)
  assert.deepEqual(g.result.winners,[2])
  const t=initial('team',2,0)
  expire(t,120000)
  assert.deepEqual(t.result.winners,[1,3])
  assert.equal(expire(initial('solo',0,0),1e12),false)
})

