import { Scale } from 'lucide-react';
import { LEGAL_DISCLAIMER } from '../utils/reportExporter';

export function DisclaimerBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="note"
      aria-label="Legal Counsel Disclaimer"
      className={`border border-slate-200 bg-white text-slate-700 ${
        compact ? 'px-4 py-2.5 text-xs' : 'px-5 py-3.5 text-sm'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <Scale className="mt-0.5 h-4 w-4 shrink-0 text-blue-800" aria-hidden="true" />
        <p className="leading-relaxed">
          <span className="font-semibold text-slate-900">Compliance Engineering Notice: </span>
          {LEGAL_DISCLAIMER}
        </p>
      </div>
    </div>
  );
}
