/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {useEffect, useMemo, useState} from 'react';
import {Printer} from 'lucide-react';
import {BusinessCardBack} from './components/BusinessCardBack';
import {BusinessCardFront} from './components/BusinessCardFront';
import {ComparisonSection} from './components/ComparisonSection';
import {CustomizerPanel} from './components/CustomizerPanel';
import {InteractiveCardStage} from './components/InteractiveCardStage';
import {SpecificationsSection} from './components/SpecificationsSection';
import {CURATED_PALETTES, DEFAULT_CARD_DATA} from './data/palettes';
import type {
  BusinessCardData,
  CardBackVariant,
  CardSide,
  QrPayloadMode,
  StageViewMode,
} from './types/card';
import {sanitizeFilename, sanitizeText} from './utils/sanitization';
import {generateBackCardSvg, generateFrontCardSvg} from './utils/svgExport';
import {buildVCardPayload, downloadTextFile, getQrPayload} from './utils/vcard';

const STORAGE_KEY = 'card_atelier_state_v1';

interface PersistedState {
  data: BusinessCardData;
  paletteId: string;
  backVariant: CardBackVariant;
  qrMode: QrPayloadMode;
}

/**
 * Safely hydrates persisted card customizations from localStorage.
 */
function loadPersistedState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        data: DEFAULT_CARD_DATA,
        paletteId: CURATED_PALETTES[0].id,
        backVariant: 'inverse',
        qrMode: 'vcard',
      };
    }

    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const validPalette = CURATED_PALETTES.some(
      (p) => p.id === parsed.paletteId,
    )
      ? (parsed.paletteId as string)
      : CURATED_PALETTES[0].id;

    const mergedData: BusinessCardData = {
      fullName: sanitizeText(
        parsed.data?.fullName ?? DEFAULT_CARD_DATA.fullName,
        60,
      ),
      primaryRole: sanitizeText(
        parsed.data?.primaryRole ?? DEFAULT_CARD_DATA.primaryRole,
        60,
      ),
      secondaryRole: sanitizeText(
        parsed.data?.secondaryRole ?? DEFAULT_CARD_DATA.secondaryRole,
        60,
      ),
      companyName: sanitizeText(
        parsed.data?.companyName ?? DEFAULT_CARD_DATA.companyName,
        50,
      ),
      companyTagline: sanitizeText(
        parsed.data?.companyTagline ?? DEFAULT_CARD_DATA.companyTagline,
        70,
      ),
      phone: sanitizeText(parsed.data?.phone ?? DEFAULT_CARD_DATA.phone, 50),
      email: sanitizeText(parsed.data?.email ?? DEFAULT_CARD_DATA.email, 80),
      location: sanitizeText(
        parsed.data?.location ?? DEFAULT_CARD_DATA.location,
        60,
      ),
      website: sanitizeText(
        parsed.data?.website ?? DEFAULT_CARD_DATA.website,
        80,
      ),
    };

    return {
      data: mergedData,
      paletteId: validPalette,
      backVariant: parsed.backVariant === 'tonal' ? 'tonal' : 'inverse',
      qrMode: parsed.qrMode === 'website' ? 'website' : 'vcard',
    };
  } catch {
    return {
      data: DEFAULT_CARD_DATA,
      paletteId: CURATED_PALETTES[0].id,
      backVariant: 'inverse',
      qrMode: 'vcard',
    };
  }
}

export default function App() {
  const initialState = useMemo(() => loadPersistedState(), []);

  const [cardData, setCardData] = useState<BusinessCardData>(initialState.data);
  const [paletteId, setPaletteId] = useState<string>(initialState.paletteId);
  const [backVariant, setBackVariant] = useState<CardBackVariant>(
    initialState.backVariant,
  );
  const [qrMode, setQrMode] = useState<QrPayloadMode>(initialState.qrMode);
  const [activeSide, setActiveSide] = useState<CardSide>('front');
  const [viewMode, setViewMode] = useState<StageViewMode>('flip');
  const [showGuides, setShowGuides] = useState<boolean>(false);

  const activePalette = useMemo(
    () =>
      CURATED_PALETTES.find((item) => item.id === paletteId) ??
      CURATED_PALETTES[0],
    [paletteId],
  );

  const qrPayloadPreview = useMemo(
    () => getQrPayload(cardData, qrMode),
    [cardData, qrMode],
  );

  useEffect(() => {
    try {
      const payload: PersistedState = {
        data: cardData,
        paletteId,
        backVariant,
        qrMode,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or privacy-mode errors gracefully
    }
  }, [cardData, paletteId, backVariant, qrMode]);

  const handleExportFrontSvg = () => {
    const svgContent = generateFrontCardSvg(cardData, activePalette);
    const slug = sanitizeFilename(cardData.fullName);
    downloadTextFile(svgContent, `${slug}-card-front.svg`, 'image/svg+xml');
  };

  const handleExportBackSvg = () => {
    const svgContent = generateBackCardSvg(
      cardData,
      activePalette,
      backVariant,
      qrMode,
    );
    const slug = sanitizeFilename(cardData.fullName);
    downloadTextFile(svgContent, `${slug}-card-back.svg`, 'image/svg+xml');
  };

  const handleDownloadVCard = () => {
    const vcard = buildVCardPayload(cardData);
    const slug = sanitizeFilename(cardData.fullName);
    downloadTextFile(vcard, `${slug}.vcf`, 'text/vcard;charset=utf-8');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleReset = () => {
    setCardData(DEFAULT_CARD_DATA);
    setPaletteId(CURATED_PALETTES[0].id);
    setBackVariant('inverse');
    setQrMode('vcard');
  };

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#171A1D]">
      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="no-print sticky top-0 z-30 bg-[#F6F7F8]/95 backdrop-blur-sm border-b border-[#E2E6EA]">
        <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#preview"
            className="font-display text-lg font-semibold tracking-tight text-[#171A1D] whitespace-nowrap shrink-0"
          >
            Card Atelier
          </a>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5A626A]"
          >
            <a
              href="#preview"
              className="hover:text-[#171A1D] transition-colors whitespace-nowrap shrink-0"
            >
              Preview
            </a>
            <a
              href="#customize"
              className="hover:text-[#171A1D] transition-colors whitespace-nowrap shrink-0"
            >
              Customize
            </a>
            <a
              href="#comparison"
              className="hover:text-[#171A1D] transition-colors whitespace-nowrap shrink-0"
            >
              Comparison
            </a>
            <a
              href="#specs"
              className="hover:text-[#171A1D] transition-colors whitespace-nowrap shrink-0"
            >
              Specifications
            </a>
          </nav>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Print Card</span>
          </button>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="no-print max-w-[1320px] mx-auto px-6 py-10 flex flex-col gap-16">
        {/* Hero / Interactive Card Stage + Customizer */}
        <section id="preview" className="flex flex-col gap-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#171A1D] [text-wrap:balance]">
                Minimalist Executive Business Card Redesign
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-[#5A626A] leading-relaxed">
                Front-and-back identity system featuring calm harmonious contrast, a bespoke geometric emblem, vector contact icons, and a scannable vCard QR code.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#5A626A] whitespace-nowrap">
              <span>{activePalette.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">85 × 55 mm</span>
              <span aria-hidden="true">·</span>
              <span>Vector SVG</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 xl:col-span-8">
              <InteractiveCardStage
                data={cardData}
                palette={activePalette}
                backVariant={backVariant}
                qrMode={qrMode}
                activeSide={activeSide}
                onSideChange={setActiveSide}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                showGuides={showGuides}
                onToggleGuides={() => setShowGuides((prev) => !prev)}
              />
            </div>

            <div className="lg:col-span-5 xl:col-span-4">
              <CustomizerPanel
                data={cardData}
                onDataChange={setCardData}
                palettes={CURATED_PALETTES}
                selectedPaletteId={paletteId}
                onPaletteChange={setPaletteId}
                backVariant={backVariant}
                onBackVariantChange={setBackVariant}
                qrMode={qrMode}
                onQrModeChange={setQrMode}
                onExportFrontSvg={handleExportFrontSvg}
                onExportBackSvg={handleExportBackSvg}
                onDownloadVCard={handleDownloadVCard}
                onPrint={handlePrint}
                onReset={handleReset}
              />
            </div>
          </div>
        </section>

        {/* Before & After Comparison */}
        <ComparisonSection data={cardData} palette={activePalette} />

        {/* Specifications & Live QR Payload */}
        <SpecificationsSection
          palette={activePalette}
          qrMode={qrMode}
          qrPayloadPreview={qrPayloadPreview}
        />
      </main>

      {/* Quiet Footer */}
      <footer className="no-print border-t border-[#E2E6EA] mt-10">
        <div className="max-w-[1320px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5A626A]">
          <span>{cardData.companyName} · Business Card Specification</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleExportFrontSvg}
              className="hover:text-[#171A1D] transition-colors cursor-pointer"
            >
              Download Front SVG
            </button>
            <button
              type="button"
              onClick={handleExportBackSvg}
              className="hover:text-[#171A1D] transition-colors cursor-pointer"
            >
              Download Back SVG
            </button>
            <button
              type="button"
              onClick={handleDownloadVCard}
              className="hover:text-[#171A1D] transition-colors cursor-pointer"
            >
              Download vCard
            </button>
          </div>
        </div>
      </footer>

      {/* Dedicated Hidden Print Sheet (Rendered Only During Print / Save PDF) */}
      <div className="hidden print-only-sheet" aria-hidden="true">
        <div className="print-card-frame border border-[#D4D8DD] overflow-hidden">
          <BusinessCardFront data={cardData} palette={activePalette} />
        </div>
        <div className="print-card-frame border border-[#D4D8DD] overflow-hidden">
          <BusinessCardBack
            data={cardData}
            palette={activePalette}
            backVariant={backVariant}
            qrMode={qrMode}
          />
        </div>
      </div>
    </div>
  );
}
