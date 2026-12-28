import { Award, Star, Wrench } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardMetrics } from '../types/sheets';

interface TeamViewProps {
  metrics: DashboardMetrics;
  searchQuery: string;
}

export function TeamView({ metrics, searchQuery }: TeamViewProps) {
  const q = searchQuery.trim().toLowerCase();
  const team = q
    ? metrics.equipo.filter(
        (m) =>
          m.miembro.toLowerCase().includes(q) ||
          m.rol.toLowerCase().includes(q) ||
          m.especialidad.toLowerCase().includes(q)
      )
    : metrics.equipo;

  const avgCsat =
    team.length > 0 ? team.reduce((s, m) => s + m.csat, 0) / team.length : 0;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[20px] font-bold text-slate-50">Rendimiento del Equipo</h2>
        <p className="text-[12.5px] text-slate-400">
          Productividad individual de asesores comerciales y técnicos de taller
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {team.map((member) => (
          <div key={member.id} className="dash-card rounded-xl p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[16px] font-semibold text-slate-50">{member.miembro}</h3>
                  <p className="text-[12px] text-slate-400">{member.rol}</p>
                </div>
                {member.rol === 'Ventas' ? (
                  <Award className="h-4.5 w-4.5 text-cyan-400" />
                ) : (
                  <Wrench className="h-4.5 w-4.5 text-blue-400" />
                )}
              </div>

              <p className="mt-4 text-[24px] font-bold text-slate-50 tabular-nums">
                {member.metricDisplay}
              </p>
              <p className="mt-1 text-[11.5px] text-slate-400">{member.especialidad}</p>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800/70 space-y-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-slate-400">Satisfacción CSAT</span>
                <span className="inline-flex items-center gap-1 font-semibold text-slate-100 tabular-nums">
                  {member.csat.toFixed(1)}/5
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                </span>
              </div>
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="text-slate-400">Cumplimiento meta</span>
                <span
                  className={`font-semibold tabular-nums ${
                    member.metaCumplimiento >= 100 ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {member.metaCumplimiento}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(100, member.metaCumplimiento)}%`,
                    background:
                      member.rol === 'Ventas'
                        ? 'linear-gradient(90deg, #06B6D4, #3B82F6)'
                        : 'linear-gradient(90deg, #10B981, #34D399)',
                  }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="dash-card rounded-xl p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15px] font-semibold text-slate-100">
            Comparativa de CSAT del Equipo
          </h3>
          <span className="text-[12px] text-slate-400 tabular-nums">
            Promedio general:{' '}
            <strong className="text-amber-400">{avgCsat.toFixed(2)}/5</strong>
          </span>
        </div>

        <div className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={team} margin={{ top: 10, right: 12, left: -16, bottom: 4 }}>
              <CartesianGrid stroke="rgba(148,163,184,0.09)" vertical={false} />
              <XAxis
                dataKey="miembro"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#CBD5E1', fontSize: 12 }}
              />
              <YAxis
                domain={[4, 5]}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 11 }}
              />
              <Tooltip
                formatter={(v: unknown) => [`${Number(v ?? 0).toFixed(1)}/5`, 'CSAT']}
                contentStyle={{
                  backgroundColor: '#0F172A',
                  border: '1px solid rgba(148,163,184,0.25)',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="csat" fill="#18C4E0" radius={[4, 4, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
