type StatCardProps = {
  icon: React.ReactNode;
  value: React.ReactNode;
  label: string;
};

export default function StatCard({ icon, value, label }: StatCardProps) {
  return (
    <div className="flex-shrink-0 w-[104px] rounded-xl bg-white border border-hairline px-3 py-3 flex flex-col items-center gap-1.5 text-center">
      <div className="w-8 h-8 rounded-full bg-surface flex items-center justify-center text-ink">
        {icon}
      </div>
      <p className="text-base font-extrabold text-ink leading-none">{value}</p>
      <p className="text-[11px] font-medium text-muted leading-none">{label}</p>
    </div>
  );
}
