// Fundo animado com fluxos de linhas, no espírito dos outros módulos do Observatório (o SIMCC
// usa ondas cinza a 30% de opacidade), mas nas cores do VIP. Fica atrás de todo o conteúdo,
// não recebe cliques e some aos poucos em direção ao rodapé. A animação é só CSS (transform e
// stroke-dashoffset); com "reduzir movimento" ativado no sistema, as linhas ficam paradas.
const CORES_FLUXO = ['#57269b', '#7c3aed', '#30206d', '#0b7f8c', '#8b5cf6', '#57269b', '#0b7f8c'];

// Curvas suaves (Bézier) de um lado a outro, geradas de forma determinística.
function caminhoFluxo(indice) {
  const largura = 1200;
  const baseY = 70 + indice * 70;
  const amplitude = 38 + ((indice * 23) % 50);
  const fase = indice * 1.3;
  const pontos = Array.from({ length: 7 }, (_, i) => {
    const x = (largura / 6) * i;
    const y = baseY + Math.sin(fase + i * 0.9) * amplitude + Math.cos(fase * 0.7 + i * 0.45) * amplitude * 0.45;
    return [x, y];
  });
  let d = `M ${pontos[0][0]} ${pontos[0][1].toFixed(1)}`;
  for (let i = 1; i < pontos.length; i += 1) {
    const [x0, y0] = pontos[i - 1];
    const [x1, y1] = pontos[i];
    const meio = (x0 + x1) / 2;
    d += ` C ${meio} ${y0.toFixed(1)}, ${meio} ${y1.toFixed(1)}, ${x1} ${y1.toFixed(1)}`;
  }
  return d;
}

const FLUXOS = CORES_FLUXO.map((cor, i) => ({
  d: caminhoFluxo(i),
  cor,
  largura: i % 3 === 0 ? 5 : i % 3 === 1 ? 2.5 : 1.5,
  opacidade: i % 3 === 0 ? 0.35 : 0.55,
  // Durações e atrasos diferentes para os pulsos não andarem em sincronia.
  pulso: { duracao: 11 + ((i * 7) % 9), atraso: -((i * 3.7) % 11), tamanho: 50 + ((i * 31) % 70) },
  balanco: { duracao: 16 + ((i * 5) % 10), atraso: -((i * 2.3) % 9) },
}));

// Tons claros para a versão sobre o destaque púrpura (linhas lilases e um toque do turquesa).
const CORES_DESTAQUE = ['#ffffff', '#ddd6fe', '#c4b5fd', '#99f6e4', '#ffffff', '#e9d5ff', '#a5f3fc'];

// variante "pagina": atrás de tudo, fixa na tela. variante "destaque": dentro do bloco púrpura
// de abertura (que precisa de `relative overflow-hidden`).
function FundoFluxos({ variante = 'pagina' }) {
  const destaque = variante === 'destaque';
  const fluxos = destaque ? FLUXOS.map((f, i) => ({ ...f, cor: CORES_DESTAQUE[i] })) : FLUXOS;
  return (
    <div className={destaque
      ? 'fundo-fluxos-destaque pointer-events-none absolute inset-0 select-none overflow-hidden'
      : 'fundo-fluxos pointer-events-none fixed inset-0 -z-10 select-none overflow-hidden'} aria-hidden="true">
      <svg viewBox="0 0 1200 600" preserveAspectRatio="none" className={destaque ? 'h-full w-full' : 'h-[85vh] w-full'}>
        {fluxos.map((f, i) => (
          <g key={i} className="fluxo-balanco" style={{ animationDuration: `${f.balanco.duracao}s`, animationDelay: `${f.balanco.atraso}s` }}>
            <path d={f.d} fill="none" stroke={f.cor} strokeWidth={f.largura} strokeOpacity={f.opacidade}
              strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <path d={f.d} fill="none" stroke={f.cor} strokeWidth={Math.max(2, f.largura)} strokeLinecap="round"
              vectorEffect="non-scaling-stroke" pathLength="1000" className="fluxo-pulso"
              style={{ strokeDasharray: `${f.pulso.tamanho} ${1000 - f.pulso.tamanho}`, animationDuration: `${f.pulso.duracao}s`, animationDelay: `${f.pulso.atraso}s` }} />
          </g>
        ))}
      </svg>
    </div>
  );
}
