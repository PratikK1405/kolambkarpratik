import { availabilityLabel } from '../../lib/utils';

export interface Stat {
  label: string;
  value: string;
}

export function buildStats(input: {
  experienceCount: number;
  projectCount: number;
  educationDetail?: string | null;
  status?: string;
}): Stat[] {
  const stats: Stat[] = [
    { value: String(input.experienceCount), label: input.experienceCount === 1 ? 'industry role' : 'industry roles' },
    { value: String(input.projectCount), label: input.projectCount === 1 ? 'project' : 'projects' },
  ];
  const cgpaMatch = input.educationDetail?.match(/CGPA[:\s]*([\d.]+)/i);
  if (cgpaMatch?.[1]) stats.push({ value: cgpaMatch[1], label: 'CGPA / 10' });
  if (input.status) stats.push({ value: availabilityLabel(input.status), label: 'Status' });
  return stats;
}

export function StatStrip({ stats }: { stats: Stat[] }) {
  if (!stats.length) return null;
  return (
    <div className="border-y border-border bg-raised/40">
      <dl className="mx-auto grid max-w-[1100px] grid-cols-2 divide-x divide-border px-6 sm:grid-cols-4 sm:px-10">
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={`flex flex-col gap-1 px-4 py-5 first:pl-0 sm:px-6 ${index >= 2 ? 'border-t border-border sm:border-t-0' : ''}`}
          >
            <dt className="order-2 text-meta-style uppercase text-meta">{stat.label}</dt>
            <dd className="order-1 text-2xl font-medium tracking-tight text-heading sm:text-3xl">{stat.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
