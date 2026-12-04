import express from 'express';
import {createServer} from 'node:http';
import {WebSocketServer} from 'ws';
import {createRequire} from 'node:module';
import path from 'node:path';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {timingSafeEqual} from 'node:crypto';
import {GoogleGenAI,Type} from '@google/genai';
import {cleanShapes,clamp,safeColor} from './shapeValidation.js';
const require=createRequire(import.meta.url);
const {setupWSConnection}=require('y-websocket/bin/utils');
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const app=express();const server=createServer(app);const wss=new WebSocketServer({noServer:true});
const publicDir=existsSync(path.join(__dirname,'public'))?path.join(__dirname,'public'):path.resolve(__dirname,'../dist');
app.disable('x-powered-by');app.set('trust proxy',1);app.use((_req,res,next)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self' ws: wss: https://generativelanguage.googleapis.com");next();});app.use(express.json({limit:'1mb'}));
const roomToken=process.env.FABER_ROOM_TOKEN||'';
const roomName='mobile-app-design';
app.get('/health',(_req,res)=>res.json({ok:true,service:'faber'}));
const buckets=new Map();app.use('/api/ai', (req,res,next)=>{const now=Date.now(),ip=req.ip;let b=buckets.get(ip);if(!b||now-b.start>60000)b={start:now,count:0};b.count++;buckets.set(ip,b);if(b.count>10)return res.status(429).json({error:'Rate limit exceeded. Try again in a minute.'});next();});
const rate=(n)=>({type:Type.NUMBER,minimum:0,maximum:10,description:`Score from 0 to ${n}.`});
const ai=new GoogleGenAI({apiKey:process.env.GEMINI_API_KEY||'missing-key'});
async function generate(prompt,schema){if(!process.env.GEMINI_API_KEY){const err=new Error('AI needs a server key — board still works offline');err.status=503;throw err;}const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);try{const result=await ai.models.generateContent({model:'gemini-2.5-flash',contents:prompt,config:{responseMimeType:'application/json',responseJsonSchema:schema,abortSignal:controller.signal}});return JSON.parse(result.text);}finally{clearTimeout(timer);}}
const shapeItem={type:Type.OBJECT,properties:{type:{type:Type.STRING,enum:['rect','ellipse','text','sticky','frame','image','line']},name:{type:Type.STRING},x:{type:Type.NUMBER},y:{type:Type.NUMBER},w:{type:Type.NUMBER},h:{type:Type.NUMBER},fill:{type:Type.STRING},text:{type:Type.STRING},fontSize:{type:Type.NUMBER}},required:['type','name','x','y','w','h','fill'],additionalProperties:false};
app.post('/api/ai/generate',async(req,res)=>{try{const prompt=String(req.body?.prompt||'').slice(0,4000);const data=await generate(`Create a small set of useful design canvas shapes for this request: ${prompt}. Coordinates should fit a 1440x900 board.`,{type:Type.OBJECT,properties:{shapes:{type:Type.ARRAY,items:shapeItem}},required:['shapes']});res.json({shapes:cleanShapes(data.shapes)});}catch(e){res.status(e.status||500).json({error:e.status?e.message:'AI request failed'});}});
app.post('/api/ai/summarise',async(req,res)=>{try{const shapes=cleanShapes(req.body?.shapes);if(shapes.length>200)throw Object.assign(new Error('Too many shapes'),{status:400});const data=await generate(`Summarise this design board in JSON. Return a brief summary, themes array of up to 5 items, actions array of up to 5 practical suggestions. Board: ${JSON.stringify(shapes)}`,{type:Type.OBJECT,properties:{summary:{type:Type.STRING},themes:{type:Type.ARRAY,items:{type:Type.STRING}},actions:{type:Type.ARRAY,items:{type:Type.STRING}}},required:['summary','themes','actions']});res.json({summary:String(data.summary||'').slice(0,2000),themes:(data.themes||[]).slice(0,5).map(x=>String(x).slice(0,200)),actions:(data.actions||[]).slice(0,5).map(x=>String(x).slice(0,200))});}catch(e){res.status(e.status||500).json({error:e.status?e.message:'AI request failed'});}});
app.post('/api/ai/rate',async(req,res)=>{try{const shapes=cleanShapes(req.body?.shapes);if(shapes.length>200)throw Object.assign(new Error('Too many shapes'),{status:400});const data=await generate(`Review this mobile design board. Rate layout, consistency, and hierarchy from 0 to 10. Include a concise reason for each and summary. Board: ${JSON.stringify(shapes)}`,{type:Type.OBJECT,properties:{layout:{type:Type.OBJECT,properties:{score:rate(10),reason:{type:Type.STRING}},required:['score','reason']},consistency:{type:Type.OBJECT,properties:{score:rate(10),reason:{type:Type.STRING}},required:['score','reason']},hierarchy:{type:Type.OBJECT,properties:{score:rate(10),reason:{type:Type.STRING}},required:['score','reason']},summary:{type:Type.STRING}},required:['layout','consistency','hierarchy','summary']});for(const k of ['layout','consistency','hierarchy'])data[k]={score:clamp(data[k]?.score,0,10),reason:String(data[k]?.reason||'').slice(0,400)};data.summary=String(data.summary||'').slice(0,1500);res.json(data);}catch(e){res.status(e.status||500).json({error:e.status?e.message:'AI request failed'});}});
// Give the app a same-origin, HttpOnly credential for the WebSocket upgrade.
// The room secret stays server-side and is never embedded in the JS bundle or URL.
app.use((req,res,next)=>{if(roomToken&&req.method==='GET'&&req.path==='/'&&req.accepts('html')){const secure=req.secure?'; Secure':'';res.setHeader('Set-Cookie',`faber_room=${encodeURIComponent(roomToken)}; Path=/ws; HttpOnly; SameSite=Strict${secure}`);}next();});
app.use(express.static(publicDir));
app.get('/{*path}',(req,res)=>res.sendFile(path.join(publicDir,'index.html')));
const equalSecret=(value,secret)=>{const a=Buffer.from(value),b=Buffer.from(secret);return a.length===b.length&&timingSafeEqual(a,b);};
server.on('upgrade',(req,socket,head)=>{const parts=new URL(req.url,'http://localhost').pathname.split('/').filter(Boolean);const cookies=Object.fromEntries((req.headers.cookie||'').split(';').map(v=>v.trim()).filter(Boolean).map(v=>{const i=v.indexOf('=');return i<0?[v,'']:[v.slice(0,i),decodeURIComponent(v.slice(i+1))];}));const cookieAuth=parts.length===2&&parts[0]==='ws'&&parts[1]===roomName&&equalSecret(cookies.faber_room||'',roomToken);const legacyAuth=parts.length===3&&parts[0]==='ws'&&parts[2]===roomName&&equalSecret(parts[1],roomToken);if(!roomToken||(!cookieAuth&&!legacyAuth)){socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');socket.destroy();return;}wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));});
wss.on('connection',(ws,req)=>setupWSConnection(ws,req,{docName:roomName}));
const port=Number(process.env.PORT)||8080;server.listen(port,'0.0.0.0',()=>console.log(`Faber listening on ${port}`));
