import { useMemo, useState } from 'react';
import { Icon } from './Icon';
import {
  EventoAbastecimento,
  LeituraCalculada,
  SelectedDetailItem,
  calcularVazaoEventoLMin,
  formatNumberBR,
  formatSignedBR,
} from '../data/telemetryData';

interface HistoryViewProps {
  filteredReadings: LeituraCalculada[];
  filteredEvents: EventoAbastecimento[];
  onSelectDetail: (item: SelectedDetailItem) => void;
  onExportEventsCsv: (rows: EventoAbastecimento[]) => void;
  onExportReadingsCsv: (rows: LeituraCalculada[]) => void;
}

type ViewMode = 'events' | 'all';
type SortKey = 'recent' | 'volume_desc' | 'temp_desc';

export function HistoryView({
  filteredReadings,
  filteredEvents,
  onSelectDetail,
  onExportEventsCsv,
  onExportReadingsCsv,
}: HistoryViewProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('events');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('recent');
  const [showAllRows, setShowAllRows] = useState(false);

  const totalIn = filteredEvents
    .filter((e) => e.volumeMovimentadoL > 0)
    .reduce((acc, e) => acc + e.volumeMovimentadoL, 0);
  const totalOut = filteredEvents
    .filter((e) => e.volumeMovimentadoL < 0)
    .reduce((acc, e) => acc + Math.abs(e.volumeMovimentadoL), 0);
  const netBalance = totalIn - totalOut;

  const displayedEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = q
      ? filteredEvents.filter(
          (e) =>
            e.tipoEvento.toLowerCase().includes(q) ||
            e.dateLabel.includes(q) ||
            e.timeLabel.includes(q) ||
            e.origem.toLowerCase().includes(q)
        )
      : filteredEvents;

    return [...matched].sort((a, b) => {
      if (sortKey === 'volume_desc') {
        return Math.abs(b.volumeMovimentadoL) - Math.abs(a.volumeMovimentadoL);
      }
      if (sortKey === 'temp_desc') {
        return (b.temperaturaC ?? -999) - (a.temperaturaC ?? -999);
      }
      return b.timestampMs - a.timestampMs;
    });
  }, [filteredEvents, searchQuery, sortKey]);

  const displayedReadings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = q
      ? filteredReadings.filter(
          (r) =>
            r.origem.toLowerCase().includes(q) ||
            r.dateLabel.includes(q) ||
            r.timeLabel.includes(q)
        )
      : filteredReadings;

    return [...matched].sort((a, b) => {
      if (sortKey === 'volume_desc') {
        return b.volumeCalcL - a.volumeCalcL;
      }
      if (sortKey === 'temp_desc') {
        return (b.temperaturaC ?? -999) - (a.temperaturaC ?? -999);
      }
      return b.timestampMs - a.timestampMs;
    });
  }, [filteredReadings, searchQuery, sortKey]);

  const activeTotal = viewMode === 'events' ? displayedEvents.length : displayedReadings.length;
  const visibleEvents = showAllRows ? displayedEvents : displayedEvents.slice(0, 20);
  const visibleReadings = showAllRows ? displayedReadings : displayedReadings.slice(0, 25);

  return (
    <main className="flex flex-col gap-gutter-md md:gap-gutter-lg">
      {/* Top 4 Summary Cards */}
      <section
        aria-label="Resumo do histórico"
        className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
      >
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-sm md:text-label-md text-light-on-surface-variant md:uppercase md:tracking-wider">
            Eventos (&gt; 20s)
          </span>
          <span className="font-headline text-headline-md md:text-headline-lg text-light-on-surface tabular-nums">
            {filteredEvents.length}
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {filteredReadings.length} leituras totais
          </span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-sm md:text-label-md text-light-on-surface-variant md:uppercase md:tracking-wider">
            Total Entradas
          </span>
          <span className="font-headline text-headline-md md:text-headline-lg text-light-primary tabular-nums">
            +{formatNumberBR(totalIn, 1)} L
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {filteredEvents.filter((e) => e.volumeMovimentadoL > 0).length} descargas
          </span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-sm md:text-label-md text-light-on-surface-variant md:uppercase md:tracking-wider">
            Total Saídas
          </span>
          <span className="font-headline text-headline-md md:text-headline-lg text-light-error tabular-nums">
            -{formatNumberBR(totalOut, 1)} L
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {filteredEvents.filter((e) => e.volumeMovimentadoL < 0).length} abastecimentos
          </span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-sm md:text-label-md text-light-on-surface-variant md:uppercase md:tracking-wider">
            Saldo Líquido
          </span>
          <span
            className={`font-headline text-headline-md md:text-headline-lg tabular-nums ${
              netBalance >= 0 ? 'text-light-primary' : 'text-light-error'
            }`}
          >
            {formatSignedBR(netBalance, 1)} L
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {formatNumberBR(totalIn + totalOut, 0)} L mov.
          </span>
        </article>
      </section>

      {/* Main History Table Card */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
        <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-title text-title-md md:text-title-lg text-light-on-surface">
              Registro Completo de Telemetria
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Clique em qualquer linha para inspecionar os parâmetros completos do sensor
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <div
              role="tablist"
              aria-label="Tipo de registro"
              className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container border border-light-outline-variant"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'events'}
                onClick={() => {
                  setViewMode('events');
                  setShowAllRows(false);
                }}
                className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                  viewMode === 'events'
                    ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Abastecimentos (&gt; 20s)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'all'}
                onClick={() => {
                  setViewMode('all');
                  setShowAllRows(false);
                }}
                className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                  viewMode === 'all'
                    ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Todas as Leituras
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                viewMode === 'events'
                  ? onExportEventsCsv(displayedEvents)
                  : onExportReadingsCsv(displayedReadings)
              }
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-high transition-colors duration-state-change whitespace-nowrap cursor-pointer"
            >
              <Icon name="download" className="text-body-md" />
              <span className="font-label text-label-md">Exportar CSV</span>
            </button>
          </div>
        </header>

        {/* Search & Sort Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <div className="relative flex-1 max-w-md">
            <Icon
              name="search"
              className="text-title-md text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por operação, origem ou data..."
              className="w-full pl-10 pr-4 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </div>

          <div className="flex items-center gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">Ordenar:</span>
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              aria-label="Ordenar registros"
              className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary cursor-pointer"
            >
              <option value="recent">Mais recentes</option>
              <option value="volume_desc">Maior volume</option>
              <option value="temp_desc">Maior temperatura</option>
            </select>
          </div>
        </div>

        {/* Tables */}
        {activeTotal === 0 ? (
          <div className="border border-dashed border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <Icon name="search_off" className="text-headline-lg text-light-outline" />
            <p className="font-body text-body-md text-light-on-surface-variant">
              Nenhum registro encontrado para os filtros atuais.
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface font-label text-label-md cursor-pointer hover:bg-light-surface-container-high"
              >
                Limpar busca
              </button>
            )}
          </div>
        ) : viewMode === 'events' ? (
          <>
            <div className="hidden md:block w-full overflow-x-auto border border-light-outline-variant rounded-md">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Data / Horário</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Tipo Evento</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Origem</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">Duração</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">Vazão</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">Temp.</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">Vol. 20 °C Mov.</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">Movimentação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {visibleEvents.map((evt) => {
                    const isEntry = evt.volumeMovimentadoL > 0;
                    const vazao = calcularVazaoEventoLMin(evt);
                    return (
                      <tr
                        key={evt.id}
                        onClick={() => onSelectDetail({ kind: 'evento', data: evt })}
                        className="hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer"
                      >
                        <td className="px-gutter-md py-3 whitespace-nowrap font-mono text-mono-sm text-light-on-surface tabular-nums">
                          {evt.shortDate} {evt.timeLabel}
                        </td>
                        <td className="px-gutter-md py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-gutter-xs ${
                              isEntry ? 'text-light-primary' : 'text-light-error'
                            }`}
                          >
                            <Icon
                              name={isEntry ? 'local_shipping' : 'local_gas_station'}
                              className="text-body-md"
                            />
                            <span className="font-body text-body-md font-medium">{evt.tipoEvento}</span>
                          </span>
                        </td>
                        <td className="px-gutter-md py-3 whitespace-nowrap font-body text-body-md text-light-on-surface-variant">
                          {evt.origem}
                        </td>
                        <td className="px-gutter-md py-3 text-right whitespace-nowrap font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                          {evt.duracaoLabel}
                        </td>
                        <td className="px-gutter-md py-3 text-right whitespace-nowrap font-mono text-mono-sm text-light-on-surface tabular-nums">
                          {vazao !== null ? `${formatNumberBR(vazao, 0)} L/min` : '—'}
                        </td>
                        <td className="px-gutter-md py-3 text-right whitespace-nowrap font-mono text-mono-sm text-light-on-surface tabular-nums">
                          {evt.temperaturaC !== null ? `${formatNumberBR(evt.temperaturaC, 1)} °C` : '—'}
                        </td>
                        <td className="px-gutter-md py-3 text-right whitespace-nowrap font-mono text-mono-sm text-light-secondary tabular-nums">
                          {evt.volume20CMovimentadoL !== null
                            ? `${formatSignedBR(evt.volume20CMovimentadoL, 1)} L`
                            : '—'}
                        </td>
                        <td className="px-gutter-md py-3 text-right whitespace-nowrap">
                          <span
                            className={`font-mono text-mono-md font-bold tabular-nums ${
                              isEntry ? 'text-light-primary' : 'text-light-error'
                            }`}
                          >
                            {formatSignedBR(evt.volumeMovimentadoL, 1)} L
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="md:hidden divide-y divide-light-outline-variant">
              {visibleEvents.map((evt) => {
                const isEntry = evt.volumeMovimentadoL > 0;
                const vazao = calcularVazaoEventoLMin(evt);
                return (
                  <li key={evt.id}>
                    <button
                      type="button"
                      onClick={() => onSelectDetail({ kind: 'evento', data: evt })}
                      className="w-full py-gutter-sm flex items-center justify-between gap-gutter-sm text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <Icon
                          name={isEntry ? 'local_shipping' : 'local_gas_station'}
                          className={`text-title-md shrink-0 ${
                            isEntry ? 'text-light-primary' : 'text-light-error'
                          }`}
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="font-body text-body-md font-medium text-light-on-surface truncate">
                            {evt.tipoEvento}
                          </span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            {evt.shortDate} {evt.shortTime} • {evt.duracaoLabel}
                            {vazao !== null ? ` • ${formatNumberBR(vazao, 0)} L/min` : ''}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`font-mono text-mono-md font-bold tabular-nums shrink-0 ${
                          isEntry ? 'text-light-primary' : 'text-light-error'
                        }`}
                      >
                        {formatSignedBR(evt.volumeMovimentadoL, 1)} L
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <>
            <div className="hidden md:block w-full overflow-x-auto border border-light-outline-variant rounded-md">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Data/Hora (BR)</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Origem</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">Temp. (°C)</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">Dist. (cm)</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">Sensor (cm)</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">Régua (cm)</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">Vol. Real (L)</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">Vol. 20 °C</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">Nível (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {visibleReadings.map((rec) => (
                    <tr
                      key={rec.id}
                      onClick={() => onSelectDetail({ kind: 'leitura', data: rec })}
                      className="hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer"
                    >
                      <td className="px-gutter-md py-3 whitespace-nowrap font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {rec.shortDate} {rec.timeLabel}
                      </td>
                      <td className="px-gutter-md py-3 whitespace-nowrap font-body text-body-md text-light-on-surface-variant">
                        {rec.origem}
                      </td>
                      <td className="px-gutter-md py-3 text-right whitespace-nowrap font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {rec.temperaturaC !== null ? `${formatNumberBR(rec.temperaturaC, 1)} °C` : '—'}
                      </td>
                      <td className="px-gutter-md py-3 text-right whitespace-nowrap font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {rec.distanciaCm !== null ? formatNumberBR(rec.distanciaCm, 1) : '—'}
                      </td>
                      <td className="px-gutter-md py-3 text-right whitespace-nowrap font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {formatNumberBR(rec.alturaCalcCm, 1)}
                      </td>
                      <td className="px-gutter-md py-3 text-right whitespace-nowrap font-mono text-mono-sm text-light-tertiary tabular-nums">
                        {formatNumberBR(rec.laminaVisitaCm, 1)}
                      </td>
                      <td className="px-gutter-md py-3 text-right whitespace-nowrap font-mono text-mono-sm font-bold text-light-on-surface tabular-nums">
                        {formatNumberBR(rec.volumeCalcL, 1)} L
                      </td>
                      <td className="px-gutter-md py-3 text-right whitespace-nowrap font-mono text-mono-sm text-light-secondary tabular-nums">
                        {rec.volume20CCalc !== null ? `${formatNumberBR(rec.volume20CCalc, 1)} L` : '—'}
                      </td>
                      <td className="px-gutter-md py-3 text-right whitespace-nowrap font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {formatNumberBR(rec.percentualCalc, 1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="md:hidden divide-y divide-light-outline-variant">
              {visibleReadings.map((rec) => (
                <li key={rec.id}>
                  <button
                    type="button"
                    onClick={() => onSelectDetail({ kind: 'leitura', data: rec })}
                    className="w-full py-gutter-sm flex items-center justify-between gap-gutter-sm text-left cursor-pointer"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="font-body text-body-md font-medium text-light-on-surface truncate">
                        {rec.origem}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {rec.shortDate} {rec.shortTime} •{' '}
                        {rec.temperaturaC !== null ? `${formatNumberBR(rec.temperaturaC, 1)}°C` : '—'}
                      </span>
                    </div>
                    <div className="flex flex-col items-end shrink-0">
                      <span className="font-mono text-mono-md font-bold text-light-on-surface tabular-nums">
                        {formatNumberBR(Math.round(rec.volumeCalcL))} L
                      </span>
                      <span className="font-mono text-mono-sm text-light-secondary tabular-nums">
                        {formatNumberBR(rec.percentualCalc, 1)}%
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {/* Footer Pagination */}
        <footer className="pt-gutter-sm border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            Mostrando {viewMode === 'events' ? visibleEvents.length : visibleReadings.length} de{' '}
            {activeTotal} registros
          </span>
          {activeTotal > (viewMode === 'events' ? 20 : 25) && (
            <button
              type="button"
              onClick={() => setShowAllRows((prev) => !prev)}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high transition-colors duration-state-change cursor-pointer"
            >
              <span className="font-label text-label-md">
                {showAllRows ? 'Mostrar menos' : `Ver todos (${activeTotal})`}
              </span>
              <Icon name={showAllRows ? 'expand_less' : 'expand_more'} className="text-body-md" />
            </button>
          )}
        </footer>
      </article>
    </main>
  );
}
