// Recebe o cadastro da landing e repassa ao cenário do Make (grupo de WhatsApp + webhook do Leona).
// A URL do webhook do Make fica na variável de ambiente MAKE_WEBHOOK_URL da Vercel (o repositório é público).
module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ accepted: false }); }
  const destino = process.env.MAKE_WEBHOOK_URL;
  if (!destino) return res.status(503).json({ accepted: false, erro: 'destino não configurado' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
  if (!b || typeof b !== 'object') return res.status(400).json({ accepted: false });
  if (b.website) return res.status(200).json({ accepted: true }); // robô preencheu a isca: descarta em silêncio

  const texto = (v, max) => String(v ?? '').trim().slice(0, max);
  const nome = texto(b.nome, 100);
  let whatsapp = String(b.whatsapp ?? '').replace(/\D/g, '');
  if (whatsapp.length === 10 || whatsapp.length === 11) whatsapp = '55' + whatsapp;
  const email = texto(b.email, 200);
  if (nome.length < 3 || !/^55[1-9]\d(?:9\d{8}|[2-5]\d{7})$/.test(whatsapp) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || b.consentimento !== true) {
    return res.status(400).json({ accepted: false });
  }

  const atribuicao = {};
  if (b.atribuicao && typeof b.atribuicao === 'object') {
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) if (b.atribuicao[k]) atribuicao[k] = texto(b.atribuicao[k], 250);
  }
  const agora = new Date();
  const lead = {
    nome,
    primeiro_nome: nome.split(/\s+/)[0],
    whatsapp,
    email,
    origem: 'Landing Page (site parkeducationpiracicaba.com.br)',
    pagina: texto(b.pagina_origem, 200) || '/',
    finalidade: 'Aula Experimental',
    consentimento: true,
    ...atribuicao,
    data_hora: agora.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
    data_iso: agora.toISOString()
  };

  try {
    const r = await fetch(destino, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead), signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error('make ' + r.status);
    return res.status(200).json({ accepted: true });
  } catch (e) {
    console.error('lead não repassado:', e.message);
    return res.status(502).json({ accepted: false });
  }
};
