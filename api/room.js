import {request,Issue} from '../server/rooms.js'
import {QueueError} from '../server/queue.js'
export async function POST(req){
  const reply=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}})
  if(!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'JSON gerekli.'},415)
  try{
    const text=await req.text()
    if(text.length>2048)return reply({error:'İstek çok uzun.'},413)
    return reply(await request(JSON.parse(text)))
  }catch(e){
    if(e instanceof Issue||e instanceof SyntaxError)return reply({error:e.message},400)
    console.error('Room storage:',e.message)
    return reply({error:'Oda sunucusuna erişilemiyor. Biraz sonra tekrar dene.',code:e instanceof QueueError?e.message:'ROOM'},503)
  }
}
