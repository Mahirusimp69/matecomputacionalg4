import { ReactNode } from 'react';

interface Props {
  step: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
  accent?: string;
}

export default function StepCard({ step, title, subtitle, children, accent = 'bg-blue-600' }: Props) {
  return (
    <div className="bg-white rounded-2xl shadow-md border border-gray-100 overflow-hidden">
      <div className={`${accent} px-6 py-4`}>
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-8 h-8 rounded-full bg-white/20 text-white font-bold text-sm">
            {step}
          </span>
          <div>
            <h2 className="text-white font-semibold text-base leading-tight">{title}</h2>
            {subtitle && <p className="text-white/70 text-xs mt-0.5">{subtitle}</p>}
          </div>
        </div>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}
