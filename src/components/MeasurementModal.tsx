import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import {
  DEFAULT_TANK_CONFIG,
  SelectedDetailItem,
  TankConfig,
  calcularVazaoEventoLMin,
  formatNumberBR,
  formatSignedBR,
} from '../data/telemetryData';

interface MeasurementModalProps {
  item: SelectedDetailItem | null;
  onClose: () => void;
}

export function MeasurementModal({ item, onClose }: MeasurementModalProps) {
  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  if (item.kind === 'evento') {
    const evt = item.data;
    const isEntry = evt.volumeMovimentadoL > 0;
    const vazao = calcularVazaoEventoLMin(evt);
    return (
      <div
        className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-gutter-md"
        role="dialog"
        aria-modal="true"
        aria-labelledby="measurement-modal-title"
        onClick={onClose}
      >
        <div
          className="w-full max-w-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <header className="flex items-start justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <div
                className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${
                  isEntry
                    ? 'bg-light-secondary-container text-light-on-secondary-container'
                    : 'bg-light-error-container text-light-on-error-container'
                }`}
              >
                <Icon
                  name={isEntry ? 'local_shipping' : 'local_gas_station'}
                  className="text-title-lg"
                />
              </div>
              <div className="flex flex-col">
                <h2
                  id="measurement-modal-title"
                  className="font-title text-title-lg text-light-on-surface"
                >
                  {evt.tipoEvento}
                </h2>
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {evt.dateLabel} às {evt.timeLabel} • {evt.duracaoLabel}
                  {vazao ? ` • ${formatNumberBR(vazao, 1)} L/min` : ''}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar detalhes"
              className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-light-surface-container text-light-on-surface-variant cursor-pointer"
            >
              <Icon name="close" className="text-title-md" />
            </button>
          </header>

          <div
            className={`rounded-md px-gutter-md py-gutter-sm flex items-center justify-between ${
              isEntry
                ? 'bg-light-secondary-container text-light-on-secondary-container'
                : 'bg-light-error-container text-light-on-error-container'
            }`}
          >
            <span className="font-label text-label-md">Variação confirmada (&gt; 20s)</span>
            <span className="font-mono text-mono-lg tabular-nums">
              {formatSignedBR(evt.volumeMovimentadoL, 1)} L
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-gutter-md">
            <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md">
              <dt className="font-label text-label-sm text-light-on-surface-variant">Volume Inicial</dt>
              <dd className="font-headline text-headline-md text-light-on-surface tabular-nums">
                {evt.volumeInicialL !== null ? `${formatNumberBR(evt.volumeInicialL, 1)} L` : '—'}
              </dd>
              <dd className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                Nível:{' '}
                {evt.nivelInicialCm !== null ? `${formatNumberBR(evt.nivelInicialCm, 1)} cm` : '—'}
              </dd>
            </div>

            <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md">
              <dt className="font-label text-label-sm text-light-on-surface-variant">Volume Final</dt>
              <dd className="font-headline text-headline-md text-light-on-surface tabular-nums">
                {evt.volumeFinalL !== null ? `${formatNumberBR(evt.volumeFinalL, 1)} L` : '—'}
              </dd>
              <dd className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                Nível: {evt.nivelFinalCm !== null ? `${formatNumberBR(evt.nivelFinalCm, 1)} cm` : '—'}
              </dd>
            </div>

            <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md">
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Volume 20 °C / Vazão
              </dt>
              <dd className="font-mono text-mono-lg text-light-secondary tabular-nums">
                {evt.volume20CMovimentadoL !== null
                  ? `${formatSignedBR(evt.volume20CMovimentadoL, 1)} L`
                  : '—'}
              </dd>
              <dd className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                Vazão: {vazao ? `${formatNumberBR(vazao, 1)} L/min` : '—'}
              </dd>
            </div>

            <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md">
              <dt className="font-label text-label-sm text-light-on-surface-variant">Temperatura</dt>
              <dd className="font-mono text-mono-lg text-light-on-surface tabular-nums">
                {evt.temperaturaC !== null ? `${formatNumberBR(evt.temperaturaC, 1)} °C` : '—'}
              </dd>
              <dd className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {evt.horaInicio && evt.horaFim
                  ? `${evt.horaInicio} → ${evt.horaFim}`
                  : evt.duracaoLabel}
              </dd>
            </div>
          </dl>

          <footer className="flex justify-end pt-gutter-xs">
            <button
              type="button"
              onClick={onClose}
              className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
            >
              Fechar
            </button>
          </footer>
        </div>
      </div>
    );
  }

  const rec = item.data;
  return (
    <div
      className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="measurement-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-10 h-10 rounded-md flex items-center justify-center shrink-0 bg-light-surface-container text-light-primary">
              <Icon name="sensors" className="text-title-lg" />
            </div>
            <div className="flex flex-col">
              <h2
                id="measurement-modal-title"
                className="font-title text-title-lg text-light-on-surface"
              >
                Leitura #{rec.id} — {rec.origem}
              </h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {rec.dateLabel} às {rec.timeLabel} (Horário de Brasília)
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes"
            className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-light-surface-container text-light-on-surface-variant cursor-pointer"
          >
            <Icon name="close" className="text-title-md" />
          </button>
        </header>

        <dl className="grid grid-cols-2 gap-gutter-md">
          <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md">
            <dt className="font-label text-label-sm text-light-on-surface-variant">Volume Real</dt>
            <dd className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {formatNumberBR(rec.volumeCalcL, 1)} L
            </dd>
            <dd className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {formatNumberBR(rec.percentualCalc, 1)}% do tanque
            </dd>
          </div>

          <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md">
            <dt className="font-label text-label-sm text-light-on-surface-variant">Volume 20 °C</dt>
            <dd className="font-headline text-headline-md text-light-secondary tabular-nums">
              {rec.volume20CCalc !== null ? `${formatNumberBR(rec.volume20CCalc, 1)} L` : '—'}
            </dd>
            <dd className="font-mono text-mono-sm text-light-tertiary tabular-nums">
              Desvio: {formatSignedBR(rec.desvioTermicoL, 1)} L
            </dd>
          </div>

          <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md">
            <dt className="font-label text-label-sm text-light-on-surface-variant">
              Temperatura DS18B20
            </dt>
            <dd className="font-mono text-mono-lg text-light-on-surface tabular-nums">
              {rec.temperaturaC !== null ? `${formatNumberBR(rec.temperaturaC, 1)} °C` : '-- °C'}
            </dd>
            <dd className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              Som:{' '}
              {rec.velocidadeSomMs !== null ? `${formatNumberBR(rec.velocidadeSomMs, 1)} m/s` : '—'}
            </dd>
          </div>

          <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md">
            <dt className="font-label text-label-sm text-light-on-surface-variant">
              Lâmina &amp; Distância
            </dt>
            <dd className="font-mono text-mono-lg text-light-on-surface tabular-nums">
              {formatNumberBR(rec.alturaCalcCm, 1)} cm
            </dd>
            <dd className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              Régua: {formatNumberBR(rec.laminaVisitaCm, 1)} cm • Vazio:{' '}
              {rec.distanciaCm !== null ? `${formatNumberBR(rec.distanciaCm, 1)} cm` : '—'}
            </dd>
          </div>
        </dl>

        <footer className="flex justify-end pt-gutter-xs">
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
          >
            Fechar
          </button>
        </footer>
      </div>
    </div>
  );
}

interface TankParamsModalProps {
  open: boolean;
  config: TankConfig;
  horariosAgendados: string;
  onSave: (next: TankConfig, nextHorarios: string) => Promise<void> | void;
  onClose: () => void;
}

export function TankParamsModal({
  open,
  config,
  horariosAgendados,
  onSave,
  onClose,
}: TankParamsModalProps) {
  const [draft, setDraft] = useState<TankConfig>(config);
  const [horariosDraft, setHorariosDraft] = useState(horariosAgendados);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(config);
      setHorariosDraft(horariosAgendados);
    }
  }, [open, config, horariosAgendados]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const updateNum = (field: keyof TankConfig, raw: string) => {
    const val = Number(raw.replace(',', '.'));
    if (!Number.isNaN(val)) {
      setDraft((prev) => ({ ...prev, [field]: val }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(draft, horariosDraft.trim());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="params-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
          <div>
            <h2
              id="params-modal-title"
              className="font-title text-title-lg text-light-on-surface"
            >
              Parâmetros do Tanque e Agendamentos
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Geometria, inclinação, gatilhos de semáforo e horários do ESP32 no Supabase.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar parâmetros"
            className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-light-surface-container text-light-on-surface-variant cursor-pointer"
          >
            <Icon name="close" className="text-title-md" />
          </button>
        </header>

        {/* Horários Agendados (Supabase controle_tanque) */}
        <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-1.5">
          <label
            htmlFor="horarios-input"
            className="font-label text-label-md text-light-on-surface flex items-center gap-1.5"
          >
            <Icon name="schedule" className="text-body-md text-light-secondary" />
            <span>Horários Agendados do ESP32 (Brasília)</span>
          </label>
          <input
            id="horarios-input"
            type="text"
            value={horariosDraft}
            onChange={(e) => setHorariosDraft(e.target.value)}
            placeholder="07:00,11:00,12:00,13:00,18:00"
            className="px-gutter-sm py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-light-secondary"
          />
          <span className="font-body text-label-sm text-light-on-surface-variant">
            Separe os horários por vírgula no formato HH:MM. Salva direto na tabela{' '}
            <code className="font-mono">controle_tanque</code>.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Diâmetro interno (cm)
            </span>
            <input
              type="number"
              step="0.5"
              value={draft.diametroCm}
              onChange={(e) => updateNum('diametroCm', e.target.value)}
              className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-md text-light-on-surface tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Comprimento (cm)
            </span>
            <input
              type="number"
              step="0.5"
              value={draft.comprimentoCm}
              onChange={(e) => updateNum('comprimentoCm', e.target.value)}
              className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-md text-light-on-surface tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface font-semibold">
              Tamanho / altura do bocal (cm)
            </span>
            <input
              type="number"
              step="0.1"
              min="0"
              max="100"
              value={draft.alturaBocalCm}
              onChange={(e) => updateNum('alturaBocalCm', e.target.value)}
              className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-secondary font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
            <span className="font-body text-label-sm text-light-on-surface-variant">
              Descontada da leitura ultrassônica até a lâmina de óleo diesel.
            </span>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Dilatação diesel (β / °C)
            </span>
            <input
              type="number"
              step="0.00001"
              value={draft.betaTermico}
              onChange={(e) => updateNum('betaTermico', e.target.value)}
              className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-md text-light-on-surface tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Desnível sensor ↔ visita (cm)
            </span>
            <input
              type="number"
              step="0.1"
              value={draft.desnivelRefCm}
              onChange={(e) => updateNum('desnivelRefCm', e.target.value)}
              className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-md text-light-on-surface tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Distância sensor ↔ régua (cm)
            </span>
            <input
              type="number"
              step="1"
              value={draft.distSensorVisitaCm}
              onChange={(e) => updateNum('distSensorVisitaCm', e.target.value)}
              className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-md text-light-on-surface tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Posição sensor da ponta baixa (cm)
            </span>
            <input
              type="number"
              step="1"
              value={draft.posSensorCm}
              onChange={(e) => updateNum('posSensorCm', e.target.value)}
              className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-md text-light-on-surface tabular-nums"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Normal &gt; (%)
              </span>
              <input
                type="number"
                min="30"
                max="95"
                value={draft.gatilhoVerde}
                onChange={(e) => updateNum('gatilhoVerde', e.target.value)}
                className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-md text-light-on-surface tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Atenção &gt; (%)
              </span>
              <input
                type="number"
                min="5"
                max={Math.max(10, draft.gatilhoVerde - 5)}
                value={draft.gatilhoAmarelo}
                onChange={(e) => updateNum('gatilhoAmarelo', e.target.value)}
                className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-md text-light-on-surface tabular-nums"
              />
            </label>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
          <button
            type="button"
            onClick={() => setDraft(DEFAULT_TANK_CONFIG)}
            className="font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
          >
            Restaurar padrão
          </button>
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onClose}
              className="px-gutter-md py-gutter-sm rounded-full bg-light-surface-container text-light-on-surface font-label text-label-md hover:bg-light-surface-container-high cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Salvando...' : 'Aplicar Parâmetros'}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}
