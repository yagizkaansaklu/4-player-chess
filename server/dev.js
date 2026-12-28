import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {POST} from '../api/room.js'
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.txt':'text/plain'}
const port=Number(process.env.PORT||3000)
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost')
    if(url.pathname==='/api/room'&&req.method==='POST'){
      const response=await POST(new Request(url,{method:'POST',headers:req.headers,body:req,duplex:'half'}))
      res.writeHead(response.status,Object.fromEntries(response.headers))
      res.end(await response.text())
      return
    }
    const file=url.pathname==='/'?'/index.html':url.pathname
    if(!/^\/[a-z0-9.-]+$/i.test(file)||!types[extname(file)])throw Error()
    const data=await readFile(new URL('../public'+file,import.meta.url))
    res.writeHead(200,{'Content-Type':types[extname(file)]})
    res.end(data)
  }catch{res.writeHead(404);res.end('404')}
}).listen(port,()=>console.log('DörtŞah  http://localhost:'+port))
