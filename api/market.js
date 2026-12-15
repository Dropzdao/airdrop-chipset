export default async function handler(req,res){
 const ids=(req.query.ids||'bitcoin,ethereum').toString().replace(/[^a-z0-9,-]/gi,'');
 try{
  const r=await fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids='+ids,{headers:{'user-agent':'Mozilla/5.0'}});
  const data=await r.json();
  res.setHeader('Cache-Control','s-maxage=60, stale-while-revalidate=300');
  res.status(200).json(data);
 }catch(e){res.status(502).json([]);}
}
