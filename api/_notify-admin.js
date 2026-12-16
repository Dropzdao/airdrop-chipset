const OWNER = 'dropzdao@gmail.com';
export async function notifyAdminLogin(email, method) {
  try {
    if (!email || email === OWNER || !process.env.BREVO_API_KEY) return;
    const when = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
    const text = `Admin Airdrop Chipset login\nGmail: ${email}\nCara login: ${method}\nWaktu: ${when} WIB\n\nAdmin ini otomatis aktif karena Gmail-nya sudah kamu daftarkan di Active admins.`;
    await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        sender: { name: 'Airdrop Chipset', email: OWNER },
        to: [{ email: OWNER }],
        subject: `Admin login: ${email}`,
        textContent: text
      })
    });
  } catch {}
}
export async function isRegisteredAdmin(email) {
  try {
    const r = await fetch('https://raw.githubusercontent.com/Dropzdao/airdrop-chipset/main/content.json');
    const j = await r.json();
    const admins = Array.isArray(j.admins) ? j.admins.map((e) => String(e).toLowerCase()) : [];
    return admins.includes(String(email || '').toLowerCase());
  } catch { return false; }
}
