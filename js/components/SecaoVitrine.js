// Cartões "fantasmas" exibidos enquanto os dados chegam, no lugar de uma área vazia.
function EsqueletoCartoes({ quantidade = 6 }) {
  return <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3" aria-hidden="true">
    {Array.from({ length: quantidade }, (_, i) => <div key={i} className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex gap-3"><div className="h-20 w-24 rounded-xl bg-slate-100" /><div className="flex-1 space-y-2"><div className="h-3 w-16 rounded bg-slate-200" /><div className="h-4 w-full rounded bg-slate-200" /><div className="h-4 w-2/3 rounded bg-slate-200" /></div></div>
      <div className="mt-5 space-y-2"><div className="h-3 w-full rounded bg-slate-100" /><div className="h-3 w-5/6 rounded bg-slate-100" /></div>
    </div>)}
  </div>;
}

function SeloFonte({ fonte }) {
  const pnipe = fonte === 'pnipe';
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${pnipe ? 'bg-cyan-50 text-cyan-800' : 'bg-purple-50 text-purple-800'}`}>{pnipe ? 'PNIPE' : 'VIP'}</span>;
}

function CartaoVitrine({ item, aoAbrir }) {
  const imagem = item.imagem && <img src={item.imagem} alt="" loading="lazy" className="h-24 w-28 shrink-0 rounded-xl bg-slate-100 object-cover" onError={(e) => e.currentTarget.remove()} />;
  return (
    <article className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-purple-200 hover:shadow-md">
      <div className="flex gap-3">
        {imagem}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><SeloFonte fonte={item.fonte} /><span className="text-xs font-medium text-slate-400">{item.tipo === 'laboratorio' ? 'Laboratório' : 'Equipamento'}</span>{item.tipo === 'equipamento' && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${item.status === 'I' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{item.status === 'I' ? 'Inativo' : 'Ativo'}</span>}</div>
          <h3 className="mt-2 line-clamp-3 text-base font-bold leading-snug text-slate-900">{item.nome}</h3>
          <p className="mt-1 text-sm font-semibold text-[#57269b]">{item.instituicao}</p>
        </div>
      </div>
      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600">{item.descricao || item.areas || item.tecnicas || item.laboratorio || 'Informações detalhadas disponíveis na ficha.'}</p>
      <div className="mt-3 flex flex-wrap gap-1.5 text-xs text-slate-500">
        {item.cidade && <span className="rounded-full bg-slate-100 px-2 py-1">📍 {item.cidade}</span>}
        {item.compartilhado && <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-700">Uso compartilhado</span>}
        {item.equipamentos > 0 && <span className="rounded-full bg-slate-100 px-2 py-1">{item.equipamentos} equipamentos</span>}
        {item.modelo && <span className="rounded-full bg-slate-100 px-2 py-1">{item.modelo}</span>}
      </div>
      <button type="button" onClick={() => aoAbrir(item)} className="mt-auto pt-4 text-left text-sm font-bold text-[#57269b] hover:underline">Abrir painel {item.tipo === 'laboratorio' ? 'do laboratório' : 'do equipamento'} →</button>
    </article>
  );
}

// Os quatro blocos de quantidades: valem para todos os painéis da vitrine, respeitam os filtros
// (menos a divisão laboratório/equipamento, para não mostrar "0 equipamentos" no painel de
// laboratórios) e levam ao painel correspondente.
function BlocosResumo({ resumo, ativa, carregando, aoSelecionar }) {
  const F = Obs.formato;
  const fontes = (r) => `VIP ${F.numero(r.vip)} · PNIPE ${F.numero(r.pnipe)}`;
  const blocos = resumo ? [
    { chave: 'laboratorios', rotulo: 'Laboratórios', valor: resumo.laboratorios.total, linha: fontes(resumo.laboratorios),
      nota: `${F.numero(resumo.laboratorios.compartilhados)} abertos a uso compartilhado` },
    { chave: 'equipamentos', rotulo: 'Equipamentos', valor: resumo.equipamentos.total, linha: fontes(resumo.equipamentos),
      nota: `${F.numero(resumo.equipamentos.ativos)} em funcionamento` },
    { chave: 'instituicoes', rotulo: 'Instituições', valor: resumo.instituicoes.total, linha: fontes(resumo.instituicoes),
      nota: 'de ensino e pesquisa' },
    { chave: 'territorio', rotulo: 'Municípios', valor: resumo.municipios.total, linha: `em ${F.numero(resumo.municipios.territorios)} territórios de identidade`,
      nota: 'Navegar por território' },
  ] : ['laboratorios', 'equipamentos', 'instituicoes', 'territorio'].map((chave) => ({ chave }));
  return <div className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-busy={carregando}>
    {blocos.map((b) => {
      const ativo = ativa === b.chave;
      if (!resumo) return <div key={b.chave} className="h-[7.5rem] animate-pulse rounded-2xl border border-slate-200 bg-white p-4">
        <div className="h-3 w-24 rounded bg-slate-200" /><div className="mt-3 h-7 w-16 rounded bg-slate-200" /><div className="mt-3 h-3 w-32 rounded bg-slate-100" />
      </div>;
      return <button key={b.chave} type="button" onClick={() => aoSelecionar(b.chave)} aria-current={ativo ? 'page' : undefined}
        className={`group flex min-w-0 flex-col rounded-2xl border p-4 text-left transition ${ativo
          ? 'border-[#559FB8] bg-[#559FB8]/10 ring-1 ring-[#559FB8]'
          : 'border-slate-200 bg-white hover:border-[#559FB8] hover:shadow-sm'} ${carregando ? 'opacity-70' : ''}`}>
        <span className="flex items-center gap-2 text-sm font-medium text-slate-600">
          <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${ativo ? 'bg-[#559FB8] text-white' : 'bg-slate-100 text-slate-600 group-hover:bg-[#559FB8]/15 group-hover:text-[#2f6f86]'}`}>
            <IconeMenu nome={b.chave} /></span>{b.rotulo}</span>
        <strong className="mt-2 text-2xl font-bold tabular-nums text-slate-900 sm:text-3xl">{F.numero(b.valor)}</strong>
        <span className="mt-1 truncate text-xs font-medium text-slate-600">{b.linha}</span>
        <span className="mt-0.5 truncate text-xs text-slate-400">{b.nota}</span>
      </button>;
    })}
  </div>;
}

function SecaoVitrine({ dados, carregando, aoAbrir, tipo }) {
  if (carregando && !dados) return <EsqueletoCartoes />;
  if (!dados) return null;
  return (
    <div className={`space-y-5 transition-opacity ${carregando ? 'opacity-60' : 'opacity-100'}`} aria-busy={carregando}>
      {(dados.avisos || []).map((aviso) => <p key={aviso} className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{aviso}</p>)}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#57269b]">Painel {tipo === 'laboratorio' ? '1' : '2'}</p><h2 className="mt-1 text-2xl font-bold text-slate-900">{tipo === 'laboratorio' ? 'Laboratórios' : 'Equipamentos'}</h2><p className="mt-1 text-sm text-slate-500">{Obs.formato.numero(dados.total)} resultados · {Obs.formato.numero(dados.porFonte.vip)} do VIP · {Obs.formato.numero(dados.porFonte.pnipe)} do PNIPE</p></div>
        {dados.exibidos < dados.total && <p className="text-xs text-slate-500">Exibindo os primeiros {dados.exibidos} resultados. Refine os filtros para localizar itens específicos.</p>}
      </div>
      {dados.itens.length ? <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{dados.itens.map((item) => <CartaoVitrine key={item.id} item={item} aoAbrir={aoAbrir} />)}</div> : <EstadoVazio titulo="Nenhuma infraestrutura encontrada." descricao="Tente remover algum filtro ou usar outro termo de busca." />}
    </div>
  );
}
