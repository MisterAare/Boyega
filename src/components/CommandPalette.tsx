import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  Check,
  Compass,
  Copy,
  Eye,
  FileText,
  FolderGit2,
  LayoutGrid,
  Link2,
  Mail,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { PROFILE, VILLAGE_STOPS } from '../data/villageData';
import { EraTheme } from '../utils/townTheme';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  theme: EraTheme;
  activeStopId: string | null;
  onSelectStop: (stopId: string) => void;
  onOpenIndex: () => void;
  onOpenResume: () => void;
  onOpenContact: () => void;
  onToggleTour: () => void;
  onSwitchToPov: () => void;
  onResetView: () => void;
  onCopyShareLink: () => void;
}

interface CommandItem {
  id: string;
  group: 'Quick Actions' | 'Sections' | 'Projects & Dashboards' | 'Credentials';
  title: string;
  subtitle: string;
  keywords: string;
  icon: 'pin' | 'chart' | 'ml' | 'cert' | 'grid' | 'cv' | 'mail' | 'link' | 'pov' | 'reset';
  run: () => void;
}

export function CommandPalette({
  isOpen,
  onClose,
  theme,
  activeStopId,
  onSelectStop,
  onOpenIndex,
  onOpenResume,
  onOpenContact,
  onSwitchToPov,
  onResetView,
  onCopyShareLink,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const allItems = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [
      {
        id: 'act-reset',
        group: 'Quick Actions',
        title: 'Overview (Default View)',
        subtitle: 'Return camera to the default fleet overview',
        keywords: 'overview default reset home camera view',
        icon: 'reset',
        run: () => {
          onClose();
          onResetView();
        },
      },
      {
        id: 'act-index',
        group: 'Quick Actions',
        title: 'Open Portfolio Index',
        subtitle: 'Browse all sections, dashboards, ML projects & CV links',
        keywords: 'index directory 2d summary metrics portfolio recruiter',
        icon: 'grid',
        run: () => {
          onClose();
          onOpenIndex();
        },
      },
      {
        id: 'act-cv',
        group: 'Quick Actions',
        title: 'Open Resume / Printable CV',
        subtitle: 'Filterable tracks, PDF download & clean print layout',
        keywords: 'cv resume pdf download print experience',
        icon: 'cv',
        run: () => {
          onClose();
          onOpenResume();
        },
      },
      {
        id: 'act-contact',
        group: 'Quick Actions',
        title: 'Contact Aare / Send Inquiry',
        subtitle: `${PROFILE.email} · ${PROFILE.phone}`,
        keywords: 'contact email phone whatsapp hire message linkedin',
        icon: 'mail',
        run: () => {
          onClose();
          onOpenContact();
        },
      },
      {
        id: 'act-share',
        group: 'Quick Actions',
        title: activeStopId ? 'Copy Direct Link to Section' : 'Copy Portfolio Share Link',
        subtitle: 'Opens directly to this portfolio view',
        keywords: 'share link url copy deep link',
        icon: 'link',
        run: () => {
          onCopyShareLink();
          setCopiedKey('act-share');
          setTimeout(() => setCopiedKey(null), 1500);
        },
      },
      {
        id: 'act-copy-email',
        group: 'Quick Actions',
        title: 'Copy Email Address',
        subtitle: PROFILE.email,
        keywords: 'email copy address contact recruiter hire',
        icon: 'mail',
        run: () => {
          if (navigator.clipboard) {
            navigator.clipboard.writeText(PROFILE.email).catch(() => {});
          }
          setCopiedKey('act-copy-email');
          setTimeout(() => setCopiedKey(null), 1500);
        },
      },
      {
        id: 'act-pov',
        group: 'Quick Actions',
        title: 'Launch Strike Group Demo',
        subtitle: 'Scramble a carrier jet, destroyer missile, and supply helicopter',
        keywords: 'air show launch demo jet missile helicopter',
        icon: 'pov',
        run: () => {
          onClose();
          onSwitchToPov();
        },
      },
    ];

    for (const stop of VILLAGE_STOPS) {
      const entryText = (stop.entries ?? []).map((e) => `${e.heading} ${e.detail}`).join(' ');
      items.push({
        id: `stop-${stop.id}`,
        group: 'Sections',
        title: `${stop.code} · ${stop.title}`,
        subtitle: stop.discipline,
        keywords: `${stop.shortLabel} ${stop.navLabel} ${stop.summaryText ?? ''} ${entryText}`,
        icon: 'pin',
        run: () => {
          onClose();
          onSelectStop(stop.id);
        },
      });
    }

    for (const stop of VILLAGE_STOPS) {
      if (!stop.projects) continue;
      for (const proj of stop.projects) {
        items.push({
          id: `proj-${proj.title}`,
          group: 'Projects & Dashboards',
          title: proj.title,
          subtitle: `${proj.tool} · ${stop.shortLabel}`,
          keywords: `${proj.description} ${proj.tool}`,
          icon: stop.id === 'ml-projects' ? 'ml' : 'chart',
          run: () => {
            onClose();
            onSelectStop(stop.id);
          },
        });
      }
    }

    const certStop = VILLAGE_STOPS.find((s) => s.id === 'certifications');
    for (const entry of certStop?.entries ?? []) {
      items.push({
        id: `cert-${entry.heading}`,
        group: 'Credentials',
        title: entry.heading,
        subtitle: entry.detail,
        keywords: `certification credential ${entry.detail}`,
        icon: 'cert',
        run: () => {
          onClose();
          onSelectStop('certifications');
        },
      });
    }

    return items;
  }, [
    activeStopId,
    onClose,
    onCopyShareLink,
    onOpenContact,
    onOpenIndex,
    onOpenResume,
    onResetView,
    onSelectStop,
    onSwitchToPov,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 22);
    const terms = q.split(/\s+/);
    return allItems.filter((item) => {
      const hay = `${item.title} ${item.subtitle} ${item.keywords} ${item.group}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [allItems, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const activeEl = listRef.current?.querySelector(`[data-cmd-idx="${selectedIndex}"]`);
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, selectedIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((idx) => (filtered.length ? (idx + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((idx) => (filtered.length ? (idx - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        filtered[selectedIndex].run();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, filtered, selectedIndex, onClose]);

  if (!isOpen) return null;

  const grouped = new Map<CommandItem['group'], { item: CommandItem; flatIdx: number }[]>();
  filtered.forEach((item, flatIdx) => {
    const list = grouped.get(item.group) ?? [];
    list.push({ item, flatIdx });
    grouped.set(item.group, list);
  });

  const renderIcon = (kind: CommandItem['icon']) => {
    const cls = 'w-4 h-4 shrink-0';
    switch (kind) {
      case 'chart': return <BarChart3 className={cls} />;
      case 'ml': return <FolderGit2 className={cls} />;
      case 'cert': return <Award className={cls} />;
      case 'grid': return <LayoutGrid className={cls} />;
      case 'cv': return <FileText className={cls} />;
      case 'mail': return <Mail className={cls} />;
      case 'link': return <Link2 className={cls} />;
      case 'pov': return <Eye className={cls} />;
      case 'reset': return <Compass className={cls} />;
      default: return <MapPin className={cls} />;
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center pt-[6vh] sm:pt-[11vh] px-2.5 sm:px-4 max-md:bg-slate-900/60 md:bg-slate-900/45 md:backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Search portfolio and quick actions"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-xl ${theme.surfaceBg} border ${theme.border} rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82dvh] sm:max-h-[76dvh]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`flex items-center gap-2.5 px-4 py-3 border-b ${theme.border} ${theme.panelBg}`}>
          <Search className={`w-4 h-4 ${theme.mutedInk} shrink-0`} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search sections, Power BI, SQL, Prophet, Sparkle MFB, or actions..."
            className={`w-full bg-transparent text-sm ${theme.ink} placeholder:opacity-55 focus:outline-none`}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className={`text-xs px-2 py-0.5 rounded-md ${theme.softBg} ${theme.mutedInk}`}
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className={`p-1 rounded-lg ${theme.softHover} ${theme.mutedInk} shrink-0`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div ref={listRef} className="drawer-scroll flex-1 overflow-y-auto p-2 space-y-2.5">
          {filtered.length === 0 ? (
            <div className={`py-10 text-center text-sm ${theme.mutedInk}`}>
              No matching sections, projects, or actions for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            Array.from(grouped.entries()).map(([groupName, entries]) => (
              <div key={groupName}>
                <div className={`px-2.5 py-1 text-[10px] font-semibold tracking-wider uppercase ${theme.mutedInk}`}>
                  {groupName}
                </div>
                <div className="space-y-0.5">
                  {entries.map(({ item, flatIdx }) => {
                    const active = flatIdx === selectedIndex;
                    const justCopied = copiedKey === item.id;
                    return (
                      <button
                        key={item.id}
                        data-cmd-idx={flatIdx}
                        type="button"
                        onMouseEnter={() => setSelectedIndex(flatIdx)}
                        onClick={item.run}
                        className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition-colors ${
                          active
                            ? `${theme.accentBg} text-white`
                            : `${theme.ink} ${theme.softHover}`
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 ${
                            active ? 'bg-white/20 text-white' : `${theme.softBg} ${theme.accentText}`
                          }`}
                        >
                          {justCopied ? <Check className="w-4 h-4" /> : renderIcon(item.icon)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs sm:text-sm font-medium truncate">
                            {justCopied ? 'Copied to clipboard' : item.title}
                          </span>
                          <span
                            className={`block text-[11px] truncate ${
                              active ? 'text-white/80' : theme.mutedInk
                            }`}
                          >
                            {item.subtitle}
                          </span>
                        </span>
                        {item.id === 'act-share' || item.id === 'act-copy-email' ? (
                          <Copy className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white/85' : 'opacity-40'}`} />
                        ) : (
                          <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white/85' : 'opacity-30'}`} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className={`px-4 py-2 border-t ${theme.border} ${theme.panelBg} flex items-center justify-between text-[11px] ${theme.mutedInk}`}>
          <span className="hidden sm:inline-flex items-center gap-3">
            <span><kbd className="font-mono px-1 py-0.5 rounded bg-slate-100 border border-slate-200">↑↓</kbd> navigate</span>
            <span><kbd className="font-mono px-1 py-0.5 rounded bg-slate-100 border border-slate-200">Enter</kbd> open</span>
            <span><kbd className="font-mono px-1 py-0.5 rounded bg-slate-100 border border-slate-200">Esc</kbd> close</span>
          </span>
          <span className="sm:hidden">Tap any result to open</span>
          <span className="font-mono tabular-nums">{filtered.length} results</span>
        </div>
      </div>
    </div>
  );
}
