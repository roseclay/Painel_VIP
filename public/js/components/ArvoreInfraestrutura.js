// Navegação pública em árvore: Território de identidade → Município → Instituição →
// Laboratório → Equipamento. (ArvoreHierarquia.js é outra coisa: o esquema técnico do banco.)
const NIVEIS_ARVORE = {
  territorio: { rotulo: 'Território', cor: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  municipio: { rotulo: 'Município', cor: 'bg-blue-50 text-blue-800 border-blue-200' },
  instituicao: { rotulo: 'Instituição', cor: 'bg-purple-50 text-[#57269b] border-purple-200' },
  laboratorio: { rotulo: 'Laboratório', cor: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  equipamento: { rotulo: 'Equipamento', cor: 'bg-slate-100 text-slate-700 border-slate-200' },
};
const ORDEM_NIVEIS = ['territorio', 'municipio', 'instituicao', 'laboratorio', 'equipamento'];

function SeloNivel({ nivel }) {
  const n = NIVEIS_ARVORE[nivel];
  return <span className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${n.cor}`}>{n.rotulo}</span>;
}

function LegendaNiveis() {
  return <ol className="flex flex-wrap items-center gap-1.5 text-xs" aria-label="Níveis da árvore">
    {ORDEM_NIVEIS.map((nivel, i) => <li key={nivel} className="flex items-center gap-1.5">
      {i > 0 && <span className="text-slate-300" aria-hidden="true">→</span>}
      <SeloNivel nivel={nivel} />
    </li>)}
  </ol>;
}

function contagemNo(no) {
  const partes = [];
  if (no.nivel !== 'laboratorio' && no.nivel !== 'equipamento') partes.push(`${Obs.formato.numero(no.laboratorios)} ${no.laboratorios === 1 ? 'laboratório' : 'laboratórios'}`);
  if (no.nivel !== 'equipamento') partes.push(`${Obs.formato.numero(no.equipamentos)} ${no.equipamentos === 1 ? 'equipamento' : 'equipamentos'}`);
  return partes.join(' · ');
}

// `contexto` acumula os filtros dos níveis acima (território, município, instituição).
function NoArvoreInfraestrutura({ no, contexto, aoAbrirItem, aoFiltrar, abertoInicial }) {
  const [aberto, setAberto] = React.useState(!!abertoInicial);
  const temFilhos = no.filhos.length > 0;
  const filtrosDoNo = { ...contexto };
  if (no.nivel === 'territorio') Object.assign(filtrosDoNo, { territorio: no.id, territorioNome: no.nome });
  if (no.nivel === 'municipio') Object.assign(filtrosDoNo, { cidade: no.nome });
  if (no.nivel === 'instituicao') Object.assign(filtrosDoNo, { instituicao: no.id });
  const abreFicha = (no.nivel === 'laboratorio' || no.nivel === 'equipamento') && no.item;

  return <li className="min-w-0">
    <div className="group flex min-w-0 items-center gap-2 rounded-lg py-1.5 pr-2 hover:bg-slate-50">
      <button type="button" onClick={() => temFilhos && setAberto(!aberto)} disabled={!temFilhos}
        aria-expanded={temFilhos ? aberto : undefined} aria-label={temFilhos ? `${aberto ? 'Recolher' : 'Expandir'} ${no.nome}` : undefined}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-200 disabled:invisible">
        <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 transition-transform ${aberto ? 'rotate-90' : ''}`} aria-hidden="true">
          <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <SeloNivel nivel={no.nivel} />
      <button type="button" onClick={() => (abreFicha ? aoAbrirItem(no.item) : temFilhos && setAberto(!aberto))}
        className="min-w-0 flex-1 break-words text-left text-sm font-semibold text-slate-800 hover:text-[#57269b] sm:truncate"
        title={no.nomeCompleto ? `${no.nome} — ${no.nomeCompleto}` : no.nome}>
        {no.nome}{no.nomeCompleto && <span className="font-normal text-slate-500"> — {no.nomeCompleto}</span>}
      </button>
      {no.fonte && <span className="hidden shrink-0 text-[10px] font-bold uppercase text-slate-400 sm:inline">{no.fonte}</span>}
      <span className="hidden shrink-0 text-xs text-slate-500 md:inline">{contagemNo(no)}</span>
      {abreFicha && <button type="button" onClick={() => aoAbrirItem(no.item)} className="shrink-0 rounded-md px-2 py-1 text-xs font-bold text-[#57269b] hover:bg-purple-50" aria-label={`Abrir ficha de ${no.nome}`}><span className="hidden sm:inline">Ficha </span>→</button>}
      {!abreFicha && aoFiltrar && no.laboratorios > 0 && <button type="button" onClick={() => aoFiltrar(filtrosDoNo)}
        className="shrink-0 rounded-md px-2 py-1 text-xs font-bold text-[#57269b] opacity-80 hover:bg-purple-50 hover:opacity-100" aria-label={`Ver laboratórios de ${no.nome}`}><span className="hidden sm:inline">Ver laboratórios </span>→</button>}
    </div>
    {aberto && temFilhos && <ul className="ml-3 border-l border-slate-200 pl-3">
      {no.filhos.map((filho) => <NoArvoreInfraestrutura key={filho.id || filho.nome} no={filho} contexto={filtrosDoNo}
        aoAbrirItem={aoAbrirItem} aoFiltrar={aoFiltrar} abertoInicial={false} />)}
    </ul>}
  </li>;
}

function ArvoreInfraestrutura({ nos, contexto = {}, aoAbrirItem, aoFiltrar, abrirPrimeiro = false }) {
  if (!nos?.length) return <p className="text-sm text-slate-500">Nenhum registro para os filtros selecionados.</p>;
  return <ul className="min-w-0">
    {nos.map((no, i) => <NoArvoreInfraestrutura key={no.id || no.nome} no={no} contexto={contexto} aoAbrirItem={aoAbrirItem}
      aoFiltrar={aoFiltrar} abertoInicial={abrirPrimeiro && i === 0} />)}
  </ul>;
}

// Localiza o nó de um município (código IBGE) dentro da árvore completa.
function noDoMunicipio(arvore, municipioId) {
  for (const territorio of arvore || []) {
    const municipio = territorio.filhos.find((m) => m.id === String(municipioId));
    if (municipio) return { territorio, municipio };
  }
  return null;
}

function SecaoArvore({ dados, carregando, aoAbrirItem, aoFiltrar }) {
  if (!dados) return <EstadoVazio titulo="Carregando árvore da infraestrutura…" />;
  if (!dados.arvore) return <EstadoVazio titulo="Árvore indisponível" descricao="A navegação por território usa os dados publicados da vitrine e ainda não está disponível no modo servidor." />;
  const arvore = dados.arvore || [];
  const municipios = arvore.reduce((soma, t) => soma + t.filhos.length, 0);
  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="border-b border-slate-200 p-4 sm:p-5">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#57269b]">Painel 4</p>
      <h2 className="mt-1 text-2xl font-bold text-slate-900">Navegar por território</h2>
      <p className="mt-1 text-sm text-slate-500">A infraestrutura organizada em níveis, um dentro do outro. Abra um território para ver seus municípios, depois as instituições, os laboratórios e os equipamentos de cada um.</p>
      <div className="mt-3"><LegendaNiveis /></div>
      <p className="mt-3 text-sm text-slate-600">
        <strong className="text-slate-900">{Obs.formato.numero(arvore.length)}</strong> territórios de identidade ·{' '}
        <strong className="text-slate-900">{Obs.formato.numero(municipios)}</strong> municípios ·{' '}
        <strong className="text-slate-900">{Obs.formato.numero(dados.kpi?.laboratorios || 0)}</strong> laboratórios ·{' '}
        <strong className="text-slate-900">{Obs.formato.numero(dados.kpi?.equipamentos || 0)}</strong> equipamentos, considerando os filtros selecionados.
        {carregando && <span className="ml-2 text-xs font-medium text-[#57269b]">Atualizando…</span>}
      </p>
    </div>
    <div className="p-3 sm:p-4">
      <ArvoreInfraestrutura nos={arvore} aoAbrirItem={aoAbrirItem} aoFiltrar={aoFiltrar} />
    </div>
  </section>;
}

// Trilha "Território › Município › Instituição › Laboratório" na ficha de um item.
function TrilhaHierarquia({ item, aoNavegar }) {
  const passos = [
    item.territorio && { nivel: 'territorio', nome: item.territorio, filtros: { territorio: item.territorio_id, territorioNome: item.territorio } },
    item.cidade && { nivel: 'municipio', nome: item.cidade, filtros: { cidade: item.cidade } },
    item.instituicao && { nivel: 'instituicao', nome: item.instituicao, filtros: { cidade: item.cidade, instituicao: item.instituicao } },
    item.tipo === 'equipamento' && item.laboratorio && { nivel: 'laboratorio', nome: item.laboratorio, laboratorio: true },
  ].filter(Boolean);
  if (!passos.length) return null;
  return <nav aria-label="Localização na hierarquia" className="mb-4">
    <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
      {passos.map((passo, i) => <li key={passo.nivel} className="flex min-w-0 items-center gap-1.5">
        {i > 0 && <span className="text-slate-300" aria-hidden="true">›</span>}
        <button type="button" onClick={() => aoNavegar?.(passo, item)} className="flex min-w-0 items-center gap-1 rounded px-1 py-0.5 hover:bg-slate-100">
          <span className="text-slate-400">{NIVEIS_ARVORE[passo.nivel].rotulo}:</span>
          <span className="max-w-[16rem] truncate font-semibold text-slate-700">{passo.nome}</span>
        </button>
      </li>)}
      <li className="flex items-center gap-1.5"><span className="text-slate-300" aria-hidden="true">›</span>
        <span className="font-semibold text-[#57269b]">{NIVEIS_ARVORE[item.tipo].rotulo}</span></li>
    </ol>
  </nav>;
}
