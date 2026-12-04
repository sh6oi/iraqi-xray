import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Lock,
  RotateCcw,
  X,
} from 'lucide-react';
import SignaturePad from './components/SignaturePad';
import { type SignatureStroke } from './utils/signatureEnhancer';
import {
  ORIGINAL_REFERENCE_URL,
  TEMPLATE_NO_SIG_URL,
  TEMPLATE_URL,
  getTodayArabicDate,
  loadTemplateImage,
  renderRadiologyCard,
} from './utils/cardRenderer';

type PreviewTab = 'generated' | 'original';

export default function App() {
  const [name, setName] = useState('');
  const [initialLetter, setInitialLetter] = useState('');
  const [variantIndex, setVariantIndex] = useState(0);
  const [signatureStrokes, setSignatureStrokes] = useState<SignatureStroke[]>([]);
  const [todayDate, setTodayDate] = useState(() => getTodayArabicDate());
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [generatedBlob, setGeneratedBlob] = useState<Blob | null>(null);
  const [generatedName, setGeneratedName] = useState<string>('');
  const [generatedDate, setGeneratedDate] = useState<string>('');
  const [activeTab, setActiveTab] = useState<PreviewTab>('generated');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [imageLoadError, setImageLoadError] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const previewSectionRef = useRef<HTMLElement>(null);

  // Preload both templates and keep today's date synced automatically
  useEffect(() => {
    loadTemplateImage(TEMPLATE_URL).catch(() => {});
    loadTemplateImage(TEMPLATE_NO_SIG_URL).catch(() => {});

    const syncDate = () => {
      setTodayDate(getTodayArabicDate());
    };

    const intervalId = window.setInterval(syncDate, 60_000);
    window.addEventListener('focus', syncDate);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncDate);
    };
  }, []);

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('يرجى كتابة الاسم أولاً قبل الضغط على إنشاء.');
      nameInputRef.current?.focus();
      return;
    }

    const currentToday = getTodayArabicDate();
    setTodayDate(currentToday);
    setErrorMsg(null);
    setIsGenerating(true);
    setCopied(false);

    try {
      const result = await renderRadiologyCard({
        name: trimmed,
        dateStr: currentToday,
        signatureStrokes,
      });
      setGeneratedUrl(result.dataUrl);
      setGeneratedBlob(result.blob);
      setGeneratedName(trimmed);
      setGeneratedDate(currentToday);
      setActiveTab('generated');
      setImageLoadError(false);

      // On mobile/tablet stacked layouts, scroll smoothly to the generated preview
      if (window.innerWidth < 1024) {
        window.requestAnimationFrame(() => {
          previewSectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء إنشاء الصورة.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!generatedUrl) return;
    const safeFileName = generatedName
      .replace(/[\\/:*?"<>|]/g, '')
      .replace(/\s+/g, '-');
    const link = document.createElement('a');
    link.href = generatedUrl;
    link.download = `قرارنا-إشعاعي-${safeFileName || 'بطاقة'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyImage = async () => {
    if (!generatedBlob || typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      return;
    }
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': generatedBlob }),
      ]);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard write may be restricted in some iframe contexts; download remains primary
    }
  };

  const handleReset = () => {
    setName('');
    setInitialLetter('');
    setVariantIndex(0);
    setSignatureStrokes([]);
    setGeneratedUrl(null);
    setGeneratedBlob(null);
    setGeneratedName('');
    setGeneratedDate('');
    setErrorMsg(null);
    setCopied(false);
    setActiveTab('generated');
    nameInputRef.current?.focus();
  };

  const canCopy =
    typeof navigator !== 'undefined' &&
    typeof ClipboardItem !== 'undefined' &&
    Boolean(navigator.clipboard?.write) &&
    Boolean(generatedBlob);

  const hasCustomSignature = signatureStrokes.length > 0;
  const displayedImageSrc =
    activeTab === 'original'
      ? ORIGINAL_REFERENCE_URL
      : generatedUrl || (hasCustomSignature ? TEMPLATE_NO_SIG_URL : TEMPLATE_URL);

  const displayedImageAlt =
    activeTab === 'original'
      ? 'النموذج الأصلي لبطاقة قرارنا إشعاعي'
      : generatedUrl
        ? `بطاقة قرارنا إشعاعي باسم ${generatedName} بتاريخ ${generatedDate}`
        : 'قالب بطاقة قرارنا إشعاعي الجاهز للإدخال';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col overflow-x-hidden">
      {/* Compact Top Bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="/"
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            قرارنا إشعاعي
          </a>

          <nav
            aria-label="التنقل الرئيسي"
            className="hidden sm:flex items-center gap-6 text-sm font-semibold text-slate-600"
          >
            <button
              type="button"
              onClick={() => setActiveTab('generated')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'generated'
                  ? 'text-slate-900 underline underline-offset-8 decoration-red-600 decoration-2'
                  : 'hover:text-slate-900'
              }`}
            >
              مساحة التصميم
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('original')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'original'
                  ? 'text-slate-900 underline underline-offset-8 decoration-red-600 decoration-2'
                  : 'hover:text-slate-900'
              }`}
            >
              النموذج الأصلي
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {generatedUrl ? (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>تحميل PNG</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => nameInputRef.current?.focus()}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
              >
                ابدأ الإنشاء
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Studio Split */}
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-8 lg:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-5 sm:gap-8 items-stretch">
          {/* Control Panel (Top on mobile, RTL Right on desktop) */}
          <section
            aria-label="إعدادات البطاقة"
            className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-8 shadow-xs flex flex-col justify-between gap-5 sm:gap-6"
          >
            <div className="space-y-5 sm:space-y-6">
              <div className="space-y-1.5 sm:space-y-2">
                <h1
                  className="text-xl sm:text-3xl font-bold text-slate-900 leading-snug"
                  style={{ textWrap: 'balance' }}
                >
                  أصدر بطاقتك الإشعاعية
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  اكتب الاسم وأول حرف منه بالإنجليزية ليُصمَّم لك توقيع فريد تلقائيًا مع تاريخ اليوم.
                </p>
              </div>

              <form onSubmit={handleGenerate} noValidate className="space-y-4 sm:space-y-5">
                {/* Name Field */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="card-name-input"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    الاسم
                  </label>
                  <div className="relative">
                    <input
                      ref={nameInputRef}
                      id="card-name-input"
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="اكتب الاسم هنا (مثال: علي حسين)"
                      maxLength={44}
                      autoComplete="name"
                      aria-invalid={Boolean(errorMsg)}
                      aria-describedby={errorMsg ? 'name-error' : 'name-hint'}
                      className={`w-full min-h-[48px] rounded-xl border bg-white px-4 pl-11 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
                        errorMsg
                          ? 'border-red-500 focus:border-red-600 focus:ring-red-600/15'
                          : 'border-slate-300 focus:border-red-600 focus:ring-red-600/15'
                      }`}
                    />
                    {name && (
                      <button
                        type="button"
                        onClick={() => {
                          setName('');
                          setErrorMsg(null);
                          nameInputRef.current?.focus();
                        }}
                        aria-label="مسح الاسم"
                        className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {errorMsg ? (
                    <p id="name-error" role="alert" className="text-xs font-semibold text-red-600">
                      {errorMsg}
                    </p>
                  ) : (
                    <p id="name-hint" className="text-xs text-slate-500">
                      يُستبدل هذا الاسم بدل «مجتبى كريم» مع ضبط الحجم تلقائيًا.
                    </p>
                  )}
                </div>

                {/* Single English Letter Unique Signature Generator */}
                <SignaturePad
                  fullName={name}
                  initialLetter={initialLetter}
                  variantIndex={variantIndex}
                  onInitialChange={(letter) => {
                    setInitialLetter(letter);
                    setVariantIndex(0);
                  }}
                  onVariantChange={setVariantIndex}
                  onStrokesChange={setSignatureStrokes}
                />

                {/* Locked Today's Date Field */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="card-date-readonly"
                      className="block text-sm font-semibold text-slate-800"
                    >
                      التاريخ
                    </label>
                    <span className="text-xs text-slate-500">تلقائي بتاريخ اليوم</span>
                  </div>
                  <div className="relative">
                    <input
                      id="card-date-readonly"
                      type="text"
                      value={todayDate}
                      readOnly
                      aria-readonly="true"
                      tabIndex={-1}
                      dir="ltr"
                      className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-100 px-4 pl-11 text-right text-base font-semibold text-slate-700 cursor-not-allowed select-none tabular-nums"
                    />
                    <Lock
                      className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    التاريخ مقفل ومحدّد تلقائيًا بتاريخ اليوم ولا يمكن تغييره.
                  </p>
                </div>

                {/* Primary Action */}
                <div className="pt-1 flex items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={isGenerating}
                    className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-base font-bold text-white hover:bg-red-700 active:scale-[0.99] transition-all disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                  >
                    <ImageIcon className="w-5 h-5" aria-hidden="true" />
                    <span>{isGenerating ? 'جارٍ الإنشاء...' : 'إنشاء'}</span>
                  </button>

                  {(generatedUrl || name || hasCustomSignature) && (
                    <button
                      type="button"
                      onClick={handleReset}
                      title="إعادة تعيين"
                      aria-label="إعادة تعيين"
                      className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </form>

              {/* Post-generation Download & Copy Controls */}
              {generatedUrl && (
                <div className="border-t border-slate-200 pt-4 space-y-3">
                  <div className="flex items-start gap-2 text-sm font-semibold text-emerald-700">
                    <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      تم إنشاء الصورة باسم «{generatedName}» بتاريخ {generatedDate}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>تحميل الصورة</span>
                    </button>

                    {canCopy && (
                      <button
                        type="button"
                        onClick={handleCopyImage}
                        className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                      >
                        {copied ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                            <span>تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" aria-hidden="true" />
                            <span>نسخ</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Clean unboxed metadata footer */}
            <div className="border-t border-slate-100 pt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span>١٢٣٠ × ١٢٧٨ بكسل</span>
              <span aria-hidden="true">·</span>
              <span>PNG</span>
              <span aria-hidden="true">·</span>
              <span dir="ltr">@mojtabakr1.sc</span>
            </div>
          </section>

          {/* Preview Stage (Bottom on mobile, RTL Left on desktop) */}
          <section
            ref={previewSectionRef}
            aria-label="معاينة الصورة"
            className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-6 shadow-xs flex flex-col justify-between gap-3.5 sm:gap-4 scroll-mt-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold text-slate-800">
                <span>
                  {activeTab === 'original'
                    ? 'النموذج الأصلي'
                    : generatedUrl
                      ? 'البطاقة المُنشأة'
                      : 'معاينة القالب'}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs font-normal text-slate-500 tabular-nums">
                  {activeTab === 'original'
                    ? 'مجتبى كريم — ٢٠٢٦/١٢/٥'
                    : generatedUrl
                      ? `${generatedName} — ${generatedDate}`
                      : `جاهز — ${todayDate}`}
                </span>
              </div>

              {/* Segmented Control for Result vs Original */}
              <div
                role="tablist"
                aria-label="تبديل العرض"
                className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'generated'}
                  onClick={() => setActiveTab('generated')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'generated'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {generatedUrl ? 'الصورة المُنشأة' : 'القالب'}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'original'}
                  onClick={() => setActiveTab('original')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'original'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  الأصلية
                </button>
              </div>
            </div>

            {/* Artwork Container */}
            <div className="flex-1 flex items-center justify-center pt-1">
              {imageLoadError ? (
                <div className="w-full max-w-[560px] aspect-[1230/1278] rounded-xl border border-slate-200 bg-slate-100 flex flex-col items-center justify-center gap-3 p-6 text-center text-slate-600">
                  <ImageIcon className="w-10 h-10 text-slate-400" aria-hidden="true" />
                  <p className="text-sm font-semibold">تعذر عرض الصورة في المعاينة</p>
                </div>
              ) : (
                <img
                  src={displayedImageSrc}
                  alt={displayedImageAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setImageLoadError(true)}
                  onLoad={() => setImageLoadError(false)}
                  className="w-full max-w-[560px] aspect-[1230/1278] object-contain rounded-xl border border-slate-200 shadow-sm bg-white transition-opacity duration-200"
                />
              )}
            </div>

            {/* Mobile thumb-zone download button right under preview */}
            {generatedUrl && activeTab === 'generated' && (
              <div className="lg:hidden pt-1">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>حفظ الصورة على الهاتف (PNG)</span>
                </button>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
