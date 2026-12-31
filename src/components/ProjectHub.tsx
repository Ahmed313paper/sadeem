import React, { useMemo, useState } from 'react';
import {
  Box,
  Copy,
  FileCode2,
  FolderOpen,
  FolderPlus,
  Info,
  Layers,
  MoreVertical,
  Palette,
  Pin,
  PinOff,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AppSettings,
  HubTab,
  LangCode,
  MaterialCategoryId,
  PBRMaterialItem,
  PlatformOs,
  ProjectSummary,
  ResolvedThemeMode,
  SettingsSubPage,
  UpdateCheckResult,
} from '../types/sadeem';
import { t } from '../i18n/translations';
import { MATERIAL_CATEGORIES } from '../data/materials';
import { getMaterialSwatchUrl } from '../engine/proceduralTextures';
import {
  BlueprintReticleBackdrop,
  BRAND_ASSETS,
  MirvaFooterCard,
  MirvaLeafIcon,
  ProjectPreviewGraphic,
  SadeemIconMark,
} from './BrandMark';
import { SettingsView } from './SettingsView';

interface ProjectHubProps {
  lang: LangCode;
  activeTab: HubTab;
  onTabChange: (tab: HubTab) => void;
  projects: ProjectSummary[];
  materials: PBRMaterialItem[];
  favoriteMaterialIds: string[];
  onToggleFavoriteMaterial: (id: string) => void;
  onOpenProject: (project: ProjectSummary) => void;
  onOpenEmptyStudio: () => void;
  onOpenImportModal: (mode: 'glb' | 'sadeem') => void;
  onOpenPbrImportModal: () => void;
  onTogglePin: (id: string) => void;
  onDuplicateProject: (id: string) => void;
  onRemoveProject: (id: string) => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  settingsSubPage: SettingsSubPage | null;
  onSettingsSubPageChange: (p: SettingsSubPage | null) => void;
  updateStatus: UpdateCheckResult;
  onCheckUpdates: () => void;
  onRequestClearCache: () => void;
  onNotify: (msg: string) => void;
  resolvedTheme?: ResolvedThemeMode;
  osPrefersDark?: boolean;
  effectivePlatform?: PlatformOs;
  onPurgeUnusedCache?: () => void;
}

export const ProjectHub: React.FC<ProjectHubProps> = ({
  lang,
  activeTab,
  onTabChange,
  projects,
  materials,
  favoriteMaterialIds,
  onToggleFavoriteMaterial,
  onOpenProject,
  onOpenEmptyStudio,
  onOpenImportModal,
  onOpenPbrImportModal,
  onTogglePin,
  onDuplicateProject,
  onRemoveProject,
  settings,
  onUpdateSettings,
  settingsSubPage,
  onSettingsSubPageChange,
  updateStatus,
  onCheckUpdates,
  onRequestClearCache,
  onNotify,
  resolvedTheme,
  osPrefersDark,
  effectivePlatform,
  onPurgeUnusedCache,
}) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [infoProject, setInfoProject] = useState<ProjectSummary | null>(null);
  const [matSearch, setMatSearch] = useState('');
  const [matCat, setMatCat] = useState<MaterialCategoryId | 'all'>('all');

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
    [lang],
  );

  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(lang === 'ar' ? 'ar-SA' : 'en-US', { maximumFractionDigits: 1 }),
    [lang],
  );

  const sortedProjects = useMemo(() => {
    return [...projects].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.lastModifiedIso).getTime() - new Date(a.lastModifiedIso).getTime();
    });
  }, [projects]);

  const filteredMaterials = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    return materials.filter((m) => {
      if (matCat !== 'all' && m.category !== matCat) return false;
      if (!q) return true;
      return (
        m.nameEn.toLowerCase().includes(q) ||
        m.nameAr.includes(q) ||
        m.source.toLowerCase().includes(q)
      );
    });
  }, [materials, matSearch, matCat]);

  const hasUpdateDot = updateStatus.status === 'update_available';

  const sidebarItems: Array<{ id: HubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'projects', label: t(lang, 'navHub'), icon: Layers },
    { id: 'materials', label: t(lang, 'navMaterials'), icon: Palette },
    { id: 'settings', label: t(lang, 'navSettings'), icon: Settings },
    { id: 'about', label: t(lang, 'navAbout'), icon: Info },
  ];

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--sadeem-base)] text-[var(--sadeem-text)] mirva-ui-chrome">
      {/* Minimal Left/Start Sidebar */}
      <aside className="flex w-60 shrink-0 flex-col border-e border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]">
        <div className="flex items-center gap-3 border-b border-[var(--sadeem-border)] px-4 py-4">
          <SadeemIconMark size={36} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-base font-bold tracking-tight" translate="no">
                {lang === 'ar' ? 'سديم' : 'SADEEM'}
              </span>
              <span className="font-mono-tabular text-[11px] font-semibold text-[var(--sadeem-accent-text)]" translate="no">
                V1.0
              </span>
            </div>
            <p className="truncate text-[11px] text-[var(--sadeem-muted)]" translate="no">
              MIRVA · ميرفا
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label={t(lang, 'navHub')}>
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onTabChange(item.id);
                  if (item.id !== 'settings') onSettingsSubPageChange(null);
                }}
                className={`relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#4EB6F2] text-[#071A26] font-semibold'
                    : 'text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-start">{item.label}</span>
                {item.id === 'settings' && hasUpdateDot && (
                  <span
                    className="h-2 w-2 rounded-full bg-red-500"
                    aria-label={t(lang, 'updatesAvailable')}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Quick Language & Theme Footer Controls */}
        <div className="space-y-2.5 border-t border-[var(--sadeem-border)] p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--sadeem-muted)]">{t(lang, 'languageLabel')}</span>
            <div className="flex rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-0.5">
              <button
                type="button"
                onClick={() => onUpdateSettings({ lang: 'ar' })}
                className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                  lang === 'ar'
                    ? 'bg-[#4EB6F2] text-[#071A26]'
                    : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                }`}
              >
                عربي
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ lang: 'en' })}
                className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                  lang === 'en'
                    ? 'bg-[#4EB6F2] text-[#071A26]'
                    : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                }`}
                translate="no"
              >
                EN
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-1 text-[11px] text-[var(--sadeem-muted)]">
            <MirvaLeafIcon className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" />
            <span className="truncate" translate="no">
              MIRVA • منظومة V1.0
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Scroll Area */}
      <main className="flex-1 overflow-y-auto">
        {activeTab === 'projects' && (
          <div className="mx-auto max-w-[1160px] space-y-8 p-6 lg:p-8">
            {/* Blueprint Sky-Blue Hero Header (#4EB6F2 + strict #071A26 dark ink!) */}
            <section className="relative overflow-hidden rounded-2xl border border-[#35A0E0] bg-[#4EB6F2] p-6 text-[#071A26] lg:p-8 blueprint-grid-bg">
              <BlueprintReticleBackdrop />

              <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                <div className="max-w-3xl space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#071A26]/85">
                    <span translate="no">SADEEM V1.0</span>
                    <span aria-hidden="true">·</span>
                    <span>{t(lang, 'localOnlyBadge')}</span>
                  </div>

                  <h1 className="text-2xl font-bold tracking-tight text-[#071A26] lg:text-3xl [text-wrap:balance]">
                    {t(lang, 'hubHeroTitle')}
                  </h1>

                  <p className="max-w-2xl text-sm leading-relaxed text-[#071A26]/85">
                    {t(lang, 'hubHeroDesc')}
                  </p>

                  {/* Quick Actions (Primary dark-ink contrast button + high-contrast dark secondary controls) */}
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => onOpenProject(projects[0])}
                      className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#071A26] px-3.5 py-2 text-xs font-bold text-[#E6EDF3] hover:bg-[#0D2B3E]"
                    >
                      <Box className="h-4 w-4 text-[#4EB6F2]" aria-hidden="true" />
                      <span>{t(lang, 'btnOpenSampleVilla')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenImportModal('glb')}
                      className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#071A26]/35 bg-[#4EB6F2] px-3 py-2 text-xs font-bold text-[#071A26] hover:bg-[#64C2F6]"
                    >
                      <FolderPlus className="h-4 w-4" aria-hidden="true" />
                      <span>{t(lang, 'btnNewGlb')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenImportModal('sadeem')}
                      className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#071A26]/35 bg-[#4EB6F2] px-3 py-2 text-xs font-bold text-[#071A26] hover:bg-[#64C2F6]"
                    >
                      <FolderOpen className="h-4 w-4" aria-hidden="true" />
                      <span>{t(lang, 'btnOpenSadeem')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onOpenEmptyStudio}
                      className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#071A26]/25 px-3 py-2 text-xs font-semibold text-[#071A26] hover:bg-[#071A26]/10"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t(lang, 'btnOpenEmptyStudio')}</span>
                    </button>
                  </div>
                </div>

                {/* Official Attached SADEEM / سديم Brand Wordmark Artwork */}
                <div className="hidden shrink-0 overflow-hidden rounded-xl border border-[#071A26]/20 bg-[#4EB6F2] shadow-sm lg:block">
                  <img
                    src={lang === 'ar' ? BRAND_ASSETS.wordmarkAr : BRAND_ASSETS.wordmarkEn}
                    alt={lang === 'ar' ? 'شعار سديم المعماري' : 'SADEEM architectural wordmark'}
                    width={196}
                    height={196}
                    referrerPolicy="no-referrer"
                    className="h-[196px] w-[196px] object-cover"
                  />
                </div>
              </div>
            </section>

            {/* Recent Projects Grid */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[var(--sadeem-text)]">
                  {t(lang, 'recentProjects')}
                </h2>
                <p className="text-xs text-[var(--sadeem-muted)]">{t(lang, 'targetGpuNote')}</p>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {sortedProjects.map((proj) => (
                  <article
                    key={proj.id}
                    className="group relative flex flex-col overflow-hidden rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] transition-colors hover:border-[var(--sadeem-accent)]"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj)}
                      aria-label={`${t(lang, 'openProject')} ${proj.name}`}
                      className="block w-full text-start focus-visible:outline-none"
                    >
                      <ProjectPreviewGraphic theme={proj.previewTheme} name={proj.name} />
                    </button>

                    <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => onOpenProject(proj)}
                            className="block max-w-full truncate text-sm font-bold text-[var(--sadeem-text)] hover:text-[var(--sadeem-accent-text)]"
                            translate="no"
                          >
                            {proj.name}
                          </button>
                          <div className="mt-1 flex flex-nowrap items-center gap-1.5 text-xs text-[var(--sadeem-muted)]">
                            <span className="min-w-0 truncate font-mono-tabular" translate="no">
                              {proj.sourceGlbName}
                            </span>
                            <span className="shrink-0" aria-hidden="true">·</span>
                            <span className="shrink-0 font-mono-tabular" translate="no">
                              {numberFormatter.format(proj.sourceGlbSizeMb)} MB
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onTogglePin(proj.id)}
                            aria-label={proj.pinned ? t(lang, 'unpinProject') : t(lang, 'pinProject')}
                            title={proj.pinned ? t(lang, 'unpinProject') : t(lang, 'pinProject')}
                            className={`flex h-7 w-7 items-center justify-center rounded-md hover:bg-[var(--sadeem-elevated)] ${
                              proj.pinned
                                ? 'text-[var(--sadeem-accent-text)]'
                                : 'text-[var(--sadeem-muted)]'
                            }`}
                          >
                            {proj.pinned ? (
                              <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>

                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenMenuId((cur) => (cur === proj.id ? null : proj.id))
                              }
                              aria-label={`Options for ${proj.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
                            >
                              <MoreVertical className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>

                            {openMenuId === proj.id && (
                              <div className="absolute end-0 top-8 z-110 w-44 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-1 shadow-lg">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onOpenProject(proj);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]"
                                >
                                  <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t(lang, 'openProject')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setInfoProject(proj);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]"
                                >
                                  <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t(lang, 'revealInfo')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onDuplicateProject(proj.id);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]"
                                >
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t(lang, 'duplicateProject')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onRemoveProject(proj.id);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-[var(--sadeem-danger)] hover:bg-[var(--sadeem-elevated)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t(lang, 'removeFromList')}</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-[var(--sadeem-border)] pt-2.5 text-[11px] text-[var(--sadeem-muted)]">
                        <span>
                          {t(lang, 'lastModified')}: {dateFormatter.format(new Date(proj.lastModifiedIso))}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenProject(proj)}
                          className="font-semibold text-[var(--sadeem-accent-text)] hover:underline"
                        >
                          {t(lang, 'openProject')}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* Reveal Source Info Drawer if selected */}
            {infoProject && (
              <section className="rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-4 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-[var(--sadeem-text)]" translate="no">
                    {infoProject.name} — {t(lang, 'revealInfo')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setInfoProject(null)}
                    className="text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
                  >
                    {t(lang, 'close')}
                  </button>
                </div>
                <div dir="ltr" className="mt-2 grid grid-cols-1 gap-2 font-mono-tabular text-[11px] text-[var(--sadeem-muted)] sm:grid-cols-2">
                  <div>Source GLB: ./{infoProject.sourceGlbName}</div>
                  <div>Size: {infoProject.sourceGlbSizeMb} MB</div>
                  <div className="sm:col-span-2 truncate">SHA-256: {infoProject.sha256}</div>
                </div>
              </section>
            )}

            <MirvaFooterCard lang={lang} />
          </div>
        )}

        {/* Material & Asset Manager Tab inside Hub */}
        {activeTab === 'materials' && (
          <div className="mx-auto max-w-[1160px] space-y-6 p-6 lg:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold">{t(lang, 'navMaterials')}</h1>
                <p className="mt-1 text-xs text-[var(--sadeem-muted)]">
                  {lang === 'ar'
                    ? 'معيار Blender Principled BSDF / glTF 2.0 Metallic-Roughness — مكتبة CC0 مفتوحة المصدر (Poly Haven وambientCG) جاهزة لـ Godot 4.8.'
                    : 'Blender Principled BSDF / glTF 2.0 Metallic-Roughness standard — CC0 open library (Poly Haven & ambientCG) mapped 1:1 to Godot 4.8.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPbrImportModal}
                className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#4EB6F2] px-4 py-2 text-xs font-bold text-[#071A26] hover:bg-[#64C2F6]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{t(lang, 'importPbrFolder')}</span>
              </button>
            </div>

            {/* Search & Category Filter */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <Search
                  className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sadeem-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={matSearch}
                  onChange={(e) => setMatSearch(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t(lang, 'searchMaterials')}
                  className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] py-2 ps-9 pe-3 text-xs text-[var(--sadeem-text)] placeholder:text-[var(--sadeem-muted)]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setMatCat('all')}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${
                    matCat === 'all'
                      ? 'bg-[#4EB6F2] text-[#071A26] font-semibold'
                      : 'border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
                  }`}
                >
                  {t(lang, 'filterAll')} ({materials.length})
                </button>
                {MATERIAL_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setMatCat(c.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${
                      matCat === c.id
                        ? 'bg-[#4EB6F2] text-[#071A26] font-semibold'
                        : 'border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
                    }`}
                  >
                    {lang === 'ar' ? c.nameAr : c.nameEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {filteredMaterials.map((m) => {
                const isFav = favoriteMaterialIds.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-3"
                  >
                    <div className="flex items-center justify-center">
                      <img
                        src={getMaterialSwatchUrl(m)}
                        alt={lang === 'ar' ? m.nameAr : m.nameEn}
                        width={84}
                        height={84}
                        className="h-[84px] w-[84px] rounded-lg"
                      />
                    </div>
                    <div className="mt-2.5 min-w-0">
                      <div className="truncate text-xs font-bold text-[var(--sadeem-text)]">
                        {lang === 'ar' ? m.nameAr : m.nameEn}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between text-[11px] text-[var(--sadeem-muted)]">
                        <span translate="no">
                          {m.license} · {m.source}
                        </span>
                        <span className="font-mono-tabular" translate="no">
                          {m.resolution}
                        </span>
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-[var(--sadeem-border)] pt-2 text-[11px] text-[var(--sadeem-muted)]">
                      <span className="font-mono-tabular" translate="no">
                        {m.vramMb} MB
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteMaterial(m.id)}
                        className={`font-semibold ${
                          isFav ? 'text-[var(--sadeem-accent-text)]' : 'hover:text-[var(--sadeem-text)]'
                        }`}
                      >
                        {isFav ? '★' : '☆'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <MirvaFooterCard lang={lang} />
          </div>
        )}

        {/* Settings Tab inside Hub */}
        {activeTab === 'settings' && (
          <SettingsView
            lang={lang}
            settings={settings}
            onUpdateSettings={onUpdateSettings}
            activeSubPage={settingsSubPage}
            onSubPageChange={onSettingsSubPageChange}
            updateStatus={updateStatus}
            onCheckUpdates={onCheckUpdates}
            onRequestClearCache={onRequestClearCache}
            onNotify={onNotify}
            resolvedTheme={resolvedTheme}
            osPrefersDark={osPrefersDark}
            effectivePlatform={effectivePlatform}
            onPurgeUnusedCache={onPurgeUnusedCache}
          />
        )}

        {/* About MIRVA Tab */}
        {activeTab === 'about' && (
          <div className="mx-auto max-w-[900px] space-y-6 p-6 lg:p-8">
            <div className="relative overflow-hidden rounded-2xl border border-[#35A0E0] bg-[#4EB6F2] p-6 text-[#071A26] blueprint-grid-bg">
              <BlueprintReticleBackdrop />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
                <div className="space-y-2 max-w-lg">
                  <div className="flex items-center gap-2 text-xs font-bold" translate="no">
                    <SadeemIconMark size={40} />
                    <div>
                      <div className="text-lg">SADEEM · سديم V1.0</div>
                      <div className="font-mono-tabular text-[11px] opacity-80">com.mirva.sadeem</div>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-[#071A26]/90">
                    {lang === 'ar'
                      ? 'سديم هو استوديو العرض المعماري المحلي ضمن منظومة ميرفا (MIRVA)، مصمم ليكون المخطط الكامل لنسخة Godot 4.8 (Forward+ وJolt Physics) على محطات العمل المتوسطة بذاكرة 4GB VRAM.'
                      : 'SADEEM is the local-first architectural 3D studio in the MIRVA ecosystem, engineered as the exact UI/UX and schema blueprint for native Godot 4.8 (Forward+ & Jolt Physics) workstations with 4GB VRAM.'}
                  </p>
                </div>
                <div className="flex gap-3">
                  <img
                    src={BRAND_ASSETS.wordmarkAr}
                    alt="سديم"
                    width={112}
                    height={112}
                    referrerPolicy="no-referrer"
                    className="h-28 w-28 rounded-xl border border-[#071A26]/20 object-cover"
                  />
                  <img
                    src={BRAND_ASSETS.wordmarkEn}
                    alt="SADEEM"
                    width={112}
                    height={112}
                    referrerPolicy="no-referrer"
                    className="h-28 w-28 rounded-xl border border-[#071A26]/20 object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-4 space-y-2 text-xs">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'المعايير المفتوحة والتراخيص' : 'Open Standards & Licenses'}</span>
                </h2>
                <p className="text-[var(--sadeem-muted)] leading-relaxed">
                  {lang === 'ar'
                    ? 'تعتمد مكتبة الخامات على معايير glTF 2.0 Metallic-Roughness وBlender Principled BSDF، وموارد CC0 مفتوحة من Poly Haven وambientCG، مع محرك Godot 4.8 (MIT).'
                    : 'Material pipeline follows glTF 2.0 Metallic-Roughness & Blender Principled BSDF, CC0 public-domain libraries (Poly Haven & ambientCG), targeting Godot 4.8 (MIT).'}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-4 space-y-2 text-xs">
                <h2 className="text-sm font-bold">{lang === 'ar' ? 'الخصوصية والعمل دون اتصال' : 'Local-First Privacy'}</h2>
                <p className="text-[var(--sadeem-muted)] leading-relaxed">
                  {lang === 'ar'
                    ? 'تعمل جميع مشاريع .sadeem وتعديلات الخامات محلياً دون إجبار المستخدم على تسجيل الدخول أو رفع ملفات Revit الخاصة بالعملاء إلى السحابة.'
                    : 'All .sadeem projects and per-face overrides operate 100% locally with zero mandatory cloud login—client Revit/GLB assets stay on your workstation.'}
                </p>
              </div>
            </div>

            <MirvaFooterCard lang={lang} />
          </div>
        )}
      </main>
    </div>
  );
};
