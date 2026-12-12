export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({ok:false});
 const {fullname,xusername,telegram,gmail}=req.body||{};
 const text=`Pendaftar baru Airdrop Chipset\nNama: ${fullname||'-'}\nX: @${xusername||'-'}\nTelegram: @${telegram||'-'}\nGmail: ${gmail||'-'}`;
 let sent=false;
 if(process.env.TELEGRAM_BOT_TOKEN){
  const r=await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chat_id:process.env.TELEGRAM_CHAT_ID||'7187759985',text})});
  sent=r.ok;
 }
 if(!sent && process.env.BREVO_API_KEY){
  const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':process.env.BREVO_API_KEY,'content-type':'application/json'},body:JSON.stringify({sender:{name:'Airdrop Chipset',email:'dropzdao@gmail.com'},to:[{email:'dropzdao@gmail.com'}],subject:'Pendaftar baru Airdrop Chipset',textContent:text})});
  sent=r.ok;
 }
 return res.status(sent?200:502).json({ok:sent});
}
