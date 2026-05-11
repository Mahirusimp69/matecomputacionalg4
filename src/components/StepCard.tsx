import { ReactNode } from 'react';

interface Props {
  step: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
  accent?: string;
}

/** Tarjeta de paso del flujo (numerada) con titulo, subtitulo y contenido arbitrario. */
export default function StepCard({ step, title, subtitle, children, accent = 'bg-blue-600' }: Props) {
  return (
    <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800 rounded-2xl p-6 shadow-xl transition-all hover:border-blue-500/50">
      <div className="flex items-center gap-4 mb-4">
        <span className={`flex items-center justify-center w-10 height-10 rounded-full ${accent} text-white font-bold shadow-lg shadow-blue-500/20`}>
          {step}
        </span>
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">{title}</h2>
          <p className="text-slate-400 text-sm">{subtitle}</p>
        </div>
      </div>
      {children}
    </div>
  );
}
