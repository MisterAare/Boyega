import { useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, ChevronUp, Copy, Mail, Phone } from 'lucide-react';
import { PROFILE, SKYSCRAPER_FLOORS } from '../data/towerData';

interface FloorBarStackProps {
  activeFloorId: string;
  isExpanded: boolean;
  onSelectFloor: (floorId: string) => void;
  onToggleActiveFloor: () => void;
  onOpenContact: () => void;
}

export function FloorBarStack({
  activeFloorId,
  isExpanded,
  onSelectFloor,
  onToggleActiveFloor,
  onOpenContact,
}: FloorBarStackProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      setCopiedEmail(false);
    }
  };

  return (
    <div
      className="w-full flex flex-col gap-1.5"
      role="tablist"
      aria-label="Floor information cards"
    >
      {SKYSCRAPER_FLOORS.map((floor) => {
        const isSelected = floor.id === activeFloorId;
        const isOpen = isSelected && isExpanded;
        const hasExperienceLink = Boolean(floor.briefId);
        const isCertsFloor = floor.id === 'floor-02';

        return (
          <div
            key={floor.id}
            role="tab"
            aria-selected={isSelected}
            aria-expanded={isOpen}
            tabIndex={0}
            onClick={() => {
              if (isSelected) {
                onToggleActiveFloor();
              } else {
                onSelectFloor(floor.id);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (isSelected) {
                  onToggleActiveFloor();
                } else {
                  onSelectFloor(floor.id);
                }
              }
            }}
            className={`rounded-lg border lg:transition-all lg:duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] ${
              isOpen
                ? 'bg-white border-[#0284C7] shadow-md px-3.5 py-3 sm:px-5 sm:py-3.5'
                : isSelected
                  ? 'bg-white border-[#0284C7] px-3.5 py-2.5 lg:py-2 cursor-pointer'
                  : 'bg-white/90 border-[#D8E1EB] hover:bg-white hover:border-[#94A3B8] px-3.5 py-2 lg:py-1.5 cursor-pointer'
            }`}
          >
            {/* Compact Single-Line Floor Header */}
            <div className="flex items-center justify-between gap-3 min-h-[28px] lg:min-h-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`font-mono text-xs tabular-nums font-semibold shrink-0 ${
                    isSelected ? 'text-[#0284C7]' : 'text-[#5A6068]'
                  }`}
                >
                  F{floor.number}
                </span>
                <h3 className="font-display text-sm sm:text-[15px] font-semibold text-[#0F172A] truncate">
                  {floor.title}
                </h3>
                <span className="hidden sm:inline text-xs text-[#5A6068] truncate">
                  · {floor.discipline}
                </span>
              </div>

              <span className="text-[#5A6068] shrink-0" aria-hidden="true">
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#0284C7]" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </div>

            {/* Expanded Floor Content */}
            {isOpen && (
              <div className="mt-2.5 pt-2.5 border-t border-[#ECEEF2] space-y-3 lg:space-y-2.5">
                {/* F08 Professional Summary */}
                {floor.summaryText && (
                  <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                    {floor.summaryText}
                  </p>
                )}

                {floor.highlights && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 py-2 border-y border-[#ECEEF2]">
                    {floor.highlights.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-baseline justify-between gap-3 sm:block"
                      >
                        <p className="font-display text-base sm:text-lg font-semibold text-[#0284C7] tabular-nums">
                          {item.value}
                        </p>
                        <p className="text-[11px] text-[#5A6068] sm:mt-0.5 text-right sm:text-left">
                          {item.label}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* F07–F02 Textual Structured Entries */}
                {floor.entries && (
                  <div
                    className={
                      isCertsFloor
                        ? 'grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2'
                        : 'divide-y divide-[#F0F1F4]'
                    }
                  >
                    {floor.entries.map((entry) => (
                      <div
                        key={entry.heading}
                        className={isCertsFloor ? 'py-0.5' : 'py-2 first:pt-0 last:pb-0'}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                          <h4 className="font-display text-xs sm:text-sm font-semibold text-[#0F172A]">
                            {entry.heading}
                          </h4>
                          {entry.meta && (
                            <span className="font-mono text-[11px] text-[#5A6068] tabular-nums">
                              {entry.meta}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#475569] mt-0.5 leading-relaxed sm:leading-snug">
                          {entry.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* F01 Skills ONLY: 2-Column Visual Horizontal Skill Bars with Clean Sublabels */}
                {floor.skillBars && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 sm:gap-y-2.5">
                    {floor.skillBars.map((bar) => (
                      <div key={bar.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-[#0F172A]">{bar.label}</span>
                          <span className="font-mono tabular-nums font-semibold text-[#0284C7] shrink-0">
                            {bar.value}
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-[#E2E8F0] rounded-xs overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#0F172A] to-[#0284C7] lg:transition-all lg:duration-500 lg:ease-[cubic-bezier(0.16,1,0.3,1)]"
                            style={{ width: `${bar.percent}%` }}
                          />
                        </div>
                        {bar.sublabel && (
                          <p className="text-[11px] text-[#5A6068] leading-snug">
                            {bar.sublabel}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Contextual Floor Actions */}
                {(hasExperienceLink || floor.isSummary) && (
                  <div className="pt-0.5 flex flex-wrap items-center gap-2">
                    {hasExperienceLink && (
                      <a
                        href={PROFILE.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 text-xs font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#0284C7] lg:transition-colors whitespace-nowrap shrink-0"
                      >
                        View Full Experience
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    )}

                    {floor.isSummary && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenContact();
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 text-xs font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#0284C7] lg:transition-colors whitespace-nowrap shrink-0"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          Send Message
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyEmail();
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-medium text-[#0F172A] border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] lg:transition-colors whitespace-nowrap shrink-0 max-w-full"
                        >
                          {copiedEmail ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                              Copied Email
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{PROFILE.email}</span>
                            </>
                          )}
                        </button>

                        <a
                          href={`tel:${PROFILE.phone}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-medium text-[#0F172A] border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] lg:transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {PROFILE.phone}
                        </a>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
