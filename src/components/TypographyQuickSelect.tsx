import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Check, ChevronDown, Type} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {FONT_PAIRINGS} from '../data/palettes';
import {useLanguage} from '../i18n/LanguageContext';
import type {FontCategory, FontPairingId} from '../types/card';

type FilterCategory = 'all' | FontCategory;

const CATEGORY_ORDER: FontCategory[] = ['serif', 'grotesque', 'mono'];

interface TypographyQuickSelectProps {
  value: FontPairingId;
  previewName?: string;
  onSelect: (id: FontPairingId) => void;
  onPreviewChange?: (id: FontPairingId | null) => void;
}

/**
 * Quick-select typography pairing dropdown with Serif, Grotesque, and Mono filters,
 * live font specimens, and non-destructive card preview on hover or keyboard navigation.
 */
export const TypographyQuickSelect: React.FC<TypographyQuickSelectProps> = ({
  value,
  previewName,
  onSelect,
  onPreviewChange,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const {t} = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<FilterCategory>('all');
  const [highlightedId, setHighlightedId] = useState<FontPairingId>(value);
  const containerRef = useRef<HTMLDivElement>(null);

  const categoryLabels: Record<FilterCategory, string> = {
    all: t.typoCatAll,
    serif: t.typoCatSerif,
    grotesque: t.typoCatGrotesque,
    mono: t.typoCatMono,
  };

  const selectedPair =
    FONT_PAIRINGS.find((p) => p.id === value) ?? FONT_PAIRINGS[0];

  const visiblePairings = useMemo(() => {
    if (filter === 'all') return FONT_PAIRINGS;
    return FONT_PAIRINGS.filter((p) => p.category === filter);
  }, [filter]);

  const groupedPairings = useMemo(() => {
    if (filter !== 'all') {
      return [{category: filter, items: visiblePairings}];
    }
    return CATEGORY_ORDER.map((category) => ({
      category,
      items: FONT_PAIRINGS.filter((p) => p.category === category),
    })).filter((group) => group.items.length > 0);
  }, [filter, visiblePairings]);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        onPreviewChange?.(null);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        onPreviewChange?.(null);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onPreviewChange]);

  const closeDropdown = () => {
    setIsOpen(false);
    onPreviewChange?.(null);
  };

  const handleToggle = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setHighlightedId(value);
      } else {
        onPreviewChange?.(null);
      }
      return next;
    });
  };

  const handleCommit = (id: FontPairingId) => {
    onSelect(id);
    setHighlightedId(id);
    setIsOpen(false);
    onPreviewChange?.(null);
  };

  const handleHighlight = (id: FontPairingId) => {
    setHighlightedId(id);
    onPreviewChange?.(id);
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setHighlightedId(value);
        return;
      }
      const list = visiblePairings;
      if (list.length === 0) return;
      const currentIdx = list.findIndex((p) => p.id === highlightedId);
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const nextIdx =
        currentIdx === -1 ? 0 : (currentIdx + delta + list.length) % list.length;
      handleHighlight(list[nextIdx].id);
    } else if (event.key === 'Enter' && isOpen) {
      event.preventDefault();
      handleCommit(highlightedId);
    }
  };

  const sampleText = (previewName || '').trim() || t.typoPreviewFallback;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={t.typoAriaLabel}
        onClick={handleToggle}
        onKeyDown={handleTriggerKeyDown}
        className={`w-full rounded-xl border px-3 py-2 flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
          isOpen
            ? 'border-[#1E2D2A] bg-white'
            : 'border-[#DCE0E5] bg-[#FAFBFD] hover:border-[#C2C9D1] hover:bg-white'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg border border-[#E2E6EA] bg-white flex items-center justify-center shrink-0 text-[#1E2D2A]">
            <span
              className="text-sm font-semibold leading-none"
              style={{fontFamily: selectedPair.displayFamily}}
            >
              Aa
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-semibold text-[#171A1D] truncate">
                {selectedPair.name}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-[#5A626A]">
              <Type className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{categoryLabels[selectedPair.category]}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{selectedPair.sampleLabel}</span>
            </div>
          </div>
        </div>

        <ChevronDown
          className={`w-4 h-4 text-[#5A626A] shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#1E2D2A]' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="typography-quick-dropdown"
            initial={prefersReducedMotion ? false : {opacity: 0, y: -4, scale: 0.99}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4, scale: 0.99}}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.14,
              ease: [0.16, 1, 0.3, 1],
            }}
            onMouseLeave={() => onPreviewChange?.(null)}
            className="absolute left-0 right-0 mt-1.5 z-40 rounded-xl border border-[#DCE0E5] bg-white shadow-lg overflow-hidden"
          >
            {/* Category Filter Segmented Bar */}
            <div className="p-2 border-b border-[#ECEFF2] bg-[#FAFBFD]">
              <div
                role="group"
                aria-label={t.typoFilterAria}
                className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]"
              >
                {(['all', 'serif', 'grotesque', 'mono'] as const).map((cat) => {
                  const active = filter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setFilter(cat);
                        const firstMatch =
                          cat === 'all'
                            ? FONT_PAIRINGS[0]
                            : FONT_PAIRINGS.find((p) => p.category === cat);
                        if (firstMatch) {
                          setHighlightedId(firstMatch.id);
                        }
                      }}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#171A1D] shadow-xs'
                          : 'text-[#5A626A] hover:text-[#171A1D]'
                      }`}
                    >
                      {categoryLabels[cat]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Font Pairing Options */}
            <div
              role="listbox"
              aria-label={t.typoListAria}
              className="max-h-72 overflow-y-auto p-1.5 flex flex-col gap-2"
            >
              {groupedPairings.map((group) => (
                <div key={group.category} className="flex flex-col gap-1">
                  <div className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B747D]">
                    {categoryLabels[group.category]}
                  </div>
                  {group.items.map((pair) => {
                    const isSelected = pair.id === value;
                    const isHighlighted = pair.id === highlightedId;
                    return (
                      <button
                        key={pair.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => handleHighlight(pair.id)}
                        onFocus={() => handleHighlight(pair.id)}
                        onClick={() => handleCommit(pair.id)}
                        className={`w-full rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#1E2D2A] bg-[#F4F7F6]'
                            : isHighlighted
                              ? 'border-[#DCE0E5] bg-[#FAFBFD]'
                              : 'border-transparent hover:bg-[#FAFBFD]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-md border border-[#E2E6EA] bg-white flex items-center justify-center shrink-0 text-[#1E2D2A]">
                            <span
                              className="text-sm font-semibold leading-none"
                              style={{fontFamily: pair.displayFamily}}
                            >
                              Aa
                            </span>
                          </div>
                          <div className="min-w-0">
                            <div
                              className="text-xs font-semibold text-[#171A1D] truncate"
                              style={{fontFamily: pair.displayFamily}}
                            >
                              {sampleText}
                            </div>
                            <div
                              className="text-[10px] text-[#5A626A] truncate"
                              style={{fontFamily: pair.bodyFamily}}
                            >
                              {pair.name} · {pair.sampleLabel}
                            </div>
                          </div>
                        </div>

                        {isSelected ? (
                          <Check
                            className="w-3.5 h-3.5 text-[#1E2D2A] shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <span className="text-[10px] font-medium text-[#6B747D] shrink-0">
                            {categoryLabels[pair.category]}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="px-3 py-1.5 border-t border-[#ECEFF2] bg-[#FAFBFD] flex items-center justify-between text-[10px] text-[#6B747D]">
              <span>{t.typoHoverHint}</span>
              <button
                type="button"
                onClick={closeDropdown}
                className="font-medium text-[#171A1D] hover:underline cursor-pointer"
              >
                {t.closeLabel}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
