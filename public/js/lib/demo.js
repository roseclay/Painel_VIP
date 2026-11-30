// Catálogo estático usado no GitHub Pages. Ele combina os recortes públicos do VIP e
// do PNIPE no navegador; nenhuma credencial ou dado privado do backup é publicado.
window.Obs = window.Obs || {};

Obs.demo = (function () {
  // Grandes áreas apresentadas no mesmo vocabulário do painel da SNCT.
  // A classificação é derivada dos textos de área, técnica e descrição
  // porque VIP e PNIPE não usam uma taxonomia única neste campo.
  // As expressões são aplicadas ao texto sem acentos e em minúsculas, sempre no início de palavra
  // (\b), para que "parte" não conte como Artes nem "biotecnologia" como Engenharias.
  const temas = [
    ['agrarias', 'Ciências Agrárias', /\b(agrar|agro|agric|solos?\b|animal|animais|veterin|aliment|pesca|aquic|zootec|fitopatol|entomolog)/],
    ['biologicas', 'Ciências Biológicas', /\b(biolog|biodivers|ecolog|botanic|zoolog|fauna|flora|genetic|genomic|microbiol|biotec|bioquimic|citogenet|parasitol|bioinformat)/],
    ['saude', 'Ciências da Saúde', /\b(saude|medic|farmac|odont|enferm|epidemi|imun|fisiolog|nutri|clinic|patolog|periodont)/],
    ['exatas', 'Ciências Exatas e da Terra', /\b(quimic|fisica|matemat|geolog|geofisic|geocienc|oceano|meteor|estatist|astron|computacao)/],
    ['humanas', 'Ciências Humanas', /\b(human|educa|histor|filosof|sociolog|antropolog|psicolog|geograf|arqueolog)/],
    ['sociais', 'Ciências Sociais Aplicadas', /\b(direito|econom|administra|comunica|arquitet|urban|planejamento|turismo|arquivolog|museolog|ciencia da informacao)/],
    ['engenharias', 'Engenharias', /\b(engenh|tecnolog|robot|automa|materiais|industr|constru|concreto|energia|bioenerg|solar|eolic|petroleo|gas\b|nanotec)/],
    ['letras_artes', 'Linguística, Letras e Artes', /\b(linguist|letras|literat|artes?\b|music|musicolog|etnomusic|design|danca|teatro|cinema)/],
    ['multidisciplinar', 'Multidisciplinar', /\b(multidisciplin|interdisciplin|sustentab|ambient)/],
  ];
  let cache;
  let cacheUsuarios;
  const normalizar = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  // Separa áreas por ; | quebra de linha e também por vírgula fora de parênteses
  // ("Ciências Biológicas, Agronomia, Medicina" vira três áreas).
  function dividir(texto) {
    const partes = [];
    let atual = '';
    let profundidade = 0;
    for (const c of String(texto || '')) {
      if (c === '(') profundidade += 1;
      if (c === ')') profundidade = Math.max(0, profundidade - 1);
      if (/[;\n|]/.test(c) || (c === ',' && profundidade === 0)) { partes.push(atual); atual = ''; } else atual += c;
    }
    partes.push(atual);
    return partes;
  }
  const lista = (s) => {
    const vistos = new Set();
    return dividir(s).map((v) => v.trim().replace(/[.,;:\s]+$/, '')).filter((v) => {
      const chave = normalizar(v);
      if (v.length <= 2 || vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    });
  };
  const textoBusca = (i) => [i.nome, i.sigla, i.instituicao, i.instituicao_nome, i.cidade, i.descricao,
    i.areas, i.tecnicas, i.modelo, i.marca, i.laboratorio, i.contato, i.denominacoes].filter(Boolean).join(' ');
  // Só os campos científicos entram na classificação (nunca instituição, cidade ou contato).
  const textoTema = (i) => normalizar([i.nome, i.descricao, i.areas, i.tecnicas, i.laboratorio, i.denominacoes, i.palavras_chave]
    .filter(Boolean).join(' '));
  // Um item pode servir a várias grandes áreas; todas as que casam são guardadas.
  const temasDoItem = (item) => {
    const texto = textoTema(item);
    const achados = temas.filter(([, , re]) => re.test(texto)).map(([chave]) => chave);
    return achados.length ? achados : ['outros'];
  };
  const status = (valor) => valor === false || /^(i|inativo|false|0)$/i.test(String(valor || '')) ? 'I' : 'A';
  const arquivoDados = (caminho) => `${caminho}?v=${encodeURIComponent(VIP_CONFIG.versaoDados || '1')}`;

  const palavrasLigacao = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
  function tokensDoNome(nome) {
    return normalizar(nome).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)
      .filter((token) => token && !palavrasLigacao.has(token));
  }

  function pontuacaoNome(origem, candidato) {
    const a = tokensDoNome(origem);
    const b = tokensDoNome(candidato);
    if (!a.length || !b.length) return 0;
    const usados = new Set();
    let correspondencias = 0;
    for (const token of a) {
      const indice = b.findIndex((outro, i) => !usados.has(i) && (
        token === outro || (token.length === 1 && outro[0] === token) || (outro.length === 1 && token[0] === outro)
      ));
      if (indice >= 0) {
        usados.add(indice);
        correspondencias += 1;
      }
    }
    const primeiroCompativel = a[0] === b[0] || (a[0][0] === b[0][0] && Math.min(a[0].length, b[0].length) <= 2);
    const ultimoCompativel = a[a.length - 1] === b[b.length - 1];
    if (!primeiroCompativel || !ultimoCompativel || correspondencias < 2) return 0;
    return 0.55 * (correspondencias / Math.max(a.length, b.length))
      + 0.45 * (correspondencias / Math.min(a.length, b.length));
  }

  function perfilDoContato(item, pesquisadores) {
    const nome = normalizar(item.contato);
    if (!nome) return item;
    let pesquisador = pesquisadores.porNome.get(nome);
    if (!pesquisador) {
      const candidatos = pesquisadores.lista
        .filter((p) => !item.instituicao || p.instituicao === item.instituicao)
        .map((p) => ({ pesquisador: p, pontos: pontuacaoNome(item.contato, p.nome) }))
        .sort((a, b) => b.pontos - a.pontos);
      const melhor = candidatos[0];
      const segundo = candidatos[1];
      // Aceita somente correspondência forte, exclusiva e dentro da mesma instituição.
      if (melhor?.pontos >= 0.75 && (!segundo || melhor.pontos - segundo.pontos >= 0.08)) {
        pesquisador = melhor.pesquisador;
      }
    }
    if (!pesquisador) return item;
    return { ...item, pesquisador_id: pesquisador.id, pesquisador_lattes_id: pesquisador.lattes_id, pesquisador_nome: pesquisador.nome,
      pesquisador_foto: pesquisador.foto, pesquisador_instituicao: pesquisador.instituicao };
  }

  function preparar(item, pesquisadores) {
    const temasItem = temasDoItem(item);
    const pronto = {
      ...item,
      temas: temasItem,
      tema: temasItem[0],
      status: status(item.status ?? item.ativo),
      areas_lista: lista(item.areas),
      tecnicas_lista: lista(item.tecnicas),
    };
    return perfilDoContato(pronto, pesquisadores);
  }

  async function carregar() {
    if (cache) return cache;
    const [pnipeResposta, vipResposta, pesquisadoresResposta, municipiosResposta] = await Promise.all([
      fetch(arquivoDados('dados/pnipe.json')), fetch(arquivoDados('dados/vip.json')), fetch(arquivoDados('dados/pesquisadores.json')).catch(() => null),
      fetch(arquivoDados('dados/municipios.json')).catch(() => null),
    ]);
    if (!pnipeResposta.ok) throw new Error('Não foi possível carregar os dados do PNIPE.');
    if (!vipResposta.ok) throw new Error('Não foi possível carregar os dados do VIP.');
    const [pnipe, vip, pesquisadoresLista, municipiosDoc] = await Promise.all([
      pnipeResposta.json(), vipResposta.json(),
      pesquisadoresResposta?.ok ? pesquisadoresResposta.json() : Promise.resolve([]),
      municipiosResposta?.ok ? municipiosResposta.json() : Promise.resolve(null),
    ]);
    const municipios = new Map((municipiosDoc?.municipios || []).map((m) => [chaveMunicipio(m.nome), m]));
    const pesquisadores = {
      lista: pesquisadoresLista || [],
      porNome: new Map((pesquisadoresLista || []).map((p) => [normalizar(p.nome), p])),
    };
    const labsPnipe = new Map(pnipe.laboratorios.map((l) => [String(l.id), l]));
    const contagemEquip = new Map();
    pnipe.equipamentos.forEach((e) => contagemEquip.set(String(e.lab), (contagemEquip.get(String(e.lab)) || 0) + 1));

    const laboratoriosPnipe = pnipe.laboratorios.map((l) => preparar({
      id: `pnipe:lab:${l.id}`, id_origem: String(l.id), fonte: 'pnipe', tipo: 'laboratorio', status: 'A',
      laboratorio_id: String(l.id),
      nome: l.nome, sigla: l.sigla, instituicao: l.sigla_instituicao, instituicao_nome: l.instituicao_nome,
      cidade: l.cidade, estado: l.estado, descricao: l.descricao, areas: l.areas, tecnicas: l.tecnicas,
      compartilhado: l.compartilhado, compartilhamento: l.compartilhamento,
      latitude: l.latitude, longitude: l.longitude, imagem: l.imagem, url: l.url,
      endereco: [l.logradouro, l.numero, l.complemento, l.bairro, l.cep].filter(Boolean).join(', '),
      contato: l.contato, telefone: l.telefone, email: l.email, website: l.website,
      equipamentos: contagemEquip.get(String(l.id)) || 0,
    }, pesquisadores));

    const equipamentosPnipe = pnipe.equipamentos.map((e) => {
      const lab = labsPnipe.get(String(e.lab)) || {};
      return preparar({
        id: `pnipe:equip:${e.id}`, id_origem: String(e.id), fonte: 'pnipe', tipo: 'equipamento',
        nome: e.nome, sigla: e.sigla, instituicao: e.sigla_instituicao, instituicao_nome: lab.instituicao_nome,
        cidade: e.cidade || lab.cidade, estado: e.estado || lab.estado, descricao: e.descricao,
        areas: e.areas || lab.areas, tecnicas: e.tecnicas || lab.tecnicas,
        marca: e.marca, modelo: e.modelo, ano: e.ano, ativo: e.ativo, status: e.ativo,
        multiusuario: e.multiusuario, compartilhado: e.compartilhado, compartilhamento: e.compartilhamento,
        laboratorio: e.laboratorio_nome || lab.nome, laboratorio_id: String(e.lab),
        latitude: lab.latitude, longitude: lab.longitude, imagem: e.imagem, url: e.url,
        contato: e.contato || lab.contato, telefone: e.telefone || lab.telefone,
        email: e.email || lab.email, website: e.website || lab.website,
        denominacoes: e.denominacoes, parametros: e.parametros,
      }, pesquisadores);
    });

    const laboratoriosVip = vip.laboratorios.map((l) => preparar({
      ...l, id: `vip:lab:${l.id}`, id_origem: String(l.id), laboratorio_id: String(l.id), fonte: 'vip', tipo: 'laboratorio',
    }, pesquisadores));
    // Como no PNIPE, o equipamento sem áreas/técnicas próprias herda as do seu laboratório.
    const labsVip = new Map(vip.laboratorios.map((l) => [String(l.id), l]));
    const equipamentosVip = vip.equipamentos.map((e) => {
      const lab = labsVip.get(String(e.laboratorio_id)) || {};
      return preparar({
        ...e, id: `vip:equip:${e.id}`, id_origem: String(e.id), fonte: 'vip', tipo: 'equipamento',
        areas: e.areas || lab.areas, tecnicas: e.tecnicas || lab.tecnicas,
      }, pesquisadores);
    });
    cache = [...laboratoriosVip, ...equipamentosVip, ...laboratoriosPnipe, ...equipamentosPnipe]
      .map((item) => localizar(item, municipios));
    return cache;
  }

  // Nomes de cidade chegam com grafias variadas ("FEIRA DE SANTANA", "Bahia - Salvador");
  // a chave abaixo os liga ao município do IBGE e ao território de identidade.
  function chaveMunicipio(nome) {
    return normalizar(nome).replace(/^bahia\s*-\s*/, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Só consideramos exata a coordenada que cai dentro do retângulo do próprio município
  // (com folga de ~3 km). Há registros em (0, 0), em São Paulo, em Manaus etc.: esses não
  // são colocados no mapa como se fossem a localização real.
  function coordenadaNoMunicipio(item, municipio) {
    const lat = Number(item.latitude);
    const lon = Number(item.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0) || !municipio?.caixa) return false;
    const [oeste, sul, leste, norte] = municipio.caixa;
    const folga = 0.03;
    return lon >= oeste - folga && lon <= leste + folga && lat >= sul - folga && lat <= norte + folga;
  }

  function localizar(item, municipios) {
    const municipio = municipios.get(chaveMunicipio(item.cidade));
    if (!municipio) return { ...item, coordenada_exata: false };
    return { ...item, cidade: municipio.nome, municipio_id: municipio.id,
      territorio_id: municipio.territorio_id, territorio: municipio.territorio,
      coordenada_exata: coordenadaNoMunicipio(item, municipio) };
  }

  // Árvore Território de identidade → Município → Instituição → Laboratório → Equipamento.
  // Um laboratório aparece mesmo quando só um equipamento dele atende aos filtros.
  function montarArvore(itens, catalogo) {
    const labsDoCatalogo = new Map(catalogo.filter((i) => i.tipo === 'laboratorio')
      .map((i) => [`${i.fonte}:${i.laboratorio_id}`, i]));
    const raiz = new Map();
    const no = (mapa, chave, criar) => {
      if (!mapa.has(chave)) mapa.set(chave, { ...criar(), laboratorios: 0, equipamentos: 0, filhos: new Map() });
      return mapa.get(chave);
    };
    itens.forEach((item) => {
      const territorio = no(raiz, item.territorio_id || '?', () => ({
        nivel: 'territorio', id: item.territorio_id || '', nome: item.territorio || 'Território não identificado' }));
      const municipio = no(territorio.filhos, item.municipio_id || normalizar(item.cidade) || '?', () => ({
        nivel: 'municipio', id: item.municipio_id || '', nome: item.cidade || 'Município não informado' }));
      const instituicao = no(municipio.filhos, item.instituicao || '?', () => ({
        nivel: 'instituicao', id: item.instituicao || '', nome: item.instituicao || 'Instituição não informada',
        nomeCompleto: item.instituicao_nome || '' }));
      const chaveLab = `${item.fonte}:${item.laboratorio_id || item.id_origem}`;
      const labNovo = !instituicao.filhos.has(chaveLab);
      const lab = no(instituicao.filhos, chaveLab, () => {
        const labItem = item.tipo === 'laboratorio' ? item : labsDoCatalogo.get(chaveLab);
        return { nivel: 'laboratorio', id: chaveLab, nome: labItem?.nome || item.laboratorio || 'Laboratório não informado',
          fonte: item.fonte, item: labItem || null };
      });
      const caminho = [territorio, municipio, instituicao, lab];
      if (labNovo) caminho.forEach((n) => { n.laboratorios += 1; });
      if (item.tipo === 'laboratorio') {
        lab.item = item;
      } else {
        caminho.forEach((n) => { n.equipamentos += 1; });
        lab.filhos.set(item.id, { nivel: 'equipamento', id: item.id, nome: item.nome, item, laboratorios: 0, equipamentos: 1, filhos: new Map() });
      }
    });
    const ordenarPorTamanho = (a, b) => (b.laboratorios + b.equipamentos) - (a.laboratorios + a.equipamentos)
      || a.nome.localeCompare(b.nome, 'pt-BR');
    const ordenarPorNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
    const finalizar = (mapa) => [...mapa.values()].map(({ filhos, ...n }) => ({ ...n, filhos: finalizar(filhos) }))
      .sort((a, b) => (['territorio', 'municipio'].includes(a.nivel) ? ordenarPorTamanho(a, b) : ordenarPorNome(a, b)));
    return finalizar(raiz);
  }

  function opcoesFrequentes(itens, chave, limite = 160) {
    const contagem = new Map();
    itens.forEach((item) => (item[chave] || []).forEach((valor) => {
      const k = normalizar(valor);
      const atual = contagem.get(k) || { valor, total: 0 };
      atual.total++;
      contagem.set(k, atual);
    }));
    return [...contagem.values()].sort((a, b) => b.total - a.total || a.valor.localeCompare(b.valor, 'pt-BR')).slice(0, limite);
  }

  function agregarInstituicoes(itens) {
    const mapa = new Map();
    itens.forEach((item) => {
      if (!item.instituicao) return;
      const atual = mapa.get(item.instituicao) || {
        sigla: item.instituicao, nome: item.instituicao_nome || item.instituicao,
        laboratorios: 0, equipamentos: 0, vip: 0, pnipe: 0, cidades: new Set(), areas: new Map(), grandesAreas: new Map(),
      };
      atual[item.tipo === 'laboratorio' ? 'laboratorios' : 'equipamentos']++;
      atual[item.fonte]++;
      if (item.cidade) atual.cidades.add(item.cidade);
      (item.areas_lista || []).forEach((area) => atual.areas.set(area, (atual.areas.get(area) || 0) + 1));
      // Um laboratório que atende a várias grandes áreas conta em cada uma delas.
      if (item.tipo === 'laboratorio') (item.temas || ['outros']).forEach((valor) => {
        const rotulo = temas.find(([chave]) => chave === valor)?.[1] || 'Outras áreas';
        const grandeArea = atual.grandesAreas.get(valor) || { valor, rotulo, total: 0 };
        grandeArea.total += 1;
        atual.grandesAreas.set(valor, grandeArea);
      });
      mapa.set(item.instituicao, atual);
    });
    return [...mapa.values()].map(({ cidades, areas, grandesAreas, ...item }) => ({
      ...item, cidades: [...cidades].sort(),
      areas: [...areas].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([area]) => area),
      temas: [...grandesAreas.values()].sort((a, b) => b.total - a.total || a.rotulo.localeCompare(b.rotulo, 'pt-BR')),
    })).sort((a, b) => a.sigla.localeCompare(b.sigla, 'pt-BR'));
  }

  async function obterVitrine(params) {
    const fonte = params.get('fonte') || 'todos';
    const tipo = params.get('tipo') || 'todos';
    const instituicao = (params.get('instituicao') || '').toUpperCase();
    const temaSelecionado = params.get('tema') || '';
    const area = normalizar(params.get('area') || '');
    const tecnica = normalizar(params.get('tecnica') || '');
    const situacao = params.get('status') || '';
    const laboratorio = params.get('laboratorio') || '';
    const cidade = normalizar(params.get('cidade') || '');
    const territorio = params.get('territorio') || '';
    const busca = normalizar(params.get('q') || '');
    const limite = Math.min(500, Math.max(24, Number(params.get('limite')) || 180));
    const catalogo = await carregar();
    const baseDaFonte = fonte === 'todos' ? catalogo : catalogo.filter((i) => i.fonte === fonte);
    const instituicoesTodas = agregarInstituicoes(baseDaFonte);
    // `ignorar` deixa um filtro de fora: as opções de "área de atuação" são calculadas com todos os
    // outros filtros aplicados (grande área, painel, instituição...), então só aparecem combinações
    // que existem nos dados; os blocos de quantidades ignoram só o painel (laboratório/equipamento).
    const passa = (item, ignorar = '') => {
      if (ignorar !== 'tipo' && tipo !== 'todos' && item.tipo !== tipo) return false;
      if (instituicao && item.instituicao !== instituicao) return false;
      if (ignorar !== 'tema' && temaSelecionado && !(item.temas || []).includes(temaSelecionado)) return false;
      if (ignorar !== 'area' && area && !item.areas_lista.some((v) => normalizar(v) === area)) return false;
      if (ignorar !== 'tecnica' && tecnica && !item.tecnicas_lista.some((v) => normalizar(v) === tecnica)) return false;
      if (ignorar !== 'tipo' && situacao && item.status !== (situacao === 'inativo' ? 'I' : 'A')) return false;
      if (laboratorio && String(item.laboratorio_id || '') !== laboratorio) return false;
      if (cidade && normalizar(item.cidade) !== cidade) return false;
      if (territorio && item.territorio_id !== territorio) return false;
      return !busca || normalizar(textoBusca(item)).includes(busca);
    };
    let itens = baseDaFonte.filter((item) => passa(item));
    itens.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

    const semPainel = baseDaFonte.filter((item) => passa(item, 'tipo'));
    const contar = (lista, condicao) => lista.reduce((soma, i) => soma + (condicao(i) ? 1 : 0), 0);
    const labsResumo = semPainel.filter((i) => i.tipo === 'laboratorio');
    const equipResumo = semPainel.filter((i) => i.tipo === 'equipamento');
    const resumo = {
      laboratorios: { total: labsResumo.length, vip: contar(labsResumo, (i) => i.fonte === 'vip'), pnipe: contar(labsResumo, (i) => i.fonte === 'pnipe'),
        compartilhados: contar(labsResumo, (i) => i.compartilhado) },
      equipamentos: { total: equipResumo.length, vip: contar(equipResumo, (i) => i.fonte === 'vip'), pnipe: contar(equipResumo, (i) => i.fonte === 'pnipe'),
        ativos: contar(equipResumo, (i) => i.status !== 'I') },
      instituicoes: { total: new Set(semPainel.map((i) => i.instituicao).filter(Boolean)).size,
        vip: new Set(semPainel.filter((i) => i.fonte === 'vip').map((i) => i.instituicao).filter(Boolean)).size,
        pnipe: new Set(semPainel.filter((i) => i.fonte === 'pnipe').map((i) => i.instituicao).filter(Boolean)).size },
      municipios: { total: new Set(semPainel.map((i) => i.municipio_id || i.cidade).filter(Boolean)).size,
        territorios: new Set(semPainel.map((i) => i.territorio_id).filter(Boolean)).size },
    };
    // Contagem da grande área considerando os demais filtros (inclui o painel atual).
    const semTema = baseDaFonte.filter((item) => passa(item, 'tema'));
    const totalPorTema = new Map();
    semTema.forEach((i) => (i.temas || []).forEach((t) => totalPorTema.set(t, (totalPorTema.get(t) || 0) + 1)));

    // Pontos do mapa: um por endereço (coordenada + instituição), com a lista dos laboratórios
    // daquele endereço e quantos equipamentos de cada um passam nos filtros.
    const labsDoCatalogo = new Map(catalogo.filter((i) => i.tipo === 'laboratorio').map((i) => [`${i.fonte}:${i.laboratorio_id}`, i]));
    const pontosPorLocal = new Map();
    let semLocalizacao = 0;
    itens.forEach((item) => {
      if (!item.coordenada_exata) { if (item.tipo === 'laboratorio') semLocalizacao += 1; return; }
      const lat = Number(item.latitude);
      const lon = Number(item.longitude);
      const chave = `${lat.toFixed(5)}:${lon.toFixed(5)}:${item.instituicao}`;
      const ponto = pontosPorLocal.get(chave) || {
        id: chave, instituicao: item.instituicao, instituicao_nome: item.instituicao_nome, cidade: item.cidade,
        municipio_id: item.municipio_id, territorio: item.territorio, endereco: '', latitude: lat, longitude: lon,
        laboratorios: 0, equipamentos: 0, fontes: new Set(), labs: new Map(),
      };
      const chaveLab = `${item.fonte}:${item.laboratorio_id || item.id_origem}`;
      const labItem = item.tipo === 'laboratorio' ? item : labsDoCatalogo.get(chaveLab);
      if (!ponto.labs.has(chaveLab)) {
        ponto.labs.set(chaveLab, { id: labItem?.id || null, nome: labItem?.nome || item.laboratorio || 'Laboratório',
          fonte: item.fonte, local: labItem?.local || '', equipamentos: 0, compartilhado: !!labItem?.compartilhado });
        ponto.laboratorios += 1;
      }
      if (item.tipo === 'equipamento') { ponto.labs.get(chaveLab).equipamentos += 1; ponto.equipamentos += 1; }
      if (!ponto.endereco && labItem?.endereco) ponto.endereco = labItem.endereco;
      ponto.fontes.add(item.fonte);
      pontosPorLocal.set(chave, ponto);
    });
    const pontos = [...pontosPorLocal.values()].map(({ fontes, labs, ...p }) => ({
      ...p, total: p.laboratorios + p.equipamentos, fonte: fontes.size > 1 ? 'ambas' : [...fontes][0],
      labs: [...labs.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    }));
    const municipiosPorNome = new Map();
    itens.forEach((item) => {
      if (!item.cidade) return;
      const chave = normalizar(item.cidade);
      const atual = municipiosPorNome.get(chave) || { cidade: item.cidade, total: 0, laboratorios: 0, equipamentos: 0 };
      atual.total += 1;
      atual[item.tipo === 'laboratorio' ? 'laboratorios' : 'equipamentos'] += 1;
      municipiosPorNome.set(chave, atual);
    });
    const municipios = [...municipiosPorNome.values()];
    const laboratorios = itens.filter((i) => i.tipo === 'laboratorio').length;
    const equipamentos = itens.length - laboratorios;
    return {
      total: itens.length, exibidos: Math.min(limite, itens.length), itens: itens.slice(0, limite), pontos, municipios, semLocalizacao,
      itemPorId: Object.fromEntries(itens.slice(0, limite).map((i) => [i.id, i])),
      instituicoes: agregarInstituicoes(itens),
      arvore: montarArvore(itens, catalogo),
      kpi: { laboratorios, equipamentos, fontes: new Set(itens.map((i) => i.fonte)).size, instituicoes: new Set(itens.map((i) => i.instituicao)).size },
      resumo,
      porFonte: { vip: itens.filter((i) => i.fonte === 'vip').length, pnipe: itens.filter((i) => i.fonte === 'pnipe').length },
      filtros: {
        instituicoes: instituicoesTodas,
        temas: temas.map(([valor, rotulo]) => ({ valor, rotulo })).concat({ valor: 'outros', rotulo: 'Outras áreas' })
          .map((t) => ({ ...t, total: totalPorTema.get(t.valor) || 0 })),
        areas: opcoesFrequentes(baseDaFonte.filter((item) => passa(item, 'area')), 'areas_lista'),
        tecnicas: opcoesFrequentes(baseDaFonte.filter((item) => passa(item, 'tecnica')), 'tecnicas_lista'),
      },
      avisos: [],
    };
  }

  async function carregarUsuarios() {
    if (cacheUsuarios) return cacheUsuarios;
    const resposta = await fetch(arquivoDados('dados/usuarios.json'));
    if (!resposta.ok) throw new Error('Não foi possível carregar os usuários da vitrine.');
    cacheUsuarios = (await resposta.json()).usuarios || [];
    return cacheUsuarios;
  }

  async function obterUsuarios(params) {
    const fonte = params.get('fonte') || 'todos';
    const instituicao = (params.get('instituicao') || '').toUpperCase();
    const papel = params.get('papel') || '';
    const busca = normalizar(params.get('q') || '');
    const limite = Math.min(500, Math.max(24, Number(params.get('limite')) || 240));
    const usuarios = await carregarUsuarios();
    const daFonte = fonte === 'todos' ? usuarios : usuarios.filter((usuario) => String(usuario.fonte).split('+').includes(fonte));
    const instituicoes = new Map();
    daFonte.forEach((usuario) => (usuario.instituicoes || []).forEach((item) => {
      const atual = instituicoes.get(item.sigla) || { sigla: item.sigla, nome: item.nome || item.sigla, usuarios: 0 };
      atual.usuarios += 1;
      instituicoes.set(item.sigla, atual);
    }));
    const filtrados = daFonte.filter((usuario) => {
      if (instituicao && !(usuario.instituicoes || []).some((item) => item.sigla === instituicao)) return false;
      if (papel && usuario.papel !== papel) return false;
      if (!busca) return true;
      const texto = [usuario.nome, ...(usuario.instituicoes || []).flatMap((i) => [i.sigla, i.nome]),
        ...(usuario.laboratorios || []).map((lab) => lab.nome)].filter(Boolean).join(' ');
      return normalizar(texto).includes(busca);
    }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return {
      total: filtrados.length, exibidos: Math.min(limite, filtrados.length), usuarios: filtrados.slice(0, limite),
      filtros: { instituicoes: [...instituicoes.values()].sort((a, b) => a.sigla.localeCompare(b.sigla, 'pt-BR')) },
      kpi: {
        usuarios: filtrados.filter((u) => u.papel === 'usuario').length,
        coordenadores: filtrados.filter((u) => u.papel === 'coordenador').length,
        laboratorios: new Set(filtrados.flatMap((u) => (u.laboratorios || []).map((lab) => `${lab.fonte}:${lab.id}`))).size,
        instituicoes: new Set(filtrados.flatMap((u) => (u.instituicoes || []).map((i) => i.sigla))).size,
      },
    };
  }

  return { obterVitrine, obterUsuarios, carregar };
})();
