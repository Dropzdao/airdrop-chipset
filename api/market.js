export default async function handler(req,res){
 const ids=(req.query.ids||'bitcoin,ethereum').toString().replace(/[^a-z0-9,-]/gi,'');
 const cur=['usd','idr','eur','jpy','myr','sgd'].includes(req.query.vs_currency)?req.query.vs_currency:'usd';
 try{
  const url=req.query.chart
   ? 'https://api.coingecko.com/api/v3/coins/'+ids.split(',')[0]+'/market_chart?vs_currency='+cur+'&days=1'
   : 'https://api.coingecko.com/api/v3/coins/markets?vs_currency='+cur+'&ids='+ids;
  const r=await fetch(url,{headers:{'user-agent':'Mozilla/5.0'}});
  const data=await r.json();
  res.setHeader('Cache-Control','s-maxage=60, stale-while-revalidate=300');
  res.status(200).json(data);
 }catch(e){res.status(502).json([]);}
}
