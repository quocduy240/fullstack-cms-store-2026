import React, { useState } from 'react';
import {
  BookOpen,
  Layers,
  CheckCircle2,
  ArrowUpRight,
  Sparkles,
  ShieldCheck,
  Database,
  Cpu,
  HardDrive,
  Languages,
  Award,
  Terminal,
  HelpCircle,
} from 'lucide-react';
import {
  AppLanguage,
  ZPD_SCAFFOLDING_MODULES,
  ZPD_MASTERY_QUIZ,
} from '../i18n/bilingual';

interface ZpdBilingualGuideViewProps {
  lang: AppLanguage;
  onChangeLang: (lang: AppLanguage) => void;
  onNavigateView: (target: 'storefront' | 'order-tracking' | 'portal' | 'wp-admin') => void;
}

type GuideDisplayMode = 'dual' | 'vi' | 'en';
type FlowScenarioId = 'read-kv' | 'checkout-d1' | 'webhook-purge';

const FLOW_SCENARIOS: Record<
  FlowScenarioId,
  {
    labelVi: string;
    labelEn: string;
    latencyBadge: string;
    stages: Array<{
      node: string;
      roleVi: string;
      roleEn: string;
      detailVi: string;
      detailEn: string;
    }>;
  }
> = {
  'read-kv': {
    labelVi: '1. Luồng Đọc Tức Thì (KV Edge Cache)',
    labelEn: '1. Sub-15ms Edge Read Flow (KV Cache)',
    latencyBadge: '~12ms Edge Hit',
    stages: [
      {
        node: 'React UI (300ms Debounce)',
        roleVi: 'Gửi truy vấn có ngôn ngữ (?lang=vi|en)',
        roleEn: 'Sends localized request (?lang=vi|en)',
        detailVi: 'Đợi 300ms sau khi người dùng gõ phím tìm kiếm để gom nhóm request.',
        detailEn: 'Debounces keystrokes by 300ms to prevent redundant network calls.',
      },
      {
        node: 'Cloudflare Worker (src/worker.ts)',
        roleVi: 'Kiểm tra Origin CORS & Nhận diện Ngôn ngữ',
        roleEn: 'Verifies Origin CORS & Resolves Locale',
        detailVi: 'Hàm resolveRequestLocale xác định ngôn ngữ từ tham số ?lang hoặc Accept-Language.',
        detailEn: 'resolveRequestLocale determines VI or EN from query param or Accept-Language.',
      },
      {
        node: 'Cloudflare KV (env.KV)',
        roleVi: 'Trả kết quả JSON từ bộ nhớ đệm Biên (TTL 600s)',
        roleEn: 'Returns cached JSON at network edge (600s TTL)',
        detailVi: 'Nếu có cache (KV_CACHE), trả về ngay lập tức mà không cần đọc SQL D1.',
        detailEn: 'On cache hit (KV_CACHE), responds immediately without querying D1 SQLite.',
      },
    ],
  },
  'checkout-d1': {
    labelVi: '2. Luồng Đặt Hàng Bảo Mật Giá Gốc (D1 Authoritative)',
    labelEn: '2. Authoritative Price Checkout Flow (Cloudflare D1)',
    latencyBadge: 'Zero Client Price Trust',
    stages: [
      {
        node: 'Magento Cart Drawer',
        roleVi: 'Gửi danh sách mã SKU, số lượng & mã Coupon',
        roleEn: 'Submits SKU list, quantities & Coupon code',
        detailVi: 'Khách hàng chọn phương thức COD hoặc VietQR và xác nhận đặt hàng.',
        detailEn: 'Customer selects COD or VietQR payment and submits order request.',
      },
      {
        node: 'Defense-in-Depth Guard (wpHelpers.ts)',
        roleVi: 'resolveAuthoritativeOrderItems đối chiếu bảng D1',
        roleEn: 'resolveAuthoritativeOrderItems verifies D1 catalog',
        detailVi: 'Bỏ qua mọi giá gửi từ trình duyệt, kiểm tra số lượng nguyên dương (1–50) và lấy giá gốc từ D1.',
        detailEn: 'Ignores client-supplied prices, validates integer qty (1–50), and enforces D1 catalog price.',
      },
      {
        node: 'Cloudflare D1 (env.DB)',
        roleVi: 'Lưu đơn hàng vào bảng orders & trừ tồn kho SKU',
        roleEn: 'Inserts order into orders table & decrements stock',
        detailVi: 'Sinh mã tra cứu duy nhất (AUR-2026-XXXX) bằng truy vấn SQL tham số hóa chống SQLi.',
        detailEn: 'Generates unique order code (AUR-2026-XXXX) via parameterized SQL statement.',
      },
    ],
  },
  'webhook-purge': {
    labelVi: '3. Luồng Đồng Bộ Webhook & Xóa Cache (KV Purge)',
    labelEn: '3. Real-Time Webhook & KV Cache Invalidation',
    latencyBadge: 'Atomic Cache Purge',
    stages: [
      {
        node: 'Admin OMS / Magento Webhook',
        roleVi: 'Gửi tín hiệu cập nhật giá/tồn kho kèm Bearer Token',
        roleEn: 'Sends price/inventory update with Bearer Token',
        detailVi: 'Yêu cầu POST /api/webhooks/magento được bảo vệ bằng so sánh chuỗi Constant-Time.',
        detailEn: 'POST /api/webhooks/magento authenticated via constant-time token comparison.',
      },
      {
        node: 'Cloudflare D1 & KV (env.DB + env.KV)',
        roleVi: 'Cập nhật bảng magento_products & Xóa ngay KV Cache',
        roleEn: 'Updates magento_products & Purges KV Cache keys',
        detailVi: 'Đảm bảo khách hàng truy cập ngay sau đó nhận được giá và tồn kho mới nhất.',
        detailEn: 'Guarantees subsequent storefront requests fetch fresh prices and stock counts.',
      },
      {
        node: 'Audit Ledger (Bảng sync_logs)',
        roleVi: 'Ghi nhật ký đồng bộ thời gian thực',
        roleEn: 'Records immutable synchronization audit log',
        detailVi: 'Lưu rõ thời điểm, mã SKU, sự kiện và trạng thái cache_purged = 1.',
        detailEn: 'Persists timestamp, SKU, event type, and cache_purged = 1 status.',
      },
    ],
  },
};

export const ZpdBilingualGuideView: React.FC<ZpdBilingualGuideViewProps> = ({
  lang,
  onChangeLang,
  onNavigateView,
}) => {
  const [displayMode, setDisplayMode] = useState<GuideDisplayMode>('dual');
  const [activeZoneLevel, setActiveZoneLevel] = useState<number>(1);
  const [completedSteps, setCompletedSteps] = useState<string[]>(['1.1']);
  const [activeFlow, setActiveFlow] = useState<FlowScenarioId>('read-kv');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});

  const totalStepsCount = ZPD_SCAFFOLDING_MODULES.reduce(
    (sum, mod) => sum + mod.steps.length,
    0
  );
  const masteryPercent = Math.round((completedSteps.length / totalStepsCount) * 100);

  const toggleStepCompleted = (stepNum: string) => {
    setCompletedSteps((prev) =>
      prev.includes(stepNum) ? prev.filter((s) => s !== stepNum) : [...prev, stepNum]
    );
  };

  const showVi = displayMode === 'dual' || displayMode === 'vi';
  const showEn = displayMode === 'dual' || displayMode === 'en';

  const activeModule =
    ZPD_SCAFFOLDING_MODULES.find((m) => m.zoneLevel === activeZoneLevel) ||
    ZPD_SCAFFOLDING_MODULES[0];

  const currentFlow = FLOW_SCENARIOS[activeFlow];

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-10">
      {/* Hero Header: ZPD Pedagogical Framework & Bilingual Controls */}
      <section className="rounded-2xl bg-stone-900 text-stone-100 border border-stone-800 p-8 sm:p-10 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-stone-800">
          <div className="space-y-3 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-mono-tabular">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                PEDAGOGICAL HANDBOOK · VÙNG PHÁT TRIỂN GẦN (ZONE OF PROXIMAL DEVELOPMENT - ZPD)
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif-display font-bold text-white leading-tight">
              {lang === 'vi'
                ? 'Cẩm Nang Sử Dụng & Làm Chủ Hệ Thống Song Ngữ (VI ⇄ EN)'
                : 'Bilingual Interactive Handbook & ZPD Mastery Guide (VI ⇄ EN)'}
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              {lang === 'vi'
                ? 'Được thiết kế theo phương pháp Giàn giáo Nhận thức (Cognitive Scaffolding) của Lev Vygotsky: dẫn dắt trực quan từ thao tác mua sắm cơ bản (Bậc 1) → Biên tập nội dung gắn kết thương mại (Bậc 2) → Quản trị đơn hàng & sổ cái kế toán (Bậc 3) → Làm chủ kiến trúc bảo mật Cloudflare Edge (Bậc 4).'
                : 'Engineered around Lev Vygotsky’s Zone of Proximal Development (ZPD): guiding you progressively from foundational shopping interactions (Stage 1) → Editorial Commerce (Stage 2) → Admin Order Fulfillment & Accounting CSV (Stage 3) → Autonomous Cloudflare Edge & Security Mastery (Stage 4).'}
            </p>
          </div>

          {/* Bilingual Display Mode Switcher & ZPD Mastery Meter */}
          <div className="bg-stone-950/80 border border-stone-800 rounded-xl p-5 space-y-4 shrink-0 lg:w-80">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-400 font-medium flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-400" />
                <span>
                  {lang === 'vi' ? 'Tiến độ Làm chủ ZPD:' : 'ZPD Mastery Progress:'}
                </span>
              </span>
              <span className="font-mono-tabular font-bold text-amber-300">
                {completedSteps.length}/{totalStepsCount} ({masteryPercent}%)
              </span>
            </div>
            <div className="w-full h-2 bg-stone-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-300"
                style={{ width: `${masteryPercent}%` }}
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-mono-tabular uppercase text-stone-400 flex items-center gap-1.5">
                <Languages className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {lang === 'vi'
                    ? 'Chế độ Hiển thị Cẩm nang:'
                    : 'Handbook Language Layout:'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setDisplayMode('dual')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    displayMode === 'dual'
                      ? 'bg-amber-700 text-white'
                      : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-800'
                  }`}
                >
                  Song ngữ VI⇄EN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDisplayMode('vi');
                    onChangeLang('vi');
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    displayMode === 'vi'
                      ? 'bg-amber-700 text-white'
                      : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-800'
                  }`}
                >
                  Tiếng Việt
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDisplayMode('en');
                    onChangeLang('en');
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    displayMode === 'en'
                      ? 'bg-amber-700 text-white'
                      : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-800'
                  }`}
                >
                  English
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 4-Stage ZPD Scaffolding Selector Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ZPD_SCAFFOLDING_MODULES.map((mod) => {
            const isSelected = mod.zoneLevel === activeZoneLevel;
            const doneInModule = mod.steps.filter((s) =>
              completedSteps.includes(s.stepNumber)
            ).length;

            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setActiveZoneLevel(mod.zoneLevel)}
                className={`text-left p-4 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-amber-950/50 border-amber-500/80 text-white shadow-md'
                    : 'bg-stone-950/50 border-stone-800 text-stone-300 hover:border-stone-700'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                    <span className={isSelected ? 'text-amber-300 font-bold' : 'text-stone-400'}>
                      ZPD STAGE 0{mod.zoneLevel}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-stone-800 text-stone-300">
                      {doneInModule}/{mod.steps.length}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-white line-clamp-2">
                    {lang === 'vi' ? mod.titleVi : mod.titleEn}
                  </div>
                </div>
                <div className="text-[11px] text-stone-400 line-clamp-1">
                  {lang === 'vi' ? mod.zoneBadgeVi : mod.zoneBadgeEn}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active ZPD Scaffolding Module Content */}
      <section className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-stone-200">
          <div className="space-y-2">
            <div className="text-xs font-mono-tabular font-bold text-amber-900 uppercase">
              {showVi && activeModule.zoneBadgeVi}
              {showVi && showEn && ' · '}
              {showEn && activeModule.zoneBadgeEn}
            </div>
            {showVi && (
              <h2 className="text-xl sm:text-2xl font-serif-display font-bold text-stone-900">
                {activeModule.titleVi}
              </h2>
            )}
            {showEn && (
              <h3
                className={`${
                  showVi
                    ? 'text-base font-serif-display font-medium text-stone-600 italic'
                    : 'text-xl sm:text-2xl font-serif-display font-bold text-stone-900'
                }`}
              >
                {activeModule.titleEn}
              </h3>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigateView(activeModule.targetView)}
            className="px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-amber-900 text-white text-xs font-semibold transition-colors inline-flex items-center gap-2 self-start lg:self-auto shrink-0"
          >
            <span>
              {lang === 'vi' ? activeModule.actionLabelVi : activeModule.actionLabelEn}
            </span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        {/* Cognitive Goal & Visual Scaffolding Analogy Box */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl bg-[#FBF9F5] border border-stone-200 space-y-2">
            <div className="text-xs font-semibold text-stone-900 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-amber-900" />
              <span>
                {lang === 'vi'
                  ? 'Mục Tiêu Nhận Thức (Cognitive Goal)'
                  : 'Cognitive Learning Objective'}
              </span>
            </div>
            {showVi && (
              <p className="text-xs text-stone-700 leading-relaxed">
                {activeModule.cognitiveGoalVi}
              </p>
            )}
            {showEn && (
              <p className="text-xs text-stone-500 leading-relaxed italic">
                {activeModule.cognitiveGoalEn}
              </p>
            )}
          </div>

          <div className="p-5 rounded-xl bg-amber-950/5 border border-amber-900/20 space-y-2">
            <div className="text-xs font-semibold text-amber-950 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-amber-900" />
              <span>
                {lang === 'vi'
                  ? 'Giàn Giáo Tư Duy & Liên Hệ Trực Quan (ZPD Scaffolding)'
                  : 'Visual Analogy & ZPD Cognitive Scaffolding'}
              </span>
            </div>
            {showVi && (
              <p className="text-xs text-stone-800 leading-relaxed">
                {activeModule.scaffoldingAnalogyVi}
              </p>
            )}
            {showEn && (
              <p className="text-xs text-stone-600 leading-relaxed italic">
                {activeModule.scaffoldingAnalogyEn}
              </p>
            )}
          </div>
        </div>

        {/* Step-by-Step Guided Walkthrough Cards */}
        <div className="space-y-4">
          {activeModule.steps.map((step) => {
            const isDone = completedSteps.includes(step.stepNumber);
            return (
              <div
                key={step.stepNumber}
                className={`p-5 rounded-xl border transition-all space-y-4 ${
                  isDone
                    ? 'bg-emerald-950/5 border-emerald-800/30'
                    : 'bg-white border-stone-200 hover:border-stone-300'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-200/80">
                  <div className="flex items-center gap-3">
                    <span className="px-2.5 py-1 rounded-lg bg-stone-900 text-amber-300 font-mono-tabular text-xs font-bold">
                      STEP {step.stepNumber}
                    </span>
                    <div>
                      {showVi && (
                        <h4 className="text-sm font-semibold text-stone-900">
                          {step.titleVi}
                        </h4>
                      )}
                      {showEn && (
                        <div
                          className={
                            showVi
                              ? 'text-xs text-stone-500 italic'
                              : 'text-sm font-semibold text-stone-900'
                          }
                        >
                          {step.titleEn}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <code className="px-2.5 py-1 rounded bg-stone-100 border border-stone-200 text-[11px] font-mono-tabular text-amber-900">
                      {step.apiEndpoint}
                    </code>
                    <button
                      type="button"
                      onClick={() => toggleStepCompleted(step.stepNumber)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                        isDone
                          ? 'bg-emerald-800 text-white'
                          : 'bg-stone-100 hover:bg-stone-200 text-stone-800'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {isDone
                          ? lang === 'vi'
                            ? 'Đã làm chủ'
                            : 'Mastered'
                          : lang === 'vi'
                          ? 'Đánh dấu hoàn thành'
                          : 'Mark Mastered'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Dual-Pane or Single-Pane Step Explanation */}
                <div
                  className={`grid grid-cols-1 ${
                    displayMode === 'dual' ? 'lg:grid-cols-2' : ''
                  } gap-4`}
                >
                  {showVi && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-mono-tabular uppercase font-semibold text-stone-400">
                        Hướng dẫn Tiếng Việt
                      </div>
                      <p className="text-xs text-stone-800 leading-relaxed whitespace-pre-line">
                        {step.detailVi}
                      </p>
                      <div className="p-3 rounded-lg bg-[#FBF9F5] border border-stone-200 text-xs text-amber-950">
                        <strong>Ghi chú mô phạm:</strong> {step.proTipVi}
                      </div>
                    </div>
                  )}

                  {showEn && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-mono-tabular uppercase font-semibold text-stone-400">
                        English Walkthrough
                      </div>
                      <p className="text-xs text-stone-700 leading-relaxed whitespace-pre-line">
                        {step.detailEn}
                      </p>
                      <div className="p-3 rounded-lg bg-[#FBF9F5] border border-stone-200 text-xs text-stone-700">
                        <strong>Pedagogical Note:</strong> {step.proTipEn}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Cloudflare Edge Dataflow & Defense-in-Depth Visualizer */}
      <section className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-stone-200">
          <div>
            <div className="text-xs font-mono-tabular uppercase text-amber-900 font-semibold flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5" />
              <span>INTERACTIVE ARCHITECTURE SIMULATOR · MÔ PHỎNG LUỒNG DỮ LIỆU CLOUDFLARE</span>
            </div>
            <h2 className="text-xl font-serif-display font-bold text-stone-900">
              {lang === 'vi'
                ? 'Sơ Đồ Luồng Xử Lý Song Ngữ Frontend ⇄ Backend (Workers · D1 · KV · R2)'
                : 'Interactive Frontend ⇄ Backend Dataflow Pipeline (Workers · D1 · KV · R2)'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['read-kv', 'checkout-d1', 'webhook-purge'] as const).map((scId) => {
              const sc = FLOW_SCENARIOS[scId];
              const active = activeFlow === scId;
              return (
                <button
                  key={scId}
                  type="button"
                  onClick={() => setActiveFlow(scId)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {lang === 'vi' ? sc.labelVi : sc.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {currentFlow.stages.map((st, idx) => (
            <div
              key={st.node}
              className="p-5 rounded-xl bg-[#FBF9F5] border border-stone-200 space-y-2.5 relative"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono-tabular font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded">
                  CHẶNG 0{idx + 1}
                </span>
                {idx === 0 ? (
                  <Cpu className="w-4 h-4 text-stone-500" />
                ) : idx === 1 ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                ) : (
                  <Database className="w-4 h-4 text-amber-900" />
                )}
              </div>
              <div className="text-sm font-mono-tabular font-bold text-stone-900">
                {st.node}
              </div>
              {showVi && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-stone-800">{st.roleVi}</div>
                  <p className="text-xs text-stone-600 leading-relaxed">{st.detailVi}</p>
                </div>
              )}
              {showEn && (
                <div className="space-y-1 pt-1 border-t border-stone-200/70">
                  <div className="text-xs font-semibold text-stone-700 italic">
                    {st.roleEn}
                  </div>
                  <p className="text-xs text-stone-500 leading-relaxed italic">
                    {st.detailEn}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Bilingual Technical Glossary Table */}
        <div className="pt-4 space-y-3">
          <div className="text-xs font-semibold text-stone-900 uppercase font-mono-tabular flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-amber-900" />
            <span>
              {lang === 'vi'
                ? 'Bảng Đối Chiếu Thuật Ngữ Chuyên Ngành Song Ngữ (VI ⇄ EN Glossary)'
                : 'Bilingual Architectural & Commerce Terminology Glossary (VI ⇄ EN)'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-100/80 text-stone-600 font-mono-tabular">
                  <th className="py-2.5 px-3">Thuật ngữ Tiếng Anh (English Term)</th>
                  <th className="py-2.5 px-3">Thuật ngữ Tiếng Việt (Vietnamese)</th>
                  <th className="py-2.5 px-3">Vai trò trong Hệ thống Aurelia (System Role)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/70">
                <tr>
                  <td className="py-2.5 px-3 font-mono-tabular font-semibold text-amber-900">
                    KV Edge Cache (TTL 600s)
                  </td>
                  <td className="py-2.5 px-3 font-medium text-stone-900">
                    Bộ nhớ đệm rìa mạng Cloudflare KV
                  </td>
                  <td className="py-2.5 px-3 text-stone-600">
                    Lưu tạm kết quả JSON bài viết & danh mục sản phẩm 10 phút giúp phản hồi tức thì (&lt;15ms).
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono-tabular font-semibold text-amber-900">
                    Authoritative Server-Side Pricing
                  </td>
                  <td className="py-2.5 px-3 font-medium text-stone-900">
                    Định giá chuẩn xác từ máy chủ D1
                  </td>
                  <td className="py-2.5 px-3 text-stone-600">
                    Hàm <code>resolveAuthoritativeOrderItems</code> luôn lấy giá từ D1, ngăn chặn sửa giá từ trình duyệt.
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono-tabular font-semibold text-amber-900">
                    BOLA / IDOR Protection & PII Masking
                  </td>
                  <td className="py-2.5 px-3 font-medium text-stone-900">
                    Chống liệt kê đơn hàng & Ẩn thông tin nhạy cảm
                  </td>
                  <td className="py-2.5 px-3 text-stone-600">
                    Bắt buộc khớp chính xác mã đơn / SĐT 10 số và ẩn một phần SĐT (<code>090****456</code>).
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono-tabular font-semibold text-amber-900">
                    Shoppable Editorial ("Shop the Story")
                  </td>
                  <td className="py-2.5 px-3 font-medium text-stone-900">
                    Thương mại hóa nội dung tạp chí
                  </td>
                  <td className="py-2.5 px-3 text-stone-600">
                    Tự động gắn các tác phẩm Magento liên quan ngay trong trang đọc bài viết WordPress CMS.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Interactive ZPD Mastery Quiz */}
      <section className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-stone-200">
          <div className="space-y-1">
            <div className="text-xs font-mono-tabular uppercase text-amber-900 font-semibold flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>ZPD AUTONOMOUS MASTERY CHECK · KIỂM TRA TƯ DUY LÀM CHỦ HỆ THỐNG</span>
            </div>
            <h2 className="text-xl font-serif-display font-bold text-stone-900">
              {lang === 'vi'
                ? 'Bài Tập Tình Huống Mô Phạm Song Ngữ (Chọn Đáp Án Để Xem Giải Thích)'
                : 'Interactive Bilingual Pedagogical Scenarios (Select an Answer for Instant Feedback)'}
            </h2>
          </div>
        </div>

        <div className="space-y-5">
          {ZPD_MASTERY_QUIZ.map((q) => {
            const selectedOptId = quizAnswers[q.id];
            const selectedOpt = q.options.find((o) => o.id === selectedOptId);

            return (
              <div
                key={q.id}
                className="p-5 rounded-xl bg-[#FBF9F5] border border-stone-200 space-y-4"
              >
                <div className="space-y-1">
                  {showVi && (
                    <div className="text-sm font-semibold text-stone-900">{q.questionVi}</div>
                  )}
                  {showEn && (
                    <div
                      className={
                        showVi
                          ? 'text-xs text-stone-500 italic'
                          : 'text-sm font-semibold text-stone-900'
                      }
                    >
                      {q.questionEn}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {q.options.map((opt) => {
                    const isPicked = selectedOptId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setQuizAnswers((prev) => ({ ...prev, [q.id]: opt.id }))
                        }
                        className={`text-left p-3.5 rounded-xl border text-xs transition-all space-y-1 ${
                          isPicked
                            ? opt.isCorrect
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                              : 'bg-red-50 border-red-400 text-red-950'
                            : 'bg-white border-stone-300 hover:border-stone-500 text-stone-800'
                        }`}
                      >
                        {showVi && <div className="font-medium">{opt.textVi}</div>}
                        {showEn && (
                          <div className={showVi ? 'text-stone-500 italic' : 'font-medium'}>
                            {opt.textEn}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedOpt && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                      selectedOpt.isCorrect
                        ? 'bg-emerald-950/5 border-emerald-700/30 text-emerald-950'
                        : 'bg-amber-50 border-amber-300 text-amber-950'
                    }`}
                  >
                    {showVi && <div>{selectedOpt.explanationVi}</div>}
                    {showEn && (
                      <div className={showVi ? 'text-stone-600 italic' : ''}>
                        {selectedOpt.explanationEn}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
