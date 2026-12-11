import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  TimeSeriesGranularity,
  TimeSeriesPoint,
  TimeSeriesRange,
} from '../../types/index.js';
import { TrendingUp } from 'lucide-react';

type MetricTab = 'traffic' | 'lessons' | 'success';

interface SeriesConfig {
  key: keyof TimeSeriesPoint;
  label: string;
  color: string;
  fill: string;
  unit?: string;
}

const TAB_SERIES: Record<MetricTab, SeriesConfig[]> = {
  traffic: [
    {
      key: 'sessions',
      label: 'Visites (sessions)',
      color: '#2563EB',
      fill: 'rgba(37, 99, 235, 0.12)',
    },
    {
      key: 'activeUsers',
      label: 'Utilisateurs actifs',
      color: '#7C3AED',
      fill: 'rgba(124, 58, 237, 0.08)',
    },
  ],
  lessons: [
    {
      key: 'lessonsOpened',
      label: 'Leçons ouvertes',
      color: '#D97706',
      fill: 'rgba(217, 119, 6, 0.12)',
    },
    {
      key: 'lessonsCompleted',
      label: 'Leçons complétées',
      color: '#059669',
      fill: 'rgba(5, 150, 105, 0.12)',
    },
  ],
  success: [
    {
      key: 'successRate',
      label: 'Réussite exercices (%)',
      color: '#0891B2',
      fill: 'rgba(8, 145, 178, 0.14)',
      unit: '%',
    },
  ],
};

interface TimeSeriesChartProps {
  points: TimeSeriesPoint[];
  range: TimeSeriesRange;
  granularity: TimeSeriesGranularity;
  loading?: boolean;
  onRangeChange: (range: TimeSeriesRange) => void;
  onGranularityChange: (granularity: TimeSeriesGranularity) => void;
}

function formatDateLabel(isoDate: string, granularity: TimeSeriesGranularity): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const formatted = d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });
  return granularity === 'week' ? `Sem. ${formatted}` : formatted;
}

export const TimeSeriesChart: React.FC<TimeSeriesChartProps> = ({
  points,
  range,
  granularity,
  loading = false,
  onRangeChange,
  onGranularityChange,
}) => {
  const [activeTab, setActiveTab] = useState<MetricTab>('traffic');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(960);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateWidth = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 0) setContainerWidth(w);
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const series = TAB_SERIES[activeTab];

  const { maxVal, yTicks } = useMemo(() => {
    if (activeTab === 'success') {
      return { maxVal: 100, yTicks: [0, 25, 50, 75, 100] };
    }
    let max = 0;
    for (const pt of points) {
      for (const s of series) {
        const val = Number(pt[s.key] ?? 0);
        if (val > max) max = val;
      }
    }
    const niceMax = Math.max(4, Math.ceil(max * 1.15));
    const step = Math.ceil(niceMax / 4);
    const top = step * 4;
    return {
      maxVal: top,
      yTicks: [0, step, step * 2, step * 3, top],
    };
  }, [points, series, activeTab]);

  // Dimensions SVG internes alignées sur la largeur réelle du conteneur
  const width = containerWidth;
  const height = 240;
  const padLeft = 42;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (idx: number) => {
    if (points.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (points.length - 1)) * plotW;
  };

  const getY = (val: number) => {
    const clamped = Math.max(0, Math.min(val, maxVal));
    return padTop + plotH - (clamped / maxVal) * plotH;
  };

  const buildPaths = (key: keyof TimeSeriesPoint) => {
    const coords = points
      .map((pt, idx) => {
        const raw = pt[key];
        if (raw === null || raw === undefined) return null;
        return { x: getX(idx), y: getY(Number(raw)), idx };
      })
      .filter((c): c is { x: number; y: number; idx: number } => c !== null);

    if (coords.length === 0) return { linePath: '', areaPath: '', coords };

    const linePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');

    const baseY = (padTop + plotH).toFixed(1);
    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baseY} L ${coords[0].x.toFixed(1)} ${baseY} Z`;

    return { linePath, areaPath, coords };
  };

  const xLabelIndices = useMemo(() => {
    if (points.length === 0) return [];
    if (points.length <= 7) return points.map((_, i) => i);
    const step = Math.ceil(points.length / 6);
    const indices: number[] = [];
    for (let i = 0; i < points.length; i += step) {
      indices.push(i);
    }
    if (indices[indices.length - 1] !== points.length - 1) {
      indices.push(points.length - 1);
    }
    return indices;
  }, [points]);

  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
      {/* En-tête + Contrôles */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <TrendingUp size={18} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900">Évolution dans le temps</h4>
            <p className="text-xs text-slate-500">
              Suivi chronologique des visites, leçons et résultats aux exercices
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Onglets de métrique */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: 'traffic', label: 'Trafic' },
                { id: 'lessons', label: 'Leçons' },
                { id: 'success', label: 'Réussite (%)' },
              ] as { id: MetricTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                  activeTab === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Période */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: '7d', label: '7j' },
                { id: '30d', label: '30j' },
                { id: '90d', label: '90j' },
                { id: 'all', label: 'Tout' },
              ] as { id: TimeSeriesRange; label: string }[]
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onRangeChange(r.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                  range === r.id
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Granularité */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: 'day', label: 'Jour' },
                { id: 'week', label: 'Semaine' },
              ] as { id: TimeSeriesGranularity; label: string }[]
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onGranularityChange(g.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                  granularity === g.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Légende + Tooltip actif (hauteur réservée pour éviter tout décalage au survol) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs min-h-8">
        <div className="flex items-center gap-4">
          {series.map((s) => (
            <div key={String(s.key)} className="flex items-center gap-1.5 font-semibold text-slate-600">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: s.color }}
              />
              <span>{s.label}</span>
            </div>
          ))}
        </div>

        {hoveredPoint ? (
          <div className="inline-flex items-center gap-3 px-3 py-1 rounded-xl bg-slate-900 text-white text-[11px] font-semibold">
            <span className="text-slate-300">{formatDateLabel(hoveredPoint.date, granularity)}</span>
            {activeTab === 'traffic' && (
              <>
                <span>Visites : {hoveredPoint.sessions}</span>
                <span>Utilisateurs : {hoveredPoint.activeUsers}</span>
                <span className="text-slate-300">({hoveredPoint.screenViews} pages vues)</span>
              </>
            )}
            {activeTab === 'lessons' && (
              <>
                <span>Ouvertes : {hoveredPoint.lessonsOpened}</span>
                <span>Complétées : {hoveredPoint.lessonsCompleted}</span>
              </>
            )}
            {activeTab === 'success' && (
              <span>
                {hoveredPoint.successRate !== null
                  ? `${hoveredPoint.successRate}% (${hoveredPoint.questionsCorrect}/${hoveredPoint.questionsTotal})`
                  : 'Aucune réponse'}
              </span>
            )}
          </div>
        ) : (
          <span className="text-[11px] text-slate-400 py-1">
            Survole un point pour voir le détail
          </span>
        )}
      </div>

      {/* Graphique SVG */}
      {loading && points.length === 0 ? (
        <div className="h-60 flex items-center justify-center text-xs text-slate-400">
          Chargement de la courbe...
        </div>
      ) : points.length === 0 ? (
        <div className="h-60 flex items-center justify-center text-xs text-slate-400">
          Aucun événement sur cette période.
        </div>
      ) : (
        <div ref={containerRef} className="relative w-full">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-60 block select-none"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            {/* Grille horizontale & axe Y */}
            {yTicks.map((tick) => {
              const y = getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray={tick === 0 ? undefined : '4 4'}
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize={10}
                    fill="#94A3B8"
                    fontWeight={600}
                  >
                    {activeTab === 'success' ? `${tick}%` : tick}
                  </text>
                </g>
              );
            })}

            {/* Étiquettes axe X */}
            {xLabelIndices.map((idx) => (
              <text
                key={points[idx].date}
                x={getX(idx)}
                y={height - 8}
                textAnchor="middle"
                fontSize={10}
                fill="#64748B"
                fontWeight={600}
              >
                {formatDateLabel(points[idx].date, granularity)}
              </text>
            ))}

            {/* Aires & Courbes */}
            {series.map((s) => {
              const { linePath, areaPath, coords } = buildPaths(s.key);
              if (!linePath) return null;
              return (
                <g key={String(s.key)}>
                  <path d={areaPath} fill={s.fill} />
                  <path
                    d={linePath}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {coords.map((c) => (
                    <circle
                      key={c.idx}
                      cx={c.x}
                      cy={c.y}
                      r={hoveredIdx === c.idx ? 5 : points.length <= 15 ? 3.5 : 2.2}
                      fill={s.color}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    />
                  ))}
                </g>
              );
            })}

            {/* Ligne verticale de survol */}
            {hoveredIdx !== null && (
              <line
                x1={getX(hoveredIdx)}
                y1={padTop}
                x2={getX(hoveredIdx)}
                y2={padTop + plotH}
                stroke="#94A3B8"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
            )}

            {/* Zones de capture souris par point */}
            {points.map((pt, idx) => {
              const colW = points.length > 1 ? plotW / (points.length - 1) : plotW;
              const x = getX(idx) - colW / 2;
              return (
                <rect
                  key={pt.date}
                  x={Math.max(padLeft - 4, x)}
                  y={padTop}
                  width={Math.max(8, colW)}
                  height={plotH}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                />
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};
