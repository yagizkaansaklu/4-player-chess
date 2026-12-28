import test from 'node:test'
import assert from 'node:assert/strict'
// Never use deployment credentials for tests.
for(const k of ['KV_REST_API_URL','KV_REST_API_TOKEN','UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN','VERCEL'])delete process.env[k]
const {request}=await import('../server/rooms.js')
test('Oda yetkileri, eşzamanlı katılım, sıra, tekrar bağlantı ve kopya istek',async()=>{
  let id
  const call=(i,action,data={})=>request({token:String(i).repeat(48),name:'Oyuncu '+i,id,action,round:1,...data})
  const r=await call(1,'create',{mode:'solo',minutes:5})
  id=r.id
  assert.ok(!JSON.stringify(r).includes('user'))
  await Promise.all([2,3,4].map(i=>call(i,'join')))
  await assert.rejects(call(5,'join'))
  await assert.rejects(call(2,'start'))
  const g=await call(1,'start')
  const m={from:175,to:147,rev:g.rev}
  await assert.rejects(call(2,'move',m))
  const results=await Promise.allSettled([call(1,'move',m),call(1,'move',m)])
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
  const reload=await call(1,'poll')
  assert.equal(reload.me,0)
  assert.equal(reload.g.ply,1)
  assert.equal(reload.g.turn,1)
})

