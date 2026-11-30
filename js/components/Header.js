// Cabeçalho no padrão dos módulos do Observatório (mesma faixa, marcas e altura do
// observatoriocti.secti.ba.gov.br), seguido da identificação do VIP.
function Header() {
  const { titulo } = VIP_CONFIG;
  const portal = (VIP_CONFIG.observatorioBase || 'https://observatoriocti.secti.ba.gov.br/simcc').replace(/\/simcc\/?$/, '/');
  return (
    <header className="sticky top-0 z-40 h-16 w-full border-b border-gray-200 bg-white">
      <div className="absolute left-0 top-0 h-[3px] w-full bg-gradient-to-r from-blue-700 via-blue-500 to-red-600" aria-hidden="true" />
      <div className="mx-auto mt-[1px] flex h-full w-full max-w-[96rem] items-center justify-between gap-4 px-4 sm:px-6 md:px-12">
        <div className="flex h-full min-w-0 items-center gap-3 md:gap-6">
          <div className="hidden h-14 items-center border-r border-gray-200 pr-4 md:flex md:pr-6">
            <a href="https://www.ba.gov.br/secti/" target="_blank" rel="noopener noreferrer" className="flex h-full items-center transition-opacity hover:opacity-80"
              title="Secretaria de Ciência, Tecnologia e Inovação - Governo da Bahia">
              <img src="assets/governo-bahia-secti.png" alt="Governo da Bahia — Secretaria de Ciência, Tecnologia e Inovação" className="h-14 w-auto object-contain" />
            </a>
          </div>
          <a href={portal} className="flex h-full shrink-0 items-center gap-2 sm:gap-3" title="Observatório de CT&I da Bahia — página inicial">
            <img src="assets/observatorio-simbolo.png" alt="Símbolo do Observatório" className="h-9 w-auto object-contain md:h-10" />
            <img src="assets/observatorio-nome.png" alt="Observatório" className="h-8 w-auto object-contain md:h-11" />
          </a>
          <a href="./" className="flex min-w-0 items-center gap-2 border-l border-gray-200 pl-3 md:pl-6" aria-label={`${titulo} — início`}>
            <img src="assets/vip-logo.svg" alt="VIP" className="h-8 w-auto shrink-0 object-contain md:h-9" />
            <span className="hidden min-w-0 truncate text-sm font-semibold text-slate-700 lg:block">{titulo}</span>
          </a>
        </div>
        <nav className="hidden h-full items-center gap-8 md:flex" aria-label="Observatório">
          <a href={`${portal}#modulos`} className="flex h-full items-center border-b-[3px] border-transparent text-sm font-medium text-slate-500 transition-all hover:border-blue-200 hover:text-blue-700">Módulos</a>
          <a href={`${portal}#instituicoes`} className="flex h-full items-center border-b-[3px] border-transparent text-sm font-medium text-slate-500 transition-all hover:border-blue-200 hover:text-blue-700">Instituições</a>
        </nav>
      </div>
    </header>
  );
}
