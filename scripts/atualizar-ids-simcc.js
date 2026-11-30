// Atualiza os identificadores (UUID) do SIMCC usados nos links de perfil (/simcc/pesquisadores/{id}).
// A nova versão da plataforma gerou UUIDs novos; o Lattes continua estável, então a consulta é feita por ele.
// Uso: node scripts/atualizar-ids-simcc.js [--api https://.../simcc/api] [--concurrency 6]
const fs = require('fs');
const path = require('path');

function argumento(nome, padrao) {
  const indice = process.argv.indexOf(`--${nome}`);
  return indice >= 0 ? process.argv[indice + 1] : padrao;
}

const pasta = path.join(__dirname, '..', 'public', 'dados');
const apiBase = String(argumento('api', 'https://observatoriocti.secti.ba.gov.br/simcc/api')).replace(/\/$/, '');
const concorrencia = Math.max(1, Math.min(12, Number(argumento('concurrency', '6')) || 6));

const ler = (arquivo) => JSON.parse(fs.readFileSync(path.join(pasta, arquivo), 'utf8'));
const gravar = (arquivo, dados) => fs.writeFileSync(path.join(pasta, arquivo), `${JSON.stringify(dados)}\n`);

async function consultar(lattesId, tentativa = 1) {
  try {
    const resposta = await fetch(`${apiBase}/researcher?lattes_id=${encodeURIComponent(lattesId)}`);
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    const dados = await resposta.json();
    // Só aceita o registro cujo Lattes é exatamente o consultado.
    return (Array.isArray(dados) ? dados : []).find((p) => String(p.lattes_id) === String(lattesId)) || null;
  } catch (erro) {
    if (tentativa < 3) return consultar(lattesId, tentativa + 1);
    console.warn(`Não foi possível consultar o Lattes ${lattesId}: ${erro.message}`);
    return null;
  }
}

async function executar() {
  const pesquisadores = ler('pesquisadores.json');
  const usuarios = ler('usuarios.json');
  const vip = ler('vip.json');
  const itensVip = [...(vip.laboratorios || []), ...(vip.equipamentos || [])];

  const lattes = new Set([
    ...pesquisadores.map((p) => p.lattes_id),
    ...(usuarios.usuarios || []).map((u) => u.pesquisador_lattes_id),
    ...itensVip.map((i) => i.pesquisador_lattes_id),
  ].filter(Boolean).map(String));

  const perfis = new Map();
  const fila = [...lattes];
  async function trabalhador() {
    while (fila.length) {
      const id = fila.shift();
      const perfil = await consultar(id);
      if (perfil?.id) perfis.set(id, perfil);
    }
  }
  await Promise.all(Array.from({ length: concorrencia }, () => trabalhador()));

  const resumo = { lattes_consultados: lattes.size, encontrados: perfis.size, pesquisadores: 0, usuarios: 0, vip: 0, vip_novos_links: 0 };

  for (const p of pesquisadores) {
    const perfil = perfis.get(String(p.lattes_id));
    if (perfil && perfil.id !== p.id) { p.id = perfil.id; resumo.pesquisadores += 1; }
  }
  for (const u of usuarios.usuarios || []) {
    const perfil = perfis.get(String(u.pesquisador_lattes_id));
    if (perfil && perfil.id !== u.pesquisador_id) { u.pesquisador_id = perfil.id; resumo.usuarios += 1; }
  }
  for (const i of itensVip) {
    const perfil = perfis.get(String(i.pesquisador_lattes_id));
    if (!perfil || perfil.id === i.pesquisador_id) continue;
    if (!i.pesquisador_id) resumo.vip_novos_links += 1;
    i.pesquisador_id = perfil.id;
    i.pesquisador_nome = i.pesquisador_nome || perfil.name || null;
    resumo.vip += 1;
  }

  gravar('pesquisadores.json', pesquisadores);
  gravar('usuarios.json', usuarios);
  gravar('vip.json', vip);
  console.log(JSON.stringify(resumo, null, 2));
}

executar().catch((erro) => {
  console.error(erro);
  process.exitCode = 1;
});
