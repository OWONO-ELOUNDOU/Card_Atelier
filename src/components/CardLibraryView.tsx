import React, {useState} from 'react';
import {Cloud, Copy, Link2, Plus, Search, Trash2, Upload} from 'lucide-react';
import type {User} from 'firebase/auth';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {CARD_DIMENSIONS, CURATED_PALETTES, STARTER_PRESETS} from '../data/palettes';
import {useLanguage} from '../i18n/LanguageContext';
import type {CardDesignConfig, ColorPalette} from '../types/card';
import {BusinessCardFront} from './BusinessCardFront';
import {ConfirmDialog} from './ConfirmDialog';

interface CardLibraryViewProps {
  cards: CardDesignConfig[];
  activeCardId: string;
  publicShareMap: Record<string, string>;
  user: User | null;
  isSyncing: boolean;
  onSelectCard: (id: string) => void;
  onCreateBlankCard: () => void;
  onStartRedesignUpload: () => void;
  onDuplicateCard: (id: string) => void;
  onDeleteCard: (id: string) => void;
  onLoadTemplate: (preset: CardDesignConfig) => void;
  onOpenAccount: () => void;
}

type OriginFilter = 'all' | 'created' | 'redesigned';

function resolveCardPalette(card: CardDesignConfig): ColorPalette {
  if (card.useCustomPalette && card.customPalette) {
    return card.customPalette;
  }
  return (
    CURATED_PALETTES.find((p) => p.id === card.paletteId) ?? CURATED_PALETTES[0]
  );
}

/**
 * Cloud and local card management view displaying all created and redesigned cards
 * with origin filters, search, duplication, confirmed deletion, live-link badges, and templates.
 */
export const CardLibraryView: React.FC<CardLibraryViewProps> = ({
  cards,
  activeCardId,
  publicShareMap,
  user,
  isSyncing,
  onSelectCard,
  onCreateBlankCard,
  onStartRedesignUpload,
  onDuplicateCard,
  onDeleteCard,
  onLoadTemplate,
  onOpenAccount,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const {t} = useLanguage();
  const [query, setQuery] = useState('');
  const [originFilter, setOriginFilter] = useState<OriginFilter>('all');
  const [pendingDeleteCard, setPendingDeleteCard] = useState<CardDesignConfig | null>(null);

  const normalizedQuery = query.trim().toLowerCase();
  const filteredCards = cards.filter((card) => {
    const source = card.sourceType === 'redesigned' ? 'redesigned' : 'created';
    if (originFilter !== 'all' && source !== originFilter) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = [
      card.data.fullName,
      card.data.companyName,
      card.data.primaryRole,
      card.title,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const createdCount = cards.filter(
    (c) => (c.sourceType ?? 'created') === 'created',
  ).length;
  const redesignedCount = cards.filter(
    (c) => c.sourceType === 'redesigned',
  ).length;

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#171A1D]">
            {t.libraryTitle}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#5A626A]">
            <span>{t.libraryTotal(cards.length)}</span>
            <span aria-hidden="true">·</span>
            <span>{t.libraryCreated(createdCount)}</span>
            <span aria-hidden="true">·</span>
            <span>{t.libraryRedesigned(redesignedCount)}</span>
            <span aria-hidden="true">·</span>
            {user?.emailVerified ? (
              <span className="inline-flex items-center gap-1.5 text-[#1E2D2A] font-medium">
                <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isSyncing ? t.librarySyncing : t.librarySynced}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={onOpenAccount}
                className="font-medium text-[#1E2D2A] hover:underline cursor-pointer"
              >
                {t.librarySignInSync}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[#6B747D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.librarySearchPlaceholder}
              aria-label={t.librarySearchPlaceholder}
              className="pl-8 pr-3 py-2 rounded-lg border border-[#DCE0E5] bg-white text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:outline-none w-44"
            />
          </div>

          <button
            type="button"
            onClick={onStartRedesignUpload}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.libraryRedesignUpload}</span>
          </button>

          <button
            type="button"
            onClick={onCreateBlankCard}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.libraryNewCard}</span>
          </button>
        </div>
      </div>

      {/* Origin Segmented Filter */}
      <div className="flex items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter cards by origin"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]"
        >
          {(
            [
              {id: 'all', label: t.libraryFilterAll(cards.length)},
              {id: 'created', label: t.libraryFilterCreated(createdCount)},
              {id: 'redesigned', label: t.libraryFilterRedesigned(redesignedCount)},
            ] as const
          ).map((item) => {
            const active = originFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setOriginFilter(item.id)}
                className={`relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'text-[#171A1D]'
                    : 'text-[#5A626A] hover:text-[#171A1D]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="origin-filter-pill"
                    transition={
                      prefersReducedMotion
                        ? {duration: 0}
                        : {type: 'spring', stiffness: 420, damping: 32}
                    }
                    className="absolute inset-0 rounded-md bg-white shadow-xs"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Cards Grid */}
      {filteredCards.length === 0 ? (
        <div className="bg-white border border-[#E2E6EA] rounded-2xl p-10 text-center flex flex-col items-center gap-3">
          <p className="font-display text-sm font-semibold text-[#171A1D]">
            {t.libraryEmptyTitle}
          </p>
          <p className="text-xs text-[#5A626A]">
            {originFilter === 'redesigned'
              ? t.libraryEmptyRedesigned
              : t.libraryEmptyDefault}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              if (originFilter === 'redesigned') {
                onStartRedesignUpload();
              } else {
                setOriginFilter('all');
                onCreateBlankCard();
              }
            }}
            className="px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white cursor-pointer"
          >
            {originFilter === 'redesigned'
              ? t.libraryEmptyBtnRedesigned
              : t.libraryEmptyBtnDefault}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence mode="popLayout">
            {filteredCards.map((card, index) => {
              const palette = resolveCardPalette(card);
              const dim =
                CARD_DIMENSIONS.find((d) => d.id === card.dimensionId) ??
                CARD_DIMENSIONS[0];
              const isActive = card.id === activeCardId;
              const isPublished = Boolean(publicShareMap[card.id]);
              const originLabel =
                card.sourceType === 'redesigned' ? 'Redesigned' : 'Created';

              return (
                <motion.div
                  key={card.id}
                  layout={!prefersReducedMotion}
                  initial={
                    prefersReducedMotion ? false : {opacity: 0, y: 10, scale: 0.98}
                  }
                  animate={{opacity: 1, y: 0, scale: 1}}
                  exit={
                    prefersReducedMotion
                      ? undefined
                      : {opacity: 0, scale: 0.96}
                  }
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.2,
                    delay: prefersReducedMotion ? 0 : Math.min(index * 0.035, 0.2),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={prefersReducedMotion ? undefined : {y: -2}}
                  className={`bg-white rounded-2xl border p-4 flex flex-col gap-3.5 transition-colors ${
                    isActive ? 'border-[#1E2D2A]' : 'border-[#E2E6EA]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectCard(card.id)}
                    className="text-left rounded-xl overflow-hidden border border-black/8 shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E2D2A]"
                  >
                    <BusinessCardFront
                      config={card}
                      palette={palette}
                      dimension={dim}
                    />
                  </button>

                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="font-display text-sm font-semibold text-[#171A1D] truncate">
                          {card.data.fullName || 'Untitled Card'}
                        </p>
                        {isPublished && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EEF4F1] border border-[#C6D8D1] text-[10px] font-medium text-[#1E2D2A] shrink-0">
                            <Link2 className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>{t.librarySharedBadge}</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#5A626A] truncate">
                        {card.data.companyName || 'Company'} · {originLabel} · {dim.label}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onDuplicateCard(card.id)}
                        title={t.libraryDuplicate}
                        aria-label={`${t.libraryDuplicate}: ${card.data.fullName}`}
                        className="p-2 rounded-lg text-[#5A626A] hover:bg-[#F4F6F7] hover:text-[#171A1D] transition-colors cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {cards.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteCard(card)}
                          title={t.libraryDelete}
                          aria-label={`${t.libraryDelete}: ${card.data.fullName}`}
                          className="p-2 rounded-lg text-[#5A626A] hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Starter Templates */}
      <div className="pt-8 border-t border-[#E2E6EA] flex flex-col gap-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#171A1D]">
            {t.libraryStarterTitle}
          </h2>
          <p className="mt-1 text-xs text-[#5A626A]">
            {t.libraryStarterSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {STARTER_PRESETS.map((preset) => {
            const palette = resolveCardPalette(preset);
            const dim =
              CARD_DIMENSIONS.find((d) => d.id === preset.dimensionId) ??
              CARD_DIMENSIONS[0];
            return (
              <motion.div
                key={preset.id}
                whileHover={prefersReducedMotion ? undefined : {y: -2}}
                transition={{duration: prefersReducedMotion ? 0 : 0.16}}
                className="bg-white border border-[#E2E6EA] rounded-2xl p-3.5 flex flex-col gap-3"
              >
                <div className="rounded-lg overflow-hidden border border-black/8">
                  <BusinessCardFront
                    config={preset}
                    palette={palette}
                    dimension={dim}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#171A1D] truncate">
                      {preset.data.companyName}
                    </p>
                    <p className="text-[11px] text-[#5A626A] truncate">
                      {dim.label}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLoadTemplate(preset)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#DCE0E5] text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {t.libraryUseTemplate}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(pendingDeleteCard)}
        title={t.confirmDeleteTitle}
        description={t.confirmDeleteDesc(
          pendingDeleteCard?.data.fullName || pendingDeleteCard?.title || 'Card',
        )}
        confirmLabel={t.confirmDeleteBtn}
        cancelLabel={t.cancelBtn}
        destructive
        onCancel={() => setPendingDeleteCard(null)}
        onConfirm={() => {
          if (pendingDeleteCard) {
            onDeleteCard(pendingDeleteCard.id);
          }
          setPendingDeleteCard(null);
        }}
      />
    </section>
  );
};
