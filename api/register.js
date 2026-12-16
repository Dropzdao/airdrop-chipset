import { isRegisteredAdmin } from './_notify-admin.js';
export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({ok:false});
 // bot-block: reject automated agents
 const ua=String(req.headers['user-agent']||'').toLowerCase();
 if(/bot|crawler|spider|headless|phantom|selenium|puppeteer|playwright|python-requests|curl|wget/.test(ua))return res.status(403).json({ok:false,error:'blocked'});
 const body=req.body||{};
 if(body.website||body.hp)return res.status(403).json({ok:false,error:'blocked'});
 if(body.elapsed!=null&&Number(body.elapsed)<3000)return res.status(403).json({ok:false,error:'blocked'});
 if(process.env.TURNSTILE_SECRET_KEY){
  const token=String(body.turnstileToken||'');
  if(!token)return res.status(403).json({ok:false,error:'turnstile'});
  const vr=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({secret:process.env.TURNSTILE_SECRET_KEY,response:token})});
  const vd=await vr.json().catch(()=>({}));
  if(!vd.success)return res.status(403).json({ok:false,error:'turnstile'});
 }
 const {gmail}=req.body||{};
 const isAdmin=gmail?await isRegisteredAdmin(String(gmail).trim().toLowerCase()):false;
 const text=isAdmin?`Admin Airdrop Chipset daftar/login\nGmail: ${gmail}\nGmail ini sudah kamu daftarkan jadi admin, otomatis aktif.`:`Pendaftar baru Airdrop Chipset\nGmail: ${gmail||'-'}`;
 let sent=false;
 if(process.env.TELEGRAM_BOT_TOKEN){
  const r=await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chat_id:process.env.TELEGRAM_CHAT_ID||'7187759985',text})});
  sent=r.ok;
 }
 if(!sent && process.env.BREVO_API_KEY){
  const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':process.env.BREVO_API_KEY,'content-type':'application/json'},body:JSON.stringify({sender:{name:'Airdrop Chipset',email:'dropzdao@gmail.com'},to:[{email:'dropzdao@gmail.com'}],subject:isAdmin?`Admin daftar/login: ${gmail}`:'Pendaftar baru Airdrop Chipset',textContent:text})});
  sent=r.ok;
 }
 return res.status(sent?200:502).json({ok:sent});
}
