import crypto from 'node:crypto';
import { notifyAdminLogin } from './_notify-admin.js';
const OWNER='dropzdao@gmail.com';
function sign(p){const s=process.env.CODE_SECRET||process.env.BREVO_API_KEY||'';return crypto.createHmac('sha256',s).update(p).digest('base64url');}
export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({ok:false,reason:'method'});
 const email=String(req.body?.email||'').trim().toLowerCase();
 const code=String(req.body?.code||'').trim();
 const token=String(req.body?.token||'');
 if(email!==OWNER){
  let admins=[];try{const r=await fetch('https://raw.githubusercontent.com/Dropzdao/airdrop-chipset/main/content.json');const j=await r.json();admins=Array.isArray(j.admins)?j.admins.map(e=>String(e).toLowerCase()):[];}catch{}
  if(!admins.includes(email))return res.status(403).json({ok:false,reason:'not_owner'});
 }
 let data;try{data=JSON.parse(Buffer.from(token,'base64url').toString('utf8'));}catch{return res.status(400).json({ok:false,reason:'bad_token'});}
 if(data.email!==email)return res.status(400).json({ok:false,reason:'email_mismatch'});
 if(Date.now()>data.exp)return res.status(400).json({ok:false,reason:'expired'});
 const expected=sign(`${email}|${code}|${data.exp}`);
 const a=Buffer.from(expected),b=Buffer.from(String(data.codeHash||''));
 if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(400).json({ok:false,reason:'wrong_code'});
 const exp=Date.now()+10*365*24*3600*1000;
 const payload=Buffer.from(JSON.stringify({email,exp,admin:true})).toString('base64url');
 await notifyAdminLogin(email,'kode email');
return res.status(200).json({ok:true,adminToken:payload+'.'+sign(payload)});
}
