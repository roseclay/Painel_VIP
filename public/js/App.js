const SECOES = [
  { chave: 'laboratorios', numero: '1', rotulo: 'Laboratórios' },
  { chave: 'equipamentos', numero: '2', rotulo: 'Equipamentos' },
  { chave: 'instituicoes', numero: '3', rotulo: 'Instituições' },
  { chave: 'territorio', numero: '4', rotulo: 'Por território' },
  { chave: 'mapa', numero: '5', rotulo: 'Mapa' },
  { chave: 'usuarios', numero: '6', rotulo: 'Usuários' },
];

function secaoDoHash() {
  const chave = window.location.hash.replace('#', '').split('/')[0];
  return SECOES.some((s) => s.chave === chave) ? chave : 'laboratorios';
}

// Barra fina e animada logo abaixo do cabeçalho enquanto os dados chegam; na primeira carga
// também mostra um aviso, porque o catálogo completo (VIP + PNIPE) leva alguns segundos.
function BarraCarregamento({ ativo }) {
  return <>
    <div className={`fixed inset-x-0 top-16 z-30 h-1 overflow-hidden transition-opacity duration-300 ${ativo ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      role="progressbar" aria-label="Carregando dados" aria-hidden={!ativo}>
      <div className="h-full w-full bg-[#559FB8]/20"><div className="barra-carregamento h-full w-1/3 rounded-full bg-[#559FB8]" /></div>
    </div>
    <p className="sr-only" aria-live="polite">{ativo ? 'Carregando dados da vitrine…' : ''}</p>
  </>;
}

function AvisoPrimeiraCarga() {
  return <div className="mb-4 flex items-center gap-3 rounded-xl border border-[#559FB8]/30 bg-[#559FB8]/10 px-4 py-3 text-sm text-[#2f6f86]">
    <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[#559FB8] border-t-transparent" aria-hidden="true" />
    Carregando laboratórios e equipamentos do VIP e do PNIPE…
  </div>;
}

function App() {
  const { useState, useEffect, useRef } = React;
  const [secaoAtiva, setSecaoAtiva] = useState(secaoDoHash);
  const [filtros, setFiltros] = useState(FILTROS_VITRINE_VAZIOS);
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [itemAberto, setItemAberto] = useState(null);
  // Pedido de "Ver no mapa" vindo da ficha; o mapa voa até o endereço e depois limpa o pedido.
  const [focoMapa, setFocoMapa] = useState(null);
  // Últimas opções de filtro e último resumo recebidos: continuam na tela enquanto uma nova
  // consulta carrega, para os seletores não "esvaziarem" (causa do filtro que parecia falhar).
  const ultimasOpcoes = useRef({ vitrine: {}, usuarios: {} });
  const ultimoResumo = useRef(null);
  const modoOpcoes = secaoAtiva === 'usuarios' ? 'usuarios' : 'vitrine';
  if (dados?.filtros) ultimasOpcoes.current[dados.usuarios ? 'usuarios' : 'vitrine'] = dados.filtros;
  if (dados?.resumo) ultimoResumo.current = dados.resumo;

  useEffect(() => {
    const aoMudarHash = async () => {
      const hash = window.location.hash.replace('#', '');
      if (hash.startsWith('detalhe/')) {
        const [, fonte, tipo, idCodificado] = hash.split('/');
        const id = decodeURIComponent(idCodificado || '');
        setSecaoAtiva(tipo === 'equipamento' ? 'equipamentos' : 'laboratorios');
        if (Obs.demo?.carregar) {
          const catalogo = await Obs.demo.carregar();
          setItemAberto(catalogo.find((item) => item.fonte === fonte && item.tipo === tipo && String(item.id_origem) === id) || null);
        }
      } else {
        setItemAberto(null);
        setDados(null);
        setSecaoAtiva(secaoDoHash());
      }
    };
    window.addEventListener('hashchange', aoMudarHash);
    aoMudarHash();
    return () => window.removeEventListener('hashchange', aoMudarHash);
  }, []);

  useEffect(() => {
    let cancelado = false;
    const tipo = secaoAtiva === 'laboratorios' ? 'laboratorio' : secaoAtiva === 'equipamentos' ? 'equipamento' : 'todos';
    const atraso = window.setTimeout(() => {
      setCarregando(true);
      setErro(null);
      const endpoint = secaoAtiva === 'usuarios' ? '/api/usuarios' : '/api/vitrine';
      Obs.api.obter(endpoint, paramsDaVitrine(filtros, tipo))
        .then((resultado) => { if (!cancelado) setDados(resultado); })
        .catch((e) => { if (!cancelado) setErro(e.message); })
        .finally(() => { if (!cancelado) setCarregando(false); });
    }, filtros.q ? 220 : 0);
    return () => { cancelado = true; window.clearTimeout(atraso); };
  }, [filtros, secaoAtiva]);

  function selecionarSecao(chave) {
    setItemAberto(null);
    setDados(null);
    setFiltros((atuais) => chave === 'usuarios'
      ? { ...FILTROS_VITRINE_VAZIOS, fonte: atuais.fonte, instituicao: atuais.instituicao, q: atuais.q }
      : { ...atuais, status: chave === 'equipamentos' ? atuais.status : '', papel: '' });
    window.location.hash = chave;
    setSecaoAtiva(chave);
  }

  function abrirItem(item) {
    setItemAberto(item);
    window.history.pushState({}, '', `#detalhe/${item.fonte}/${item.tipo}/${encodeURIComponent(item.id_origem)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function voltarDoDetalhe() {
    setItemAberto(null);
    window.location.hash = secaoAtiva;
  }

  function selecionarInstituicao(sigla) {
    setFiltros({ ...filtros, instituicao: sigla });
    selecionarSecao('laboratorios');
  }

  function selecionarAreaDaInstituicao(sigla, tema) {
    setFiltros((atuais) => ({ ...atuais, instituicao: sigla, tema, status: '', laboratorio: '', laboratorioNome: '' }));
    setItemAberto(null);
    window.location.hash = 'laboratorios';
    setSecaoAtiva('laboratorios');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Os balões do mapa só conhecem o id do laboratório; a ficha completa vem do catálogo.
  async function abrirItemPorId(id) {
    const catalogo = await Obs.demo.carregar();
    const item = catalogo.find((i) => i.id === id);
    if (item) abrirItem(item);
  }

  function verNoMapa(item) {
    const labId = item.tipo === 'laboratorio' ? item.id : `${item.fonte}:lab:${item.laboratorio_id}`;
    setFocoMapa({ latitude: item.latitude, longitude: item.longitude, coordenada_exata: item.coordenada_exata,
      municipio_id: item.municipio_id, labId });
    setItemAberto(null);
    setDados(null);
    window.location.hash = 'mapa';
    setSecaoAtiva('mapa');
  }

  function abrirMunicipio(nome, secao) {
    setFiltros((atuais) => ({ ...atuais, cidade: nome, ...(secao === 'laboratorios' ? { status: '' } : {}) }));
    selecionarSecao(secao);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Aplica os filtros de um nível da árvore (território, município, instituição) e abre os laboratórios.
  function filtrarPorNivel(filtrosDoNivel) {
    setFiltros((atuais) => ({ ...atuais, territorio: '', territorioNome: '', cidade: '', instituicao: '',
      laboratorio: '', laboratorioNome: '', status: '', ...filtrosDoNivel }));
    setItemAberto(null);
    setDados(null);
    window.location.hash = 'laboratorios';
    setSecaoAtiva('laboratorios');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function navegarPelaTrilha(passo, item) {
    if (!passo.laboratorio) return filtrarPorNivel(passo.filtros);
    const catalogo = await Obs.demo.carregar();
    const lab = catalogo.find((i) => i.tipo === 'laboratorio' && i.fonte === item.fonte && String(i.laboratorio_id) === String(item.laboratorio_id));
    if (lab) abrirItem(lab);
  }

  function abrirEquipamentosDoLaboratorio(item) {
    setFiltros({ ...FILTROS_VITRINE_VAZIOS, fonte: item.fonte, instituicao: item.instituicao,
      laboratorio: String(item.id_origem), laboratorioNome: item.nome });
    setItemAberto(null);
    window.location.hash = 'equipamentos';
    setSecaoAtiva('equipamentos');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function abrirLaboratorioDoUsuario(lab) {
    setFiltros({ ...FILTROS_VITRINE_VAZIOS, fonte: lab.fonte, instituicao: lab.instituicao,
      laboratorio: String(lab.id), laboratorioNome: lab.nome });
    setItemAberto(null);
    setDados(null);
    window.location.hash = 'laboratorios';
    setSecaoAtiva('laboratorios');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const secaoAtual = SECOES.find((s) => s.chave === secaoAtiva);
  return (
    <div className="flex min-h-screen flex-col">
      <FundoFluxos />
      <Header />
      <BarraCarregamento ativo={carregando} />
      <div className="mx-auto flex w-full max-w-[96rem] flex-1">
        <MenuLateral secoes={SECOES} ativa={secaoAtiva} aoSelecionar={selecionarSecao} />
        <div className="min-w-0 flex-1 px-4 pb-12 pt-4 md:px-8">
          <nav aria-label="Você está em" className="mb-4 flex min-w-0 items-center gap-2 whitespace-nowrap text-sm text-neutral-500">
            <a href={(VIP_CONFIG.observatorioBase || '').replace(/\/simcc\/?$/, '/') || '/'} className="hidden hover:text-neutral-900 sm:inline">Observatório</a>
            <span aria-hidden="true" className="hidden sm:inline">›</span>
            <button type="button" onClick={() => selecionarSecao('laboratorios')} className="shrink-0 hover:text-neutral-900">Vitrine</button>
            <span aria-hidden="true">›</span>
            <span className="truncate font-medium text-neutral-900">{itemAberto ? itemAberto.nome : secaoAtual?.rotulo}</span>
          </nav>
          <MenuCompacto secoes={SECOES} ativa={secaoAtiva} aoSelecionar={selecionarSecao} />
          {carregando && !ultimoResumo.current && !erro && <AvisoPrimeiraCarga />}
          <div className="relative mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-[#30206d] via-[#57269b] to-[#0b7f8c] p-6 text-white shadow-lg sm:p-8">
            <FundoFluxos variante="destaque" />
            <div className="relative">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-purple-100">Conhecimento · infraestrutura · cooperação</p>
              <h2 className="mt-3 max-w-3xl text-2xl font-bold sm:text-4xl">Conheça a infraestrutura que impulsiona a ciência na Bahia</h2>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-purple-50 sm:text-base">Uma porta de entrada para descobrir laboratórios, equipamentos e competências, comparar VIP e PNIPE e encontrar oportunidades de uso compartilhado.</p>
            </div>
          </div>

        {itemAberto ? <PainelDetalhe item={itemAberto} aoVoltar={voltarDoDetalhe} aoVerEquipamentos={abrirEquipamentosDoLaboratorio} aoNavegarHierarquia={navegarPelaTrilha} aoVerNoMapa={verNoMapa} /> : <>
          <FiltroVitrine filtros={filtros} opcoes={dados?.filtros || ultimasOpcoes.current[modoOpcoes]} aoMudar={setFiltros} mostrarSituacao={secaoAtiva === 'equipamentos'} modoUsuarios={secaoAtiva === 'usuarios'} />
          {secaoAtiva !== 'usuarios' && <div className="mt-6"><BlocosResumo resumo={dados?.resumo || ultimoResumo.current} ativa={secaoAtiva} carregando={carregando} aoSelecionar={selecionarSecao} /></div>}
          <div className="mt-6 min-w-0">
            <main className="min-w-0">
              {erro && <EstadoVazio titulo="Não foi possível consultar a vitrine." descricao={erro} />}
              {!erro && secaoAtiva === 'laboratorios' && <SecaoVitrine dados={dados?.itens ? dados : null} carregando={carregando} aoAbrir={abrirItem} tipo="laboratorio" />}
              {!erro && secaoAtiva === 'equipamentos' && <SecaoVitrine dados={dados?.itens ? dados : null} carregando={carregando} aoAbrir={abrirItem} tipo="equipamento" />}
              {!erro && secaoAtiva === 'instituicoes' && <SecaoInstituicoes dados={dados?.instituicoes ? dados : null} carregando={carregando} aoSelecionar={selecionarInstituicao} aoSelecionarArea={selecionarAreaDaInstituicao} />}
              {!erro && secaoAtiva === 'territorio' && <SecaoArvore dados={dados?.kpi ? dados : null} carregando={carregando} aoAbrirItem={abrirItem} aoFiltrar={filtrarPorNivel} />}
              {!erro && secaoAtiva === 'mapa' && (dados?.municipios ? <MapaVitrine pontos={dados.pontos || []} municipios={dados.municipios || []} arvore={dados.arvore} semLocalizacao={dados.semLocalizacao}
                foco={focoMapa} aoFocoAplicado={() => setFocoMapa(null)} aoAbrirMunicipio={abrirMunicipio} aoAbrirItem={abrirItem}
                aoAbrirItemPorId={abrirItemPorId} aoFiltrar={filtrarPorNivel} /> : <p className="text-sm text-slate-500">Carregando mapa…</p>)}
              {!erro && secaoAtiva === 'usuarios' && <SecaoUsuarios dados={dados?.usuarios ? dados : null} carregando={carregando} aoAbrirLaboratorio={abrirLaboratorioDoUsuario} />}
            </main>
          </div>
        </>}
        </div>
      </div>
      <Footer />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
