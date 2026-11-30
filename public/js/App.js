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

function App() {
  const { useState, useEffect } = React;
  const [secaoAtiva, setSecaoAtiva] = useState(secaoDoHash);
  const [filtros, setFiltros] = useState(FILTROS_VITRINE_VAZIOS);
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [itemAberto, setItemAberto] = useState(null);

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

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <div className="mx-auto w-full max-w-[96rem] flex-1 px-4 py-6 sm:px-6 lg:py-8">
        <div className="mb-6 rounded-2xl bg-gradient-to-br from-[#30206d] via-[#57269b] to-[#0b7f8c] p-6 text-white shadow-lg sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-purple-100">Conhecimento · infraestrutura · cooperação</p>
          <h2 className="mt-3 max-w-3xl text-2xl font-bold sm:text-4xl">Conheça a infraestrutura que impulsiona a ciência na Bahia</h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-purple-50 sm:text-base">Uma porta de entrada para descobrir laboratórios, equipamentos e competências, comparar VIP e PNIPE e encontrar oportunidades de uso compartilhado.</p>
        </div>

        {itemAberto ? <PainelDetalhe item={itemAberto} aoVoltar={voltarDoDetalhe} aoVerEquipamentos={abrirEquipamentosDoLaboratorio} aoNavegarHierarquia={navegarPelaTrilha} /> : <>
          <FiltroVitrine filtros={filtros} opcoes={dados?.filtros || {}} aoMudar={setFiltros} mostrarSituacao={secaoAtiva === 'equipamentos'} modoUsuarios={secaoAtiva === 'usuarios'} />
          <div className="mt-6 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[13.5rem_minmax(0,1fr)]">
            <MenuLateral secoes={SECOES} ativa={secaoAtiva} aoSelecionar={selecionarSecao} />
            <main className="min-w-0">
              {erro && <EstadoVazio titulo="Não foi possível consultar a vitrine." descricao={erro} />}
              {!erro && secaoAtiva === 'laboratorios' && <SecaoVitrine dados={dados?.itens ? dados : null} carregando={carregando} aoAbrir={abrirItem} tipo="laboratorio" />}
              {!erro && secaoAtiva === 'equipamentos' && <SecaoVitrine dados={dados?.itens ? dados : null} carregando={carregando} aoAbrir={abrirItem} tipo="equipamento" />}
              {!erro && secaoAtiva === 'instituicoes' && <SecaoInstituicoes dados={dados?.instituicoes ? dados : null} carregando={carregando} aoSelecionar={selecionarInstituicao} aoSelecionarArea={selecionarAreaDaInstituicao} />}
              {!erro && secaoAtiva === 'territorio' && <SecaoArvore dados={dados?.kpi ? dados : null} carregando={carregando} aoAbrirItem={abrirItem} aoFiltrar={filtrarPorNivel} />}
              {!erro && secaoAtiva === 'mapa' && (dados?.municipios ? <MapaVitrine pontos={dados.pontos || []} municipios={dados.municipios || []} arvore={dados.arvore} aoAbrirMunicipio={abrirMunicipio} aoAbrirItem={abrirItem} aoFiltrar={filtrarPorNivel} /> : <p className="text-sm text-slate-500">Carregando mapa…</p>)}
              {!erro && secaoAtiva === 'usuarios' && <SecaoUsuarios dados={dados?.usuarios ? dados : null} carregando={carregando} aoAbrirLaboratorio={abrirLaboratorioDoUsuario} />}
            </main>
          </div>
        </>}
      </div>
      <Footer />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
