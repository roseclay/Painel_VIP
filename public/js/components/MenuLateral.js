// Menu lateral no padrão do SIMCC (observatoriocti.secti.ba.gov.br/simcc): grupos com rótulo
// cinza, itens de 32 px com ícone de 16 px e item ativo em #559FB8.
const ICONES_MENU = {
  laboratorios: ['M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2', 'M8.5 2h7', 'M7 16h10'],
  equipamentos: ['M6 18h8', 'M3 22h18', 'M14 22a7 7 0 1 0 0-14h-1', 'M9 14h2', 'M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z', 'M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3'],
  instituicoes: ['M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z', 'M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2', 'M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2', 'M10 6h4', 'M10 10h4', 'M10 14h4', 'M10 18h4'],
  territorio: ['M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3', 'M12 12V8', 'M16 17a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1z', 'M2 17a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z', 'M9 3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1z'],
  mapa: ['M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z', 'M15 5.764v15', 'M9 3.236v15'],
  usuarios: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
  externo: ['M15 3h6v6', 'M10 14 21 3', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3'],
};

function IconeMenu({ nome, className = 'h-4 w-4' }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    className={`shrink-0 ${className}`} aria-hidden="true">
    {(ICONES_MENU[nome] || []).map((d) => <path key={d} d={d} />)}
  </svg>;
}

const GRUPOS_MENU = [
  { titulo: 'Vitrine', chaves: ['laboratorios', 'equipamentos', 'instituicoes', 'usuarios'] },
  { titulo: 'Território', chaves: ['territorio', 'mapa'] },
];

const LINKS_OBSERVATORIO = [
  { rotulo: 'SIMCC — pesquisadores', href: 'https://observatoriocti.secti.ba.gov.br/simcc/' },
  { rotulo: 'Portal do Observatório', href: 'https://observatoriocti.secti.ba.gov.br/' },
];

function ItemMenu({ secao, ativa, aoSelecionar }) {
  const selecionada = ativa === secao.chave;
  return <button type="button" aria-current={selecionada ? 'page' : undefined} onClick={() => aoSelecionar(secao.chave)}
    className={`flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#559FB8] ${selecionada
      ? 'bg-[#559FB8] text-white hover:bg-[#3f7f96]'
      : 'text-neutral-900 hover:bg-neutral-200/70'}`}>
    <IconeMenu nome={secao.chave} />
    <span className="truncate">{secao.rotulo}</span>
  </button>;
}

function MenuLateral({ secoes, ativa, aoSelecionar }) {
  const porChave = Object.fromEntries(secoes.map((s) => [s.chave, s]));
  return (
    <nav aria-label="Painéis" className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 overflow-y-auto px-3 py-4 lg:block">
      {GRUPOS_MENU.map((grupo) => <div key={grupo.titulo} className="mb-4">
        <p className="flex h-8 items-center px-2 text-xs font-medium text-neutral-500">{grupo.titulo}</p>
        <ul className="space-y-0.5">
          {grupo.chaves.filter((c) => porChave[c]).map((chave) => <li key={chave}><ItemMenu secao={porChave[chave]} ativa={ativa} aoSelecionar={aoSelecionar} /></li>)}
        </ul>
      </div>)}
      <div>
        <p className="flex h-8 items-center px-2 text-xs font-medium text-neutral-500">Outros módulos</p>
        <ul className="space-y-0.5">
          {LINKS_OBSERVATORIO.map((link) => <li key={link.href}>
            <a href={link.href} className="flex h-8 items-center gap-2 rounded-md px-2 text-sm text-neutral-900 transition-colors hover:bg-neutral-200/70">
              <IconeMenu nome="externo" /><span className="truncate">{link.rotulo}</span>
            </a>
          </li>)}
        </ul>
      </div>
    </nav>
  );
}

// No celular o menu vira uma barra horizontal rolável, com os mesmos ícones e cores.
function MenuCompacto({ secoes, ativa, aoSelecionar }) {
  return <nav aria-label="Painéis" className="-mx-4 mb-4 overflow-x-auto px-4 lg:hidden">
    <ul className="flex gap-1.5">
      {secoes.map((secao) => {
        const selecionada = ativa === secao.chave;
        return <li key={secao.chave} className="shrink-0">
          <button type="button" aria-current={selecionada ? 'page' : undefined} onClick={() => aoSelecionar(secao.chave)}
            className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-sm transition-colors ${selecionada
              ? 'border-[#559FB8] bg-[#559FB8] text-white'
              : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-100'}`}>
            <IconeMenu nome={secao.chave} />{secao.rotulo}
          </button>
        </li>;
      })}
    </ul>
  </nav>;
}
