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

const municipios = mapa.features.map(({ properties: p }) => ({
  id: String(p.id),
  nome: p.name,
  territorio_id: String(p.territorio_id),
  territorio: titulo(p.territorio_identidade),
})).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

fs.writeFileSync(path.join(pasta, 'municipios.json'), `${JSON.stringify({
  fonte: 'IBGE / SEI-BA (territórios de identidade), via territorio_relacionado.json',
  municipios,
})}\n`);
console.log(`${municipios.length} municípios em ${new Set(municipios.map((m) => m.territorio_id)).size} territórios`);
