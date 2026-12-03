import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Mail,
  MessageSquare,
  Phone,
  X,
} from 'lucide-react';
import { OUTER_HUTS, PROFILE, VillageStop } from '../data/villageData';

interface HutDetailDrawerProps {
  stop: VillageStop | null;
  onClose: () => void;
  onWalkToStop: (stopId: string) => void;
  onOpenContactModal: () => void;
}

export function HutDetailDrawer({
  stop,
  onClose,
  onWalkToStop,
  onOpenContactModal,
}: HutDetailDrawerProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  if (!stop) return null;

  const currentIdx = OUTER_HUTS.findIndex((h) => h.id === stop.id);
  const prevHut =
    currentIdx >= 0
      ? OUTER_HUTS[(currentIdx - 1 + OUTER_HUTS.length) % OUTER_HUTS.length]
      : OUTER_HUTS[OUTER_HUTS.length - 1];
  const nextHut =
    currentIdx >= 0 ? OUTER_HUTS[(currentIdx + 1) % OUTER_HUTS.length] : OUTER_HUTS[0];

  const handleCopyEmail = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(PROFILE.email).catch(() => {});
    }
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 1800);
  };

  return (
    <aside
      aria-label={`${stop.title} details`}
      className="fixed z-30 left-2 right-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] max-h-[58dvh] sm:left-auto sm:top-20 sm:right-3.5 sm:bottom-3.5 sm:w-[340px] md:w-[380px] lg:w-[416px] sm:max-h-none flex flex-col bg-[#FAFDF8] border border-[#D8E2D0] rounded-2xl shadow-2xl overflow-hidden"
    >
      {/* Mobile Sheet Handle */}
      <div className="sm:hidden pt-2 pb-0.5 flex justify-center bg-white shrink-0">
        <span className="w-10 h-1 rounded-full bg-[#D5E0CD]" />
      </div>

      {/* Header */}
      <div className="px-4 sm:px-5 pt-2.5 sm:pt-4 pb-3 border-b border-[#E5ECE0] flex items-start justify-between gap-3 bg-white shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-mono text-[11px] font-semibold text-white shrink-0 ${
                stop.isContactHub ? 'bg-[#C86D3B]' : 'bg-[#2F6B2D]'
              }`}
            >
              {stop.code}
            </span>
            <span className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-[#52604D] truncate">
              {stop.discipline}
            </span>
          </div>
          <h2 className="font-display text-base sm:text-lg md:text-xl font-semibold text-[#172114] mt-1 leading-snug">
            {stop.title}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close house details"
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[#DCE5D5] flex items-center justify-center text-[#172114] hover:bg-[#EFF5EA] transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="drawer-scroll flex-1 overflow-y-auto px-4 sm:px-5 py-3.5 sm:py-4 space-y-3.5 sm:space-y-4">
        {stop.summaryText && (
          <p className="text-xs sm:text-sm leading-relaxed text-[#2D3B29]">{stop.summaryText}</p>
        )}

        {stop.highlights && (
          <div className="grid grid-cols-1 min-[400px]:grid-cols-3 gap-2">
            {stop.highlights.map((h) => (
              <div
                key={h.label}
                className="rounded-xl bg-white border border-[#E2EAD9] px-3 py-2 sm:py-2.5"
              >
                <div className="font-display text-sm sm:text-base font-bold text-[#2F6B2D] break-words">
                  {h.value}
                </div>
                <div className="text-[11px] text-[#52604D] mt-0.5 leading-snug">{h.label}</div>
              </div>
            ))}
          </div>
        )}

        {stop.isContactHub && (
          <div className="space-y-2 pt-0.5">
            <a
              href={`tel:${PROFILE.phone}`}
              className="flex items-center justify-between gap-3 rounded-xl bg-white border border-[#E2EAD9] px-3.5 py-2.5 hover:border-[#2F6B2D] transition-colors"
            >
              <span className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#172114]">
                <Phone className="w-4 h-4 text-[#2F6B2D]" />
                <span className="font-mono tabular-nums">{PROFILE.phone}</span>
              </span>
              <span className="text-xs text-[#2F6B2D] font-medium">Call</span>
            </a>

            <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#E2EAD9] px-3.5 py-2.5">
              <a
                href={`mailto:${PROFILE.email}`}
                className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#172114] truncate hover:text-[#2F6B2D]"
              >
                <Mail className="w-4 h-4 text-[#2F6B2D] shrink-0" />
                <span className="truncate">{PROFILE.email}</span>
              </a>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#52604D] hover:text-[#172114] shrink-0 px-2 py-1 rounded-md hover:bg-[#F0F5EC]"
              >
                {copiedEmail ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#2F6B2D]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {stop.entries && (
          <div className="space-y-2.5 sm:space-y-3">
            {stop.entries.map((entry) => (
              <div
                key={entry.heading}
                className="rounded-xl bg-white border border-[#E2EAD9] px-3.5 py-2.5 sm:py-3"
              >
                <h3 className="font-display text-xs sm:text-sm font-semibold text-[#172114] leading-snug">
                  {entry.heading}
                </h3>
                {entry.meta && (
                  <p className="text-[10px] sm:text-[11px] font-mono text-[#5B6B56] mt-0.5">
                    {entry.meta}
                  </p>
                )}
                <p className="text-xs sm:text-[13px] text-[#354430] leading-relaxed mt-1.5">
                  {entry.detail}
                </p>
              </div>
            ))}
          </div>
        )}

        {stop.skillBars && (
          <div className="space-y-2.5">
            {stop.skillBars.map((bar) => (
              <div
                key={bar.label}
                className="rounded-xl bg-white border border-[#E2EAD9] px-3.5 py-2.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-xs sm:text-sm font-semibold text-[#172114]">
                    {bar.label}
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#2F6B2D] tabular-nums">
                    {bar.value}
                  </span>
                </div>
                {bar.sublabel && (
                  <p className="text-[11px] text-[#52604D] mt-0.5">{bar.sublabel}</p>
                )}
                <div className="mt-2 h-2 w-full rounded-full bg-[#E8EFE2] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#3A7D38]"
                    style={{ width: `${bar.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Primary Contextual Actions */}
        <div className="pt-0.5 flex flex-wrap gap-2">
          {stop.briefId && (
            <a
              href={PROFILE.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-w-[165px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#172114] text-white text-xs sm:text-sm font-medium hover:bg-[#2F6B2D] transition-colors"
            >
              View Full Experience
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          <button
            type="button"
            onClick={onOpenContactModal}
            className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
              stop.briefId
                ? 'bg-[#EFF5EA] text-[#172114] border border-[#D4E1CC] hover:bg-[#E2EDD9]'
                : 'flex-1 bg-[#172114] text-white hover:bg-[#2F6B2D]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Write to me
          </button>

          {stop.isContactHub && (
            <a
              href={PROFILE.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#EFF5EA] text-[#172114] border border-[#D4E1CC] text-xs sm:text-sm font-medium hover:bg-[#E2EDD9] transition-colors"
            >
              LinkedIn
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* House-to-house Tour Footer */}
      <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-t border-[#E5ECE0] bg-white flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onWalkToStop(prevHut.id)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#2D3B29] hover:bg-[#EFF5EA] transition-colors min-w-0"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate max-w-[85px] sm:max-w-[115px]">{prevHut.shortLabel}</span>
        </button>

        <span className="text-[11px] font-mono text-[#6B7A65] shrink-0">
          {currentIdx >= 0 ? `${currentIdx + 1} / ${OUTER_HUTS.length}` : 'Hub'}
        </span>

        <button
          type="button"
          onClick={() => onWalkToStop(nextHut.id)}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium text-[#172114] bg-[#EFF5EA] hover:bg-[#E0ECD7] transition-colors min-w-0"
        >
          <span className="truncate max-w-[100px] sm:max-w-[135px]">Next: {nextHut.shortLabel}</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>
    </aside>
  );
}
