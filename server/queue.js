import {getVercelOidcToken} from '@vercel/oidc'
import {setTimeout as pause} from 'node:timers/promises'

// Each revision is a message. Only acknowledge the previous one after its
// replacement is visible. Deploymentless topics survive a new release.
const base='https://iad1.vercel-queue.com/api/v3/topic/dortsah-'
const group='/consumer/rooms'
export class QueueError extends Error {}

export function queueStore(auth=getVercelOidcToken,send=fetch){
  async function call(id,path,headers,body,method='POST'){
    const token=await auth()
    const res=await send(base+id+path,{
      method,headers:{...headers,Authorization:'Bearer '+token},
      body,signal:AbortSignal.timeout(3500),redirect:'error'
    })
    if(!res.ok)throw new QueueError('VQS-'+(path?'R':'W')+res.status)
    return res
  }
  async function read(id){
    const res=await call(id,group,{
      Accept:'application/x-ndjson','Vqs-Visibility-Timeout-Seconds':'0',
      'Vqs-Max-Messages':'10','Vqs-Cursor-Fallback':'earliest'
    })
    if(res.status===204)return null
    const records=(await res.text()).trim().split('\n').filter(Boolean).map(line=>{
      const m=JSON.parse(line)
      const value=Buffer.from(m.body,'base64').toString('utf8')
      return {messageId:m.messageId,value,rev:JSON.parse(value).rev}
    })
    return records.sort((a,b)=>b.rev-a.rev)[0]??null
  }
  async function acknowledge(id,messageId){
    const res=await call(id,group+'/id/'+encodeURIComponent(messageId),{
      Accept:'application/x-ndjson','Vqs-Visibility-Timeout-Seconds':'10'
    })
    const receipt=JSON.parse(await res.text()).receiptHandle
    if(receipt)await call(id,group+'/lease/'+encodeURIComponent(receipt),{},undefined,'DELETE')
  }
  async function save(id,old,r){
    const value=JSON.stringify(r)
    const res=await call(id,'',{
      'Content-Type':'application/json','Vqs-Retention-Seconds':'86400',
      'Vqs-Idempotency-Key':'dortsah-'+id+'-'+r.rev
    },value)
    const {messageId}=await res.json()
    // Deduplication happens asynchronously. Never return a proposed state
    // before the queue has actually selected it as the winning revision.
    for(const wait of [0,40,100,200,400,650]){
      if(wait)await pause(wait)
      const current=await read(id)
      if(!current||current.rev<r.rev)continue
      if(current.rev!==r.rev||messageId!==current.messageId)return false
      if(old)await acknowledge(id,old.messageId).catch(()=>{})
      return true
    }
    throw new QueueError('VQS-WAIT')
  }
  return {read,save}
}
