export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'blue', // blue | emerald | amber | red | slate | indigo
  onClick,
}) {
  const toneMap = {
    blue: 'bg-blue-50 text-[#2563EB]',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
    slate: 'bg-slate-100 text-slate-700',
    indigo: 'bg-indigo-50 text-indigo-600',
  }

  const Wrapper = onClick ? 'button' : 'div'

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full text-left bg-white border border-slate-200 rounded-xl p-5 shadow-xs ${
        onClick ? 'hover:border-blue-300 hover:shadow-sm transition-shadow' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wide leading-snug">
          {title}
        </p>
        {Icon && (
          <div className={`p-2 rounded-lg shrink-0 ${toneMap[tone] || toneMap.blue}`}>
            <Icon size={18} />
          </div>
        )}
      </div>

      <h3 className="text-2xl font-bold mt-3 text-[#172554] tabular-nums truncate">{value}</h3>

      {subtitle && <p className="text-xs text-slate-500 mt-1.5 truncate">{subtitle}</p>}
    </Wrapper>
  )
}
