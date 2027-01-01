import { Globe, Play, Square } from 'lucide-react';
import { getStrings } from '../data/i18n';
import type { Lang, NavTab } from '../types/blocks';

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  lang: Lang;
  onToggleLang: () => void;
  isRunning: boolean;
  onRun: () => void;
  onStop: () => void;
}

export function TopBar({
  activeTab,
  onSelectTab,
  lang,
  onToggleLang,
  isRunning,
  onRun,
  onStop,
}: TopBarProps) {
  const s = getStrings(lang);
  const navItems: { id: NavTab; label: string }[] = [
    { id: 'workspace', label: s.navWorkspace },
    { id: 'samples', label: s.navSamples },
    { id: 'specs', label: s.navSpecs },
    { id: 'qa', label: s.navQa },
  ];

  return (
    <div className="shrink-0 bg-[#fffcf6]">
      <header className="h-[60px] px-4 md:px-5 border-b-2 border-[#1e1b18] flex items-center justify-between gap-4">
        {/* Left: Brand */}
        <button
          type="button"
          onClick={() => onSelectTab('workspace')}
          className="font-display font-extrabold text-[20px] leading-none text-[#1e1b18] whitespace-nowrap shrink-0 cursor-pointer focus-ring rounded px-1 py-1"
        >
          {s.brand}
        </button>

        {/* Center: Primary Navigation Links (desktop) */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-6 h-full">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative h-full px-1 flex items-center text-[14px] whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-ring ${
                  active
                    ? 'font-bold text-[#1e1b18]'
                    : 'font-medium text-[#574e45] hover:text-[#1e1b18]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 inset-x-0 h-[3px] bg-[#0f7a58]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Language toggle + Run/Stop */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            aria-label={s.langToggleAria}
            className="press-btn h-[38px] px-3 bg-[#ebe1d0] text-[#1e1b18] text-[13px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{s.langToggle}</span>
          </button>

          {isRunning ? (
            <button
              type="button"
              onClick={onStop}
              className="press-btn h-[38px] px-4 bg-[#bd2d46] hover:bg-[#922035] text-[#fffcf6] text-[13px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>{s.stop}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRun}
              className="press-btn h-[38px] px-4 bg-[#0f7a58] hover:bg-[#0a5f44] text-[#fffcf6] text-[13px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>{s.run}</span>
            </button>
          )}
        </div>
      </header>

      {/* Narrow viewport (<768px) navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden h-[44px] px-2 border-b-2 border-[#1e1b18] bg-[#fffcf6] items-center justify-around gap-1 overflow-x-auto"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative h-full px-2.5 flex items-center text-[13px] whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'font-bold text-[#1e1b18]' : 'font-medium text-[#574e45]'
              }`}
            >
              {item.label}
              {active && (
                <span aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[3px] bg-[#0f7a58]" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
