export default async function handler(req, res) {
  const credential = (req.body && req.body.credential) || '';
  const html = `<!doctype html><script>try{localStorage.setItem('chipset-google-credential',${JSON.stringify(credential)});}catch(e){}location.replace('/');</script>`;
  res.setHeader('content-type', 'text/html');
  res.status(200).send(html);
}
