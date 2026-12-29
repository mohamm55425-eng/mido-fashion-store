import React, { useEffect, useState } from 'react';
import { Download, MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BrandLogo } from './BrandLogo';

interface PWAInstallPromptProps {
  logoUrl?: string;
  storeName: string;
}

export const PWAInstallPrompt: React.FC<PWAInstallPromptProps> = ({ logoUrl, storeName }) => {
  const { isInstallable, isStandalone, isIOS, isMobile, install } = usePWAInstall();
  // Never persisted in localStorage: mobile browser visits always show the install guidance modal
  const [modalOpen, setModalOpen] = useState(false);
  const [showManualHint, setShowManualHint] = useState(false);
  const [autoOpenedOnce, setAutoOpenedOnce] = useState(false);

  useEffect(() => {
    if (!isStandalone && isMobile && !autoOpenedOnce) {
      setModalOpen(true);
      setAutoOpenedOnce(true);
    }
  }, [isStandalone, isMobile, autoOpenedOnce]);

  // Trigger native prompt when available; otherwise reveal clear manual installation steps
  const handleInstallClick = async () => {
    if (isInstallable) {
      const result = await install();
      if (result === 'accepted') {
        setModalOpen(false);
        return;
      }
      setShowManualHint(true);
      setModalOpen(true);
      return;
    }
    setShowManualHint(true);
    setModalOpen(true);
  };

  return (
    <>
      {/* Always-visible slim install bar & button (never hidden by localStorage or dismissal) */}
      <div className="w-full border-b border-white/10 bg-[#0F1123] px-3 py-2 text-white sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-4">
          <div className="flex min-w-0 items-center gap-2 text-[11px] font-bold sm:text-xs">
            <Smartphone className="h-4 w-4 shrink-0 text-[var(--mw-offer)]" />
            <span className="truncate">
              ثبّت تطبيق {storeName} على الشاشة الرئيسية للدخول السريع
            </span>
          </div>
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--mw-offer)] px-3 py-1.5 text-[11px] font-extrabold text-[#14162B] shadow-sm transition-opacity hover:opacity-95 cursor-pointer sm:px-4 sm:text-xs"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>تثبيت التطبيق</span>
          </button>
        </div>
      </div>

      {/* Prominent Mobile Install Gate / Guide Modal (no permanent dismissal saved) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-white text-[#14162B] shadow-2xl sm:max-w-md">
            <div className="bg-[#14162B] px-5 pb-5 pt-6 text-center text-white">
              {!isMobile && (
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="إغلاق"
                  className="absolute left-3 top-3 rounded-xl p-1.5 text-white/75 hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
              <div className="mx-auto mb-3 flex justify-center">
                <BrandLogo logoUrl={logoUrl} storeName={storeName} size="lg" />
              </div>
              <h2 id="pwa-install-title" className="text-lg font-extrabold sm:text-xl">
                ثبّت تطبيق {storeName} على هاتفك
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-white/80 sm:text-sm">
                أضف المتجر كاختصار على الشاشة الرئيسية لتصفح أسرع ووصول فوري للعروض والمنتجات.
              </p>
            </div>

            <div className="space-y-4 p-5">
              <button
                type="button"
                onClick={handleInstallClick}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--mw-accent)] px-5 py-3.5 text-sm font-extrabold text-white shadow-md transition-opacity hover:opacity-95 cursor-pointer"
              >
                <Download className="h-4.5 w-4.5" />
                <span>{isInstallable ? 'تثبيت التطبيق الآن' : 'عرض خطوات التثبيت'}</span>
              </button>

              {/* Clear manual installation guide for iOS Safari & Android Chrome */}
              {(showManualHint || !isInstallable) && (
                <div className="space-y-3 rounded-2xl border border-black/10 bg-[#FAF8F5] p-3.5 text-xs leading-relaxed text-[#14162B] sm:text-sm">
                  {isIOS ? (
                    <div className="space-y-2">
                      <div className="font-extrabold text-[#14162B]">
                        خطوات التثبيت على iPhone / iPad (Safari):
                      </div>
                      <div className="flex items-start gap-2">
                        <Share className="mt-0.5 h-4 w-4 shrink-0 text-[#14162B]" />
                        <span>1. اضغط على زر <strong>المشاركة (Share)</strong> أسفل المتصفح.</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <PlusSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#14162B]" />
                        <span>2. اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</span>
                      </div>
                      <div>3. اضغط <strong>إضافة (Add)</strong> أعلى الشاشة.</div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="font-extrabold text-[#14162B]">
                        خطوات التثبيت على الموبايل (Chrome / Android):
                      </div>
                      <div className="flex items-start gap-2">
                        <MoreVertical className="mt-0.5 h-4 w-4 shrink-0 text-[#14162B]" />
                        <span>1. اضغط على قائمة المتصفح <strong>(⋮)</strong> بالأعلى.</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <Download className="mt-0.5 h-4 w-4 shrink-0 text-[#14162B]" />
                        <span>2. اختر <strong>تثبيت التطبيق</strong> أو <strong>إضافة إلى الشاشة الرئيسية</strong>.</span>
                      </div>
                      <div>3. اضغط <strong>تثبيت</strong> ليظهر الاختصار على هاتفك فوراً.</div>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-full rounded-xl border border-black/12 px-4 py-2.5 text-xs font-bold text-[#5C6178] hover:bg-black/5 cursor-pointer"
              >
                المتابعة داخل المتصفح مؤقتاً (سيبقى زر التثبيت ظاهراً دائماً)
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
