// Mapa navegável da infraestrutura (Leaflet): zoom com a roda do mouse, como no Google Maps,
// do estado inteiro até a rua do laboratório. Camadas:
//  1. Base: mapa de ruas e lugares (OpenStreetMap) ou satélite (Esri).
//  2. Municípios coloridos pela quantidade de registros; a cor esmaece conforme o zoom
//     aumenta, para deixar ruas e bairros visíveis.
//  3. Pontos: um por endereço, com a lista dos laboratórios daquele endereço. Pontos próximos
//     se agrupam quando o mapa está afastado. Só entram coordenadas que caem dentro do próprio
//     município (há registros do PNIPE em (0,0), São Paulo etc.).
const LIMITES_BAHIA = [[-18.35, -46.62], [-8.53, -37.34]];

// (O mapa claro da CARTO passou a exigir chave de acesso; por isso o padrão é o OpenStreetMap.)
const CAMADAS_BASE = {
  mapa: {
    rotulo: 'Mapa', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    opcoes: { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">Colaboradores do OpenStreetMap</a>' },
  },
  satelite: {
    rotulo: 'Satélite', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    opcoes: { maxZoom: 19, attribution: 'Imagens &copy; Esri, Maxar, Earthstar Geographics' },
  },
};

const COR_FONTE = { vip: '#57269b', pnipe: '#0b7f8c', ambas: '#3b2a8c' };

const escaparHtml = (texto) => String(texto ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const normalizarNome = (valor) => String(valor || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

function iconePonto(ponto) {
  const tamanho = Math.round(26 + Math.min(18, Math.log2(ponto.laboratorios + 1) * 5));
  const cor = COR_FONTE[ponto.fonte] || COR_FONTE.ambas;
  return L.divIcon({
    className: 'vip-marcador',
    html: `<span style="width:${tamanho}px;height:${tamanho}px;background:${cor}">${ponto.laboratorios}</span>`,
    iconSize: [tamanho, tamanho], iconAnchor: [tamanho / 2, tamanho / 2], popupAnchor: [0, -tamanho / 2],
  });
}

function iconeGrupo(grupo) {
  const labs = grupo.getAllChildMarkers().reduce((soma, m) => soma + (m.options.laboratorios || 0), 0);
  const tamanho = Math.round(34 + Math.min(26, Math.log2(labs + 1) * 4));
  return L.divIcon({
    className: 'vip-grupo',
    html: `<span style="width:${tamanho}px;height:${tamanho}px"><b>${labs}</b></span>`,
    iconSize: [tamanho, tamanho],
  });
}

// Conteúdo do balão de um endereço: laboratórios agrupados por prédio quando houver essa informação.
function htmlDoPonto(ponto, destaqueId = null) {
  const porLocal = new Map();
  ponto.labs.forEach((lab) => {
    const local = lab.local || '';
    if (!porLocal.has(local)) porLocal.set(local, []);
    porLocal.get(local).push(lab);
  });
  const grupos = [...porLocal.entries()].sort((a, b) => b[1].length - a[1].length);
  const linhas = grupos.map(([local, labs]) => `
    ${local && grupos.length > 1 ? `<p class="vip-popup-local">${escaparHtml(local)} · ${labs.length}</p>` : ''}
    <ul>${labs.map((lab) => `<li${destaqueId && lab.id === destaqueId ? ' class="vip-popup-destaque"' : ''}>
      <span class="vip-popup-fonte vip-popup-${lab.fonte}">${lab.fonte === 'pnipe' ? 'PNIPE' : 'VIP'}</span>
      <span class="vip-popup-nome">${escaparHtml(lab.nome)}${lab.equipamentos ? `<small>${lab.equipamentos} equip.</small>` : ''}</span>
      ${lab.id ? `<button type="button" data-abrir="${escaparHtml(lab.id)}">Ficha →</button>` : ''}
    </li>`).join('')}</ul>`).join('');
  return `<div class="vip-popup">
    <p class="vip-popup-inst">${escaparHtml(ponto.instituicao)} · ${escaparHtml(ponto.cidade)}</p>
    ${ponto.endereco ? `<p class="vip-popup-end">${escaparHtml(ponto.endereco)}</p>` : ''}
    <p class="vip-popup-total"><b>${ponto.laboratorios}</b> ${ponto.laboratorios === 1 ? 'laboratório' : 'laboratórios'} · <b>${ponto.equipamentos}</b> equipamentos</p>
    <div class="vip-popup-lista">${linhas}</div>
    <a class="vip-popup-rota" href="https://www.google.com/maps/search/?api=1&query=${ponto.latitude},${ponto.longitude}" target="_blank" rel="noopener noreferrer">Abrir no Google Maps ↗</a>
  </div>`;
}

function MapaVitrine({ pontos, municipios: resumoMunicipios, arvore, semLocalizacao = 0, foco, aoFocoAplicado,
  aoAbrirMunicipio, aoAbrirItem, aoAbrirItemPorId, aoFiltrar }) {
  const { useEffect, useMemo, useRef, useState } = React;
  const [geojson, setGeojson] = useState(null);
  const [erro, setErro] = useState(null);
  const [municipioSelecionado, setMunicipioSelecionado] = useState(null);
  const [municipioEmFoco, setMunicipioEmFoco] = useState(null);
  const [base, setBase] = useState('mapa');
  const [telaCheia, setTelaCheia] = useState(false);
  const [zoom, setZoom] = useState(6);
  const [mostrarMunicipios, setMostrarMunicipios] = useState(true);
  const refContainer = useRef(null);
  const refMapa = useRef(null);
  const refBase = useRef(null);
  const refMunicipios = useRef(null);
  const refCamadasMunicipio = useRef(new Map());
  const refGrupos = useRef(null);
  const refMarcadores = useRef(new Map());
  const refSelecionado = useRef(null);
  const refAtivo = useRef(null);
  const refAbrirPorId = useRef(aoAbrirItemPorId);
  refAbrirPorId.current = aoAbrirItemPorId;
  const bibliotecaOk = typeof window.L !== 'undefined' && typeof window.L.markerClusterGroup === 'function';

  useEffect(() => {
    let cancelado = false;
    fetch('dados/territorio_relacionado.json')
      .then((resposta) => {
        if (!resposta.ok) throw new Error(`Falha ao carregar o mapa (HTTP ${resposta.status})`);
        return resposta.json();
      })
      .then((dados) => { if (!cancelado) setGeojson(dados); })
      .catch((e) => { if (!cancelado) setErro(e?.message || String(e)); });
    return () => { cancelado = true; };
  }, []);

  // Contagem por município (nome já padronizado pelo IBGE em demo.js).
  const contagens = useMemo(() => {
    const porNome = new Map();
    (resumoMunicipios || []).forEach((m) => {
      const chave = normalizarNome(m.cidade);
      const atual = porNome.get(chave) || { total: 0, laboratorios: 0, equipamentos: 0 };
      atual.total += m.total || 0; atual.laboratorios += m.laboratorios || 0; atual.equipamentos += m.equipamentos || 0;
      porNome.set(chave, atual);
    });
    return porNome;
  }, [resumoMunicipios]);
  const maximo = useMemo(() => Math.max(1, ...[...contagens.values()].map((c) => c.total)), [contagens]);

  const municipios = useMemo(() => (geojson?.features || []).map((f) => ({
    id: String(f.properties.id), nome: f.properties.name, territorio: f.properties.territorio_identidade,
    ...(contagens.get(normalizarNome(f.properties.name)) || { total: 0, laboratorios: 0, equipamentos: 0 }),
  })), [geojson, contagens]);
  const porId = useMemo(() => new Map(municipios.map((m) => [m.id, m])), [municipios]);
  const comLaboratorios = useMemo(() => municipios.filter((m) => m.laboratorios > 0)
    .sort((a, b) => b.laboratorios - a.laboratorios || a.nome.localeCompare(b.nome, 'pt-BR')), [municipios]);

  function corMunicipio(total) {
    if (!total) return '#cbd5e1';
    const t = 0.25 + 0.75 * Math.sqrt(total / maximo);
    const inicio = [233, 213, 255];
    const fim = [76, 29, 149];
    return `rgb(${inicio.map((v, i) => Math.round(v + (fim[i] - v) * t)).join(',')})`;
  }

  // Estilo de cada município: a cor some aos poucos com o zoom para revelar ruas e bairros.
  function estiloMunicipio(feature) {
    const m = porId.get(String(feature.properties.id)) || { total: 0 };
    const z = refMapa.current?.getZoom() ?? 6;
    const selecionado = refSelecionado.current?.id === m.id;
    const ativo = refAtivo.current;
    const mesmoTerritorio = ativo && !selecionado && m.territorio === ativo.territorio;
    const preenchimento = !mostrarMunicipios ? 0 : z <= 7 ? 0.55 : z <= 9 ? 0.32 : z <= 11 ? 0.14 : 0.05;
    return {
      color: selecionado ? '#30206d' : mesmoTerritorio ? '#0b7f8c' : '#ffffff',
      weight: selecionado ? 3 : mesmoTerritorio ? 1.6 : z <= 8 ? 0.6 : 1,
      dashArray: mesmoTerritorio ? '4 3' : null,
      fillColor: corMunicipio(m.total),
      fillOpacity: m.total ? preenchimento : preenchimento * 0.4,
      opacity: !mostrarMunicipios && !selecionado ? 0 : 1,
    };
  }
  // Os eventos do Leaflet guardam a função da época em que foram criados; por isso passam pela ref.
  const refEstilo = useRef(estiloMunicipio);
  refEstilo.current = estiloMunicipio;
  const restilizar = () => refMunicipios.current?.setStyle((f) => refEstilo.current(f));

  // Cria o mapa uma única vez.
  useEffect(() => {
    if (!bibliotecaOk || !refContainer.current || refMapa.current) return undefined;
    const mapa = L.map(refContainer.current, {
      zoomControl: false, scrollWheelZoom: true, zoomSnap: 0.5, wheelPxPerZoomLevel: 90,
      minZoom: 5, maxZoom: 19, maxBounds: L.latLngBounds(LIMITES_BAHIA).pad(0.6), maxBoundsViscosity: 0.8,
      attributionControl: true,
    });
    mapa.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    L.control.zoom({ position: 'topright', zoomInTitle: 'Aproximar', zoomOutTitle: 'Afastar' }).addTo(mapa);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(mapa);
    mapa.fitBounds(LIMITES_BAHIA, { padding: [10, 10] });
    mapa.on('zoomend', () => setZoom(mapa.getZoom()));
    // Botões "Ficha →" dentro dos balões (o balão é HTML do Leaflet, fora do React).
    mapa.on('popupopen', (e) => {
      const elemento = e.popup.getElement();
      elemento?.querySelectorAll('[data-abrir]').forEach((botao) => {
        botao.addEventListener('click', () => refAbrirPorId.current?.(botao.getAttribute('data-abrir')));
      });
      // Quando se chega pela ficha, o laboratório procurado fica destacado e visível na lista.
      const destaque = elemento?.querySelector('.vip-popup-destaque');
      const lista = elemento?.querySelector('.vip-popup-lista');
      if (destaque && lista) lista.scrollTop = Math.max(0, destaque.offsetTop - 40);
    });
    refMapa.current = mapa;
    setZoom(mapa.getZoom());
    const observador = new ResizeObserver(() => mapa.invalidateSize());
    observador.observe(refContainer.current);
    return () => { observador.disconnect(); mapa.remove(); refMapa.current = null; };
  }, [bibliotecaOk]);

  // Camada de fundo.
  useEffect(() => {
    const mapa = refMapa.current;
    if (!mapa) return;
    if (refBase.current) mapa.removeLayer(refBase.current);
    const camada = CAMADAS_BASE[base];
    refBase.current = L.tileLayer(camada.url, camada.opcoes).addTo(mapa);
    refBase.current.bringToBack();
  }, [base, bibliotecaOk]);

  // Municípios.
  useEffect(() => {
    const mapa = refMapa.current;
    if (!mapa || !geojson) return;
    if (refMunicipios.current) mapa.removeLayer(refMunicipios.current);
    refCamadasMunicipio.current = new Map();
    refMunicipios.current = L.geoJSON(geojson, {
      style: (f) => refEstilo.current(f),
      onEachFeature: (feature, camada) => {
        const m = porId.get(String(feature.properties.id));
        refCamadasMunicipio.current.set(String(feature.properties.id), camada);
        camada.on({
          mouseover: () => { refAtivo.current = m; setMunicipioEmFoco(m); restilizar(); },
          mouseout: () => { refAtivo.current = refSelecionado.current; setMunicipioEmFoco(null); restilizar(); },
          click: () => selecionarMunicipio(m, false),
        });
      },
    }).addTo(mapa);
    refMunicipios.current.bringToBack();
    refBase.current?.bringToBack();
  }, [geojson, porId, bibliotecaOk]);

  // Reestiliza ao mudar zoom, seleção ou a opção de colorir.
  useEffect(() => { restilizar(); }, [zoom, municipioSelecionado, mostrarMunicipios, maximo]);

  // Pontos com os laboratórios.
  useEffect(() => {
    const mapa = refMapa.current;
    if (!mapa) return;
    if (refGrupos.current) mapa.removeLayer(refGrupos.current);
    const grupos = L.markerClusterGroup({
      showCoverageOnHover: false, maxClusterRadius: 48, spiderfyOnMaxZoom: true,
      disableClusteringAtZoom: 15, iconCreateFunction: iconeGrupo, chunkedLoading: true,
    });
    refMarcadores.current = new Map();
    (pontos || []).forEach((ponto) => {
      const marcador = L.marker([ponto.latitude, ponto.longitude], {
        icon: iconePonto(ponto), laboratorios: ponto.laboratorios, title: `${ponto.instituicao} — ${ponto.laboratorios} laboratórios`,
        riseOnHover: true,
      });
      // Folga no alto à esquerda para o balão não abrir por baixo dos botões "Mapa/Satélite".
      marcador.bindPopup(() => htmlDoPonto(ponto), { maxWidth: 340, minWidth: 260, autoPanPaddingTopLeft: [24, 104],
        autoPanPaddingBottomRight: [24, 40], className: 'vip-popup-caixa' });
      marcador.on('popupclose', () => marcador.setPopupContent(() => htmlDoPonto(ponto)));
      refMarcadores.current.set(ponto.id, { marcador, ponto });
      grupos.addLayer(marcador);
    });
    grupos.addTo(mapa);
    refGrupos.current = grupos;
  }, [pontos, bibliotecaOk]);

  // "Ver no mapa" vindo da ficha: voa até o endereço e abre o balão.
  useEffect(() => {
    const mapa = refMapa.current;
    if (!mapa || !foco || !refGrupos.current) return;
    const lat = Number(foco.latitude);
    const lon = Number(foco.longitude);
    const alvo = foco.coordenada_exata
      ? [...refMarcadores.current.values()].find(({ ponto }) => Math.abs(ponto.latitude - lat) < 1e-5 && Math.abs(ponto.longitude - lon) < 1e-5
        && ponto.labs.some((l) => l.id === foco.labId))
        || [...refMarcadores.current.values()].find(({ ponto }) => Math.abs(ponto.latitude - lat) < 1e-5 && Math.abs(ponto.longitude - lon) < 1e-5)
      : null;
    if (alvo) {
      refContainer.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      mapa.flyTo([lat, lon], 17, { duration: 1.6 });
      mapa.once('moveend', () => refGrupos.current.zoomToShowLayer(alvo.marcador, () => {
        alvo.marcador.setPopupContent(htmlDoPonto(alvo.ponto, foco.labId));
        alvo.marcador.openPopup();
      }));
    } else if (foco.municipio_id && porId.get(String(foco.municipio_id))) {
      selecionarMunicipio(porId.get(String(foco.municipio_id)), true);
    }
    aoFocoAplicado?.();
  }, [foco, pontos, porId]);

  useEffect(() => { refMapa.current?.invalidateSize(); }, [telaCheia]);
  useEffect(() => {
    if (!telaCheia) return undefined;
    const sair = (e) => { if (e.key === 'Escape') setTelaCheia(false); };
    window.addEventListener('keydown', sair);
    return () => window.removeEventListener('keydown', sair);
  }, [telaCheia]);

  function selecionarMunicipio(m, voar = true) {
    if (!m) return;
    refSelecionado.current = m;
    refAtivo.current = m;
    setMunicipioSelecionado(m);
    const camada = refCamadasMunicipio.current.get(m.id);
    if (camada && refMapa.current) {
      const limites = camada.getBounds();
      if (voar) refMapa.current.flyToBounds(limites, { padding: [30, 30], duration: 1.2, maxZoom: 13 });
      else refMapa.current.fitBounds(limites, { padding: [30, 30], maxZoom: 13 });
    }
  }

  function verBahiaInteira() {
    refSelecionado.current = null;
    refAtivo.current = null;
    setMunicipioSelecionado(null);
    refMapa.current?.flyToBounds(LIMITES_BAHIA, { padding: [10, 10], duration: 1.1 });
  }

  if (erro) return <EstadoVazio titulo="Não foi possível carregar o mapa" descricao={erro} />;
  if (!bibliotecaOk) return <EstadoVazio titulo="Mapa indisponível" descricao="A biblioteca de mapas não carregou. Verifique a conexão e recarregue a página." />;

  const municipioAtivo = municipioEmFoco || municipioSelecionado;
  const ramoSelecionado = municipioSelecionado ? noDoMunicipio(arvore, municipioSelecionado.id) : null;
  const labsNoMapa = (pontos || []).reduce((soma, p) => soma + p.laboratorios, 0);
  const toque = window.matchMedia?.('(pointer: coarse)').matches;
  const dicaZoom = zoom < 9 ? (toque ? 'Afaste dois dedos para aproximar.' : 'Use a roda do mouse para aproximar.')
    : zoom < 14 ? 'Aproxime mais para ver ruas e o endereço de cada laboratório.' : 'Clique em um ponto para ver os laboratórios do endereço.';

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-4 sm:p-5">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#57269b]">Painel 5</p>
        <h2 className="mt-1 text-2xl font-bold text-slate-900">Mapa da infraestrutura</h2>
        <p className="mt-1 text-sm text-slate-500">
          {Obs.formato.numero(labsNoMapa)} laboratórios em {Obs.formato.numero((pontos || []).length)} endereços,
          em {Obs.formato.numero(comLaboratorios.length)} municípios, considerando os filtros selecionados. Aproxime com a roda do mouse até a rua de cada laboratório.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-6 p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className={telaCheia ? 'fixed inset-0 z-[60] flex flex-col bg-white p-3' : 'relative'}>
          {telaCheia && <div className="mb-2 flex items-center justify-between px-1">
            <p className="text-sm font-semibold text-slate-800">Mapa da infraestrutura</p>
            <button type="button" onClick={() => setTelaCheia(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Fechar tela cheia (Esc)</button>
          </div>}
          <div className={`relative overflow-hidden rounded-xl border border-slate-200 ${telaCheia ? 'flex-1' : 'h-[68vh] min-h-[26rem]'}`}>
            <div ref={refContainer} className="vip-mapa h-full w-full" role="application" aria-label="Mapa navegável da infraestrutura de pesquisa da Bahia" />
            {/* Controles próprios, no canto superior esquerdo. */}
            <div className="pointer-events-none absolute left-3 top-3 z-[500] flex flex-col gap-2">
              <div className="pointer-events-auto flex overflow-hidden rounded-lg border border-slate-200 bg-white/95 text-xs font-semibold shadow-sm" role="group" aria-label="Tipo de mapa">
                {Object.entries(CAMADAS_BASE).map(([chave, camada]) => <button key={chave} type="button" aria-pressed={base === chave} onClick={() => setBase(chave)}
                  className={`px-3 py-2 transition ${base === chave ? 'bg-[#57269b] text-white' : 'text-slate-700 hover:bg-slate-50'}`}>{camada.rotulo}</button>)}
              </div>
              <div className="pointer-events-auto flex flex-wrap gap-2">
                <button type="button" onClick={verBahiaInteira} className="rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50">Bahia inteira</button>
                <button type="button" onClick={() => setTelaCheia(!telaCheia)} className="rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50">{telaCheia ? 'Sair da tela cheia' : 'Tela cheia'}</button>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm">
                  <input type="checkbox" checked={mostrarMunicipios} onChange={(e) => setMostrarMunicipios(e.target.checked)} className="accent-[#57269b]" /> Colorir municípios
                </label>
              </div>
            </div>
            <p className="pointer-events-none absolute bottom-7 right-2 z-[500] max-w-[70%] truncate rounded-full bg-slate-900/70 px-3 py-1 text-[11px] font-medium text-white shadow">{dicaZoom}</p>
          </div>
        </div>
        <aside>
          <div className="mb-4 min-h-24 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Município</p>
            {municipioAtivo ? <><p className="mt-1 font-semibold text-slate-900">{municipioAtivo.nome}</p><p className="text-sm text-slate-600">{municipioAtivo.territorio}</p><p className="mt-1 text-sm font-medium text-[#57269b]">{Obs.formato.numero(municipioAtivo.laboratorios)} laboratórios · {Obs.formato.numero(municipioAtivo.equipamentos)} equipamentos</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
                <button type="button" disabled={!municipioAtivo.laboratorios} onClick={() => aoAbrirMunicipio?.(municipioAtivo.nome, 'laboratorios')} className="rounded-lg bg-[#57269b] px-3 py-2 text-xs font-bold text-white hover:bg-[#451d7d] disabled:cursor-not-allowed disabled:opacity-40">Ver laboratórios ({Obs.formato.numero(municipioAtivo.laboratorios)})</button>
                <button type="button" disabled={!municipioAtivo.equipamentos} onClick={() => aoAbrirMunicipio?.(municipioAtivo.nome, 'equipamentos')} className="rounded-lg border border-[#57269b] bg-white px-3 py-2 text-xs font-bold text-[#57269b] hover:bg-purple-50 disabled:cursor-not-allowed disabled:opacity-40">Ver equipamentos ({Obs.formato.numero(municipioAtivo.equipamentos)})</button>
              </div></>
              : <p className="mt-1 text-sm text-slate-600">Passe o cursor ou clique em um município no mapa.</p>}
          </div>
          {ramoSelecionado && <div className="mb-4 rounded-xl border border-slate-200 px-3 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Dentro de {ramoSelecionado.municipio.nome}</p>
            <p className="mt-1 text-xs text-slate-500">
              <button type="button" onClick={() => aoFiltrar?.({ territorio: ramoSelecionado.territorio.id, territorioNome: ramoSelecionado.territorio.nome })}
                className="font-semibold text-emerald-700 hover:underline">Território {ramoSelecionado.territorio.nome}</button>
              {' › '}<span className="font-semibold text-slate-700">{ramoSelecionado.municipio.nome}</span>
            </p>
            <div className="mt-2 max-h-80 overflow-y-auto">
              <ArvoreInfraestrutura nos={ramoSelecionado.municipio.filhos} contexto={{ cidade: ramoSelecionado.municipio.nome }}
                aoAbrirItem={aoAbrirItem} aoFiltrar={aoFiltrar} />
            </div>
          </div>}
          <h3 className="mb-2 text-sm font-semibold text-slate-700">Legenda</h3>
          <ul className="space-y-1.5 text-xs text-slate-600">
            <li className="flex items-center gap-2"><span className="vip-marcador-legenda" style={{ background: COR_FONTE.vip }}>3</span> Endereço com laboratórios do VIP (número = laboratórios)</li>
            <li className="flex items-center gap-2"><span className="vip-marcador-legenda" style={{ background: COR_FONTE.pnipe }}>3</span> Endereço com laboratórios do PNIPE</li>
            <li className="flex items-center gap-2"><span className="vip-grupo-legenda">12</span> Pontos próximos agrupados (clique para aproximar)</li>
          </ul>
          <div className="mt-3 h-3 rounded-full bg-gradient-to-r from-[#e9d5ff] to-[#4c1d95]" aria-hidden="true" />
          <div className="mt-1 flex justify-between text-xs text-slate-500"><span>Menos registros</span><span>{Obs.formato.numero(maximo)}</span></div>
          {semLocalizacao > 0 && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
            {Obs.formato.numero(semLocalizacao)} {semLocalizacao === 1 ? 'laboratório não aparece' : 'laboratórios não aparecem'} como ponto porque a coordenada cadastrada está ausente ou fora do próprio município. Eles continuam contados no município e nas listas.
          </p>}
          <h3 className="mb-2 mt-5 text-sm font-semibold text-slate-700">Municípios com mais laboratórios</h3>
          <ol className="space-y-1.5">{comLaboratorios.slice(0, 10).map((m, i) => <li key={m.id}><button type="button" onClick={() => selecionarMunicipio(m, true)} onMouseEnter={() => setMunicipioEmFoco(m)} onMouseLeave={() => setMunicipioEmFoco(null)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs hover:bg-slate-50 ${municipioSelecionado?.id === m.id ? 'bg-purple-50 font-semibold text-[#57269b]' : 'text-slate-700'}`}><span className="w-5 text-right text-slate-400">{i + 1}</span><span className="min-w-0 flex-1 truncate">{m.nome}</span><span className="font-semibold text-slate-900">{Obs.formato.numero(m.laboratorios)}</span></button></li>)}</ol>
        </aside>
      </div>
    </section>
  );
}
