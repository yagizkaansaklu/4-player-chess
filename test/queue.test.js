import test from 'node:test'
import assert from 'node:assert/strict'
import {queueStore} from '../server/queue.js'

test('Kuyrukta bir sürüm için tek kazanan seçilir, okuma odayı tüketmez',async()=>{
  const log=new Map(),keys=new Set()
  let seq=0
  const queue=queueStore(async()=>'mock',async(url,{headers,method,body})=>{
    if(method==='DELETE'){
      log.delete(url.split('/').pop())
      return new Response(null,{status:204})
    }
    if(body){
      const messageId=String(++seq)
      const key=headers['Vqs-Idempotency-Key']
      if(!keys.has(key)){
        log.set(messageId,{messageId,receiptHandle:messageId,body:Buffer.from(body).toString('base64')})
        keys.add(key)
      }
      return Response.json({messageId},{status:201})
    }
    if(url.includes('/id/'))return Response.json(log.get(url.split('/').pop()))
    assert.equal(headers['Vqs-Visibility-Timeout-Seconds'],'0')
    return log.size?new Response([...log.values()].map(v=>JSON.stringify(v)).join('\n')):new Response(null,{status:204})
  })
  const id='TESTX99'
  assert.equal(await queue.read(id),null)
  assert.ok(await queue.save(id,null,{rev:1}))
  const old=await queue.read(id)
  const results=await Promise.all([1,2,3].map(p=>queue.save(id,old,{rev:2,p})))
  assert.deepEqual(results,[true,false,false])
  assert.equal(log.size,1)
  for(let i=0;i<12;i++)assert.equal((await queue.read(id)).rev,2)
})
