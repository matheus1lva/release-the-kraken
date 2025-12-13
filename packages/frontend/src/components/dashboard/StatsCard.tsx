interface StatsCardProps {
  title: string;
  value: number;
  icon: string;
  gradient: string;
}

export function StatsCard({ title, value, icon, gradient }: StatsCardProps) {
  return (
    <div className="relative bg-slate-800 rounded-xl border border-slate-700 p-6 overflow-hidden group hover:scale-105 transition-transform duration-200">
      <div
        className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-5 group-hover:opacity-10 transition-opacity`}
      />
      <div className="relative flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-400 font-medium mb-1">{title}</p>
          <p className="text-3xl font-bold text-slate-100">{value}</p>
        </div>
        <div className={`text-4xl bg-gradient-to-br ${gradient} p-3 rounded-lg shadow-lg`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
