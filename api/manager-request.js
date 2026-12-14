export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({ok:false});
 const ua=String(req.headers['user-agent']||'').toLowerCase();
 if(/bot|crawler|spider|headless|phantom|selenium|puppeteer|playwright|python-requests|curl|wget/.test(ua))return res.status(403).json({ok:false,error:'blocked'});
 const body=req.body||{};
 if(body.website||body.hp)return res.status(403).json({ok:false,error:'blocked'});
 const category=String(body.category||'').trim();
 const gmail=String(body.gmail||'').trim().toLowerCase();
 const message=String(body.message||'').trim();
 if(!['Suggestion','Problem','Support','Request'].includes(category))return res.status(400).json({ok:false,error:'category'});
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmail))return res.status(400).json({ok:false,error:'gmail'});
 if(message.length<5||message.length>2000)return res.status(400).json({ok:false,error:'message'});
 if(!process.env.BREVO_API_KEY)return res.status(502).json({ok:false,error:'mail'});
 const text=`Web app manager message\nCategory: ${category}\nGmail: ${gmail}\n\n${message}`;
 const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':process.env.BREVO_API_KEY,'content-type':'application/json'},body:JSON.stringify({sender:{name:'Airdrop Chipset',email:'dropzdao@gmail.com'},to:[{email:'dropzdao@gmail.com'}],replyTo:{email:gmail},subject:`Web app manager: ${category}`,textContent:text})});
 return res.status(r.ok?200:502).json({ok:r.ok});
}
