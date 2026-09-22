type StatCardProps = {
  icon: React.ReactNode;
  value: React.ReactNode;
  label: string;
};

export default function StatCard({ icon, value, label }: StatCardProps) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-ui border border-hairline bg-page px-3 py-4 text-center">
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-soft text-ink">
        {icon}
      </div>
      <p className="text-base font-medium leading-none text-ink tnum">{value}</p>
      <p className="text-[0.6875rem] font-medium leading-none text-muted">{label}</p>
    </div>
  );
}
