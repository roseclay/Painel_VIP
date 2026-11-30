// Gera public/dados/municipios.json (município → território de identidade) a partir do
// mapa territorio_relacionado.json, para a árvore Território → Município → Instituição →
// Laboratório → Equipamento sem carregar os 3,5 MB de contornos no início da página.
// Uso: node scripts/gerar-municipios.js
const fs = require('fs');
const path = require('path');

const pasta = path.join(__dirname, '..', 'public', 'dados');
const mapa = JSON.parse(fs.readFileSync(path.join(pasta, 'territorio_relacionado.json'), 'utf8'));

const minusculas = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
const maiuscula = (parte) => parte.charAt(0).toUpperCase() + parte.slice(1);
const titulo = (texto) => String(texto || '').toLowerCase().split(/\s+/)
  .map((palavra, i) => {
    if (/^(i{1,3}|iv|v)$/.test(palavra) || /^\(.*\)$/.test(palavra)) return palavra.toUpperCase(); // II, (BA/PE)
    if (i && minusculas.has(palavra)) return palavra;
    return palavra.split('-').map(maiuscula).join('-');
  })
  .join(' ');

// Retângulo envolvente [oeste, sul, leste, norte], usado para conferir se a coordenada de um
// laboratório cai mesmo no seu município (há geocodificações erradas no PNIPE).
function caixa(geometria) {
  let oeste = Infinity; let sul = Infinity; let leste = -Infinity; let norte = -Infinity;
  const visitar = (c) => {
    if (typeof c[0] === 'number') {
      oeste = Math.min(oeste, c[0]); leste = Math.max(leste, c[0]);
      sul = Math.min(sul, c[1]); norte = Math.max(norte, c[1]);
    } else c.forEach(visitar);
  };
  visitar(geometria.coordinates);
  return [oeste, sul, leste, norte].map((v) => Number(v.toFixed(4)));
}

const municipios = mapa.features.map(({ properties: p, geometry }) => ({
  id: String(p.id),
  nome: p.name,
  territorio_id: String(p.territorio_id),
  territorio: titulo(p.territorio_identidade),
  caixa: caixa(geometry),
})).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

fs.writeFileSync(path.join(pasta, 'municipios.json'), `${JSON.stringify({
  fonte: 'IBGE / SEI-BA (territórios de identidade), via territorio_relacionado.json',
  municipios,
})}\n`);
console.log(`${municipios.length} municípios em ${new Set(municipios.map((m) => m.territorio_id)).size} territórios`);
