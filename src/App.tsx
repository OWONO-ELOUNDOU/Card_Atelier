/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {useEffect, useMemo, useState} from 'react';
import {Printer} from 'lucide-react';
import {BusinessCardBack} from './components/BusinessCardBack';
import {BusinessCardFront} from './components/BusinessCardFront';
import {CardLibraryView} from './components/CardLibraryView';
import {CustomizerPanel} from './components/CustomizerPanel';
import {InteractiveCardStage} from './components/InteractiveCardStage';
import {PrintSheetView} from './components/PrintSheetView';
import {UploadRedesignView} from './components/UploadRedesignView';
import {
  CARD_DIMENSIONS,
  CURATED_PALETTES,
  DEFAULT_CARD_DATA,
  STARTER_PRESETS,
} from './data/palettes';
import type {
  BusinessCardData,
  CardDesignConfig,
  CardSide,
  ColorPalette,
  PrintSheetMode,
  StageViewMode,
  UploadedCardAnalysis,
  WorkspaceTab,
} from './types/card';
import {downloadSvgAsHighResPng} from './utils/pngExport';
import {sanitizeFilename} from './utils/sanitization';
import {generateBackCardSvg, generateFrontCardSvg} from './utils/svgExport';
import {buildVCardPayload, downloadTextFile} from './utils/vcard';

const LIBRARY_STORAGE_KEY = 'card_atelier_library_v2';

interface PersistedLibrary {
  cards: CardDesignConfig[];
  activeCardId: string;
}

function createCardId(): string {
  return `card-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function loadLibraryState(): PersistedLibrary {
  try {
    const raw = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (!raw) {
      return {
        cards: [STARTER_PRESETS[0]],
        activeCardId: STARTER_PRESETS[0].id,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedLibrary>;
    if (Array.isArray(parsed.cards) && parsed.cards.length > 0) {
      const validActive = parsed.cards.some((c) => c.id === parsed.activeCardId)
        ? (parsed.activeCardId as string)
        : parsed.cards[0].id;
      return {
        cards: parsed.cards,
        activeCardId: validActive,
      };
    }
  } catch {
    // Fallback to initial preset on malformed storage
  }
  return {
    cards: [STARTER_PRESETS[0]],
    activeCardId: STARTER_PRESETS[0].id,
  };
}

export default function App() {
  const initialLibrary = useMemo(() => loadLibraryState(), []);

  const [cards, setCards] = useState<CardDesignConfig[]>(initialLibrary.cards);
  const [activeCardId, setActiveCardId] = useState<string>(
    initialLibrary.activeCardId,
  );
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('studio');
  const [activeSide, setActiveSide] = useState<CardSide>('front');
  const [viewMode, setViewMode] = useState<StageViewMode>('flip');
  const [showGuides, setShowGuides] = useState<boolean>(false);
  const [printMode, setPrintMode] = useState<PrintSheetMode>('pair');
  const [showCropMarks, setShowCropMarks] = useState<boolean>(true);
  const [uploadedAnalysis, setUploadedAnalysis] =
    useState<UploadedCardAnalysis | null>(null);
  const [isExportingPng, setIsExportingPng] = useState(false);

  const activeConfig = useMemo(
    () => cards.find((c) => c.id === activeCardId) ?? cards[0],
    [cards, activeCardId],
  );

  const activePalette = useMemo(() => {
    if (activeConfig.useCustomPalette && activeConfig.customPalette) {
      return activeConfig.customPalette;
    }
    return (
      CURATED_PALETTES.find((item) => item.id === activeConfig.paletteId) ??
      CURATED_PALETTES[0]
    );
  }, [activeConfig]);

  const activeDimension = useMemo(
    () =>
      CARD_DIMENSIONS.find((d) => d.id === activeConfig.dimensionId) ??
      CARD_DIMENSIONS[0],
    [activeConfig.dimensionId],
  );

  useEffect(() => {
    try {
      const payload: PersistedLibrary = {cards, activeCardId};
      window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [cards, activeCardId]);

  const updateActiveCard = (
    updater: (prev: CardDesignConfig) => CardDesignConfig,
  ) => {
    setCards((prevCards) =>
      prevCards.map((card) =>
        card.id === activeConfig.id ? updater(card) : card,
      ),
    );
  };

  const handleExportFrontSvg = () => {
    const svg = generateFrontCardSvg(
      activeConfig,
      activePalette,
      activeDimension,
    );
    const slug = sanitizeFilename(activeConfig.data.fullName);
    downloadTextFile(svg, `${slug}-front-${activeDimension.id}.svg`, 'image/svg+xml');
  };

  const handleExportBackSvg = () => {
    const svg = generateBackCardSvg(
      activeConfig,
      activePalette,
      activeDimension,
    );
    const slug = sanitizeFilename(activeConfig.data.fullName);
    downloadTextFile(svg, `${slug}-back-${activeDimension.id}.svg`, 'image/svg+xml');
  };

  const handleExportFrontPng = async () => {
    setIsExportingPng(true);
    try {
      const svg = generateFrontCardSvg(
        activeConfig,
        activePalette,
        activeDimension,
      );
      const slug = sanitizeFilename(activeConfig.data.fullName);
      await downloadSvgAsHighResPng(
        svg,
        activeDimension,
        `${slug}-front-300dpi.png`,
      );
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleExportBackPng = async () => {
    setIsExportingPng(true);
    try {
      const svg = generateBackCardSvg(
        activeConfig,
        activePalette,
        activeDimension,
      );
      const slug = sanitizeFilename(activeConfig.data.fullName);
      await downloadSvgAsHighResPng(
        svg,
        activeDimension,
        `${slug}-back-300dpi.png`,
      );
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleDownloadVCard = () => {
    const vcard = buildVCardPayload(activeConfig.data);
    const slug = sanitizeFilename(activeConfig.data.fullName);
    downloadTextFile(vcard, `${slug}.vcf`, 'text/vcard;charset=utf-8');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCreateBlankCard = () => {
    const newId = createCardId();
    const blank: CardDesignConfig = {
      ...STARTER_PRESETS[0],
      id: newId,
      title: 'New Business Card',
      updatedAt: new Date().toISOString(),
      data: {
        fullName: 'Alex Rivera',
        primaryRole: 'Product Designer',
        secondaryRole: 'Brand Strategy',
        companyName: 'Meridian Studio',
        companyTagline: 'Design & Engineering',
        phone: '+1 555 234 5678',
        email: 'alex@meridian.studio',
        location: 'Montreal, Canada',
        website: 'www.meridian.studio',
      },
    };
    setCards((prev) => [blank, ...prev]);
    setActiveCardId(newId);
    setWorkspaceTab('studio');
  };

  const handleDuplicateCard = (id: string) => {
    const source = cards.find((c) => c.id === id);
    if (!source) return;
    const copyId = createCardId();
    const cloned: CardDesignConfig = {
      ...source,
      id: copyId,
      updatedAt: new Date().toISOString(),
      data: {
        ...source.data,
        fullName: `${source.data.fullName} (Copy)`,
      },
    };
    setCards((prev) => [cloned, ...prev]);
    setActiveCardId(copyId);
  };

  const handleDeleteCard = (id: string) => {
    if (cards.length <= 1) return;
    const remaining = cards.filter((c) => c.id !== id);
    setCards(remaining);
    if (activeCardId === id) {
      setActiveCardId(remaining[0].id);
    }
  };

  const handleLoadTemplate = (preset: CardDesignConfig) => {
    const newId = createCardId();
    const created: CardDesignConfig = {
      ...preset,
      id: newId,
      updatedAt: new Date().toISOString(),
    };
    setCards((prev) => [created, ...prev]);
    setActiveCardId(newId);
    setWorkspaceTab('studio');
  };

  const handleApplyRedesignedPalette = (
    nextPalette: ColorPalette,
    useCustom: boolean,
  ) => {
    updateActiveCard((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      useCustomPalette: useCustom,
      paletteId: useCustom ? prev.paletteId : nextPalette.id,
      customPalette: useCustom ? nextPalette : prev.customPalette,
    }));
  };

  const handleUpdateDataFromUpload = (nextData: BusinessCardData) => {
    updateActiveCard((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      data: nextData,
    }));
  };

  const handleResetCurrent = () => {
    updateActiveCard((prev) => ({
      ...STARTER_PRESETS[0],
      id: prev.id,
      updatedAt: new Date().toISOString(),
      data: DEFAULT_CARD_DATA,
    }));
  };

  const multiUpCount = activeDimension.id === 'square-modern' ? 6 : 8;

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#171A1D]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="no-print sticky top-0 z-30 bg-[#F6F7F8]/95 backdrop-blur-sm border-b border-[#E2E6EA]">
        <div className="max-w-[1340px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setWorkspaceTab('studio')}
            className="font-display text-lg font-semibold tracking-tight text-[#171A1D] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Card Atelier
          </button>

          <nav
            aria-label="Workspace sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                {id: 'studio', label: 'Design Studio'},
                {id: 'redesign', label: 'Upload & Redesign'},
                {id: 'library', label: 'Saved Cards'},
                {id: 'print', label: 'Print & Export'},
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setWorkspaceTab(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                  workspaceTab === item.id
                    ? 'text-[#171A1D] border-[#1E2D2A]'
                    : 'text-[#5A626A] border-transparent hover:text-[#171A1D]'
                }`}
              >
                {item.label}
              </button>
            ))}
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

        {/* Mobile Compact Tab Bar */}
        <div className="md:hidden border-t border-[#E2E6EA] px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {(
            [
              {id: 'studio', label: 'Studio'},
              {id: 'redesign', label: 'Redesign'},
              {id: 'library', label: 'Saved'},
              {id: 'print', label: 'Print'},
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setWorkspaceTab(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                workspaceTab === item.id
                  ? 'bg-[#1E2D2A] text-white'
                  : 'text-[#5A626A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Workspace */}
      <main className="no-print max-w-[1340px] mx-auto px-6 py-8">
        {workspaceTab === 'studio' && (
          <section className="flex flex-col gap-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#171A1D] [text-wrap:balance]">
                  {activeConfig.data.fullName || 'Business Card Studio'}
                </h1>
                <p className="mt-1 text-sm text-[#5A626A]">
                  Create, customize, and export print-ready business cards with live vCard QR codes.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#5A626A] whitespace-nowrap">
                <span>{activePalette.name}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {activeDimension.label}
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setWorkspaceTab('redesign')}
                  className="font-medium text-[#1E2D2A] hover:underline cursor-pointer"
                >
                  Upload Existing Card
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 xl:col-span-8">
                <InteractiveCardStage
                  config={activeConfig}
                  palette={activePalette}
                  dimension={activeDimension}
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
                  config={activeConfig}
                  activePalette={activePalette}
                  activeDimension={activeDimension}
                  onUpdateConfig={updateActiveCard}
                  onExportFrontSvg={handleExportFrontSvg}
                  onExportBackSvg={handleExportBackSvg}
                  onExportFrontPng={handleExportFrontPng}
                  onExportBackPng={handleExportBackPng}
                  onDownloadVCard={handleDownloadVCard}
                  onOpenPrintTab={() => setWorkspaceTab('print')}
                  onResetCurrent={handleResetCurrent}
                  isExportingPng={isExportingPng}
                />
              </div>
            </div>
          </section>
        )}

        {workspaceTab === 'redesign' && (
          <UploadRedesignView
            config={activeConfig}
            palette={activePalette}
            dimension={activeDimension}
            uploadedAnalysis={uploadedAnalysis}
            onAnalysisReady={setUploadedAnalysis}
            onApplyPalette={handleApplyRedesignedPalette}
            onUpdateData={handleUpdateDataFromUpload}
            onOpenStudio={() => setWorkspaceTab('studio')}
          />
        )}

        {workspaceTab === 'library' && (
          <CardLibraryView
            cards={cards}
            activeCardId={activeConfig.id}
            onSelectCard={(id) => {
              setActiveCardId(id);
              setWorkspaceTab('studio');
            }}
            onCreateBlankCard={handleCreateBlankCard}
            onDuplicateCard={handleDuplicateCard}
            onDeleteCard={handleDeleteCard}
            onLoadTemplate={handleLoadTemplate}
          />
        )}

        {workspaceTab === 'print' && (
          <PrintSheetView
            config={activeConfig}
            palette={activePalette}
            dimension={activeDimension}
            printMode={printMode}
            onPrintModeChange={setPrintMode}
            showCropMarks={showCropMarks}
            onToggleCropMarks={() => setShowCropMarks((prev) => !prev)}
            onSelectDimension={(dimensionId) =>
              updateActiveCard((prev) => ({...prev, dimensionId}))
            }
            onExportFrontSvg={handleExportFrontSvg}
            onExportBackSvg={handleExportBackSvg}
            onExportFrontPng={handleExportFrontPng}
            onExportBackPng={handleExportBackPng}
            onPrint={handlePrint}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="no-print border-t border-[#E2E6EA] mt-12">
        <div className="max-w-[1340px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5A626A]">
          <span>
            Card Atelier · {cards.length} Saved{' '}
            {cards.length === 1 ? 'Card' : 'Cards'} · {activeDimension.label}
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleExportFrontPng}
              className="hover:text-[#171A1D] transition-colors cursor-pointer"
            >
              Front 300 DPI PNG
            </button>
            <button
              type="button"
              onClick={handleExportFrontSvg}
              className="hover:text-[#171A1D] transition-colors cursor-pointer"
            >
              Front Vector SVG
            </button>
            <button
              type="button"
              onClick={handleDownloadVCard}
              className="hover:text-[#171A1D] transition-colors cursor-pointer"
            >
              Export vCard
            </button>
          </div>
        </div>
      </footer>

      {/* Exact Physical Millimeter Print Sheet (Rendered Only During window.print) */}
      <div className="hidden print-only-sheet" aria-hidden="true">
        {printMode === 'pair' ? (
          <div className="flex flex-col items-center gap-[12mm] pt-[12mm]">
            <div
              style={{
                width: `${activeDimension.widthMm}mm`,
                height: `${activeDimension.heightMm}mm`,
              }}
              className={
                showCropMarks
                  ? 'outline outline-1 outline-dashed outline-[#9CA3AF]'
                  : ''
              }
            >
              <BusinessCardFront
                config={activeConfig}
                palette={activePalette}
                dimension={activeDimension}
              />
            </div>

            <div
              style={{
                width: `${activeDimension.widthMm}mm`,
                height: `${activeDimension.heightMm}mm`,
              }}
              className={
                showCropMarks
                  ? 'outline outline-1 outline-dashed outline-[#9CA3AF]'
                  : ''
              }
            >
              <BusinessCardBack
                config={activeConfig}
                palette={activePalette}
                dimension={activeDimension}
              />
            </div>
          </div>
        ) : (
          <>
            {/* Page 1: Multi-Up Front Cards */}
            <div className="grid grid-cols-2 gap-[6mm] justify-items-center pt-[6mm]">
              {Array.from({length: multiUpCount}).map((_, idx) => (
                <div
                  key={`front-${idx}`}
                  style={{
                    width: `${activeDimension.widthMm}mm`,
                    height: `${activeDimension.heightMm}mm`,
                  }}
                  className={
                    showCropMarks
                      ? 'outline outline-1 outline-dashed outline-[#9CA3AF]'
                      : ''
                  }
                >
                  <BusinessCardFront
                    config={activeConfig}
                    palette={activePalette}
                    dimension={activeDimension}
                  />
                </div>
              ))}
            </div>

            {/* Page 2: Multi-Up Back Cards */}
            <div className="print-page-break grid grid-cols-2 gap-[6mm] justify-items-center pt-[6mm]">
              {Array.from({length: multiUpCount}).map((_, idx) => (
                <div
                  key={`back-${idx}`}
                  style={{
                    width: `${activeDimension.widthMm}mm`,
                    height: `${activeDimension.heightMm}mm`,
                  }}
                  className={
                    showCropMarks
                      ? 'outline outline-1 outline-dashed outline-[#9CA3AF]'
                      : ''
                  }
                >
                  <BusinessCardBack
                    config={activeConfig}
                    palette={activePalette}
                    dimension={activeDimension}
                  />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
