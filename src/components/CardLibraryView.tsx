import React, {useState} from 'react';
import {Copy, Plus, Search, Trash2} from 'lucide-react';
import {CARD_DIMENSIONS, CURATED_PALETTES, STARTER_PRESETS} from '../data/palettes';
import type {CardDesignConfig, ColorPalette} from '../types/card';
import {BusinessCardFront} from './BusinessCardFront';

interface CardLibraryViewProps {
  cards: CardDesignConfig[];
  activeCardId: string;
  onSelectCard: (id: string) => void;
  onCreateBlankCard: () => void;
  onDuplicateCard: (id: string) => void;
  onDeleteCard: (id: string) => void;
  onLoadTemplate: (preset: CardDesignConfig) => void;
}

function resolveCardPalette(card: CardDesignConfig): ColorPalette {
  if (card.useCustomPalette && card.customPalette) {
    return card.customPalette;
  }
  return (
    CURATED_PALETTES.find((p) => p.id === card.paletteId) ?? CURATED_PALETTES[0]
  );
}

/**
 * Workspace library for managing saved business cards and starting from industry templates.
 */
export const CardLibraryView: React.FC<CardLibraryViewProps> = ({
  cards,
  activeCardId,
  onSelectCard,
  onCreateBlankCard,
  onDuplicateCard,
  onDeleteCard,
  onLoadTemplate,
}) => {
  const [query, setQuery] = useState('');

  const normalizedQuery = query.trim().toLowerCase();
  const filteredCards = cards.filter((card) => {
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

  return (
    <section className="flex flex-col gap-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#171A1D]">
            Saved Business Cards
          </h1>
          <p className="mt-1.5 text-sm text-[#5A626A]">
            Manage personal or team business card profiles, duplicate layouts for colleagues, or start a new design from scratch.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[#6B747D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search cards..."
              aria-label="Search saved cards"
              className="pl-8 pr-3 py-2 rounded-lg border border-[#DCE0E5] bg-white text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:outline-none w-48"
            />
          </div>

          <button
            type="button"
            onClick={onCreateBlankCard}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Card</span>
          </button>
        </div>
      </div>

      {/* Saved Cards Grid */}
      {filteredCards.length === 0 ? (
        <div className="bg-white border border-[#E2E6EA] rounded-2xl p-10 text-center flex flex-col items-center gap-3">
          <p className="font-display text-sm font-semibold text-[#171A1D]">
            No matching cards found
          </p>
          <p className="text-xs text-[#5A626A]">
            Adjust your search filter or create a fresh business card.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              onCreateBlankCard();
            }}
            className="px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white cursor-pointer"
          >
            Create New Card
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCards.map((card) => {
            const palette = resolveCardPalette(card);
            const dim =
              CARD_DIMENSIONS.find((d) => d.id === card.dimensionId) ??
              CARD_DIMENSIONS[0];
            const isActive = card.id === activeCardId;

            return (
              <div
                key={card.id}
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
                    <p className="font-display text-sm font-semibold text-[#171A1D] truncate">
                      {card.data.fullName || 'Untitled Card'}
                    </p>
                    <p className="text-xs text-[#5A626A] truncate">
                      {card.data.companyName} · {dim.label}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onDuplicateCard(card.id)}
                      title="Duplicate card"
                      aria-label={`Duplicate ${card.data.fullName}`}
                      className="p-2 rounded-lg text-[#5A626A] hover:bg-[#F4F6F7] hover:text-[#171A1D] transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    {cards.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteCard(card.id)}
                        title="Delete card"
                        aria-label={`Delete ${card.data.fullName}`}
                        className="p-2 rounded-lg text-[#5A626A] hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Starter Templates Row */}
      <div className="pt-8 border-t border-[#E2E6EA] flex flex-col gap-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#171A1D]">
            Starter Templates
          </h2>
          <p className="mt-1 text-xs text-[#5A626A]">
            Add a ready-made layout preset to your library and customize every detail.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {STARTER_PRESETS.map((preset) => {
            const palette = resolveCardPalette(preset);
            const dim =
              CARD_DIMENSIONS.find((d) => d.id === preset.dimensionId) ??
              CARD_DIMENSIONS[0];
            return (
              <div
                key={preset.id}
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
                    Use Template
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
