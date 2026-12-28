import React, { useEffect, useRef, useState } from 'react';
import { Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const BANNER_DISMISS_KEY = 'smart_ledger_pwa_banner_dismissed_at';
const BANNER_DISMISS_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface PWAInstallGuideDialogProps {
  isOpen: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isInAppBrowser: boolean;
  onClose: () => void;
}

const PWAInstallGuideDialog: React.FC<PWAInstallGuideDialogProps> = ({
  isOpen,
  isIOS,
  isAndroid,
  isInAppBrowser,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const isPointerOutside = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  const title = isIOS
    ? 'iPhone / iPad에 앱 설치하기'
    : isAndroid
      ? 'Android에 앱 설치하기'
      : 'PC / 브라우저에 앱 설치하기';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="pwa-install-guide-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isPointerOutside(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isPointerOutside(e)) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
      className="m-auto w-[calc(100vw-2rem)] max-w-sm p-0 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden backdrop:bg-slate-900/50 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
        <h1
          id="pwa-install-guide-title"
          className="text-sm font-semibold text-slate-900"
        >
          {title}
        </h1>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-3 text-sm text-slate-600 leading-relaxed">
        {isInAppBrowser && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
            현재 인앱 브라우저(카카오톡·네이버 등)로 열려 있습니다. 우측 상단/하단 메뉴에서{' '}
            <strong className="font-semibold">
              {isIOS ? 'Safari로 열기' : 'Chrome(외부 브라우저)으로 열기'}
            </strong>
            를 먼저 선택해 주세요.
          </div>
        )}

        {isIOS ? (
          <>
            <p className="flex items-start gap-2">
              <span className="font-mono-num font-bold text-slate-900">1.</span>
              <span>
                Safari 하단(또는 상단)의{' '}
                <strong className="inline-flex items-center gap-1 font-semibold text-slate-900">
                  <Share className="w-3.5 h-3.5" />
                  공유
                </strong>{' '}
                버튼을 탭하세요.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <span className="font-mono-num font-bold text-slate-900">2.</span>
              <span>
                메뉴를 아래로 내려{' '}
                <strong className="font-semibold text-slate-900">
                  홈 화면에 추가
                </strong>
                를 선택한 뒤 오른쪽 상단의{' '}
                <strong className="font-semibold text-slate-900">추가</strong>를
                누르세요.
              </span>
            </p>
          </>
        ) : isAndroid ? (
          <>
            <p className="flex items-start gap-2">
              <span className="font-mono-num font-bold text-slate-900">1.</span>
              <span>
                브라우저 우측 상단의{' '}
                <strong className="inline-flex items-center gap-0.5 font-semibold text-slate-900">
                  <MoreVertical className="w-3.5 h-3.5" />
                  메뉴
                </strong>{' '}
                버튼을 탭하세요.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <span className="font-mono-num font-bold text-slate-900">2.</span>
              <span>
                <strong className="font-semibold text-slate-900">
                  앱 설치
                </strong>{' '}
                또는{' '}
                <strong className="font-semibold text-slate-900">
                  홈 화면에 추가
                </strong>
                를 선택하면 앱 아이콘이 생성됩니다.
              </span>
            </p>
          </>
        ) : (
          <>
            <p className="flex items-start gap-2">
              <span className="font-mono-num font-bold text-slate-900">1.</span>
              <span>
                Chrome 또는 Edge 주소창 오른쪽의{' '}
                <strong className="font-semibold text-slate-900">
                  설치 아이콘(모니터/다운로드)
                </strong>
                을 클릭하세요.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <span className="font-mono-num font-bold text-slate-900">2.</span>
              <span>
                아이콘이 보이지 않으면 브라우저 메뉴(⋮)에서{' '}
                <strong className="font-semibold text-slate-900">
                  스마트 가계부 설치
                </strong>{' '}
                또는{' '}
                <strong className="font-semibold text-slate-900">
                  앱으로 설치
                </strong>
                를 선택하세요.
              </span>
            </p>
          </>
        )}
      </div>

      <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200">
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="w-full py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
        >
          확인
        </button>
      </div>
    </dialog>
  );
};

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'header' | 'login';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'sidebar',
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInAppBrowser, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide completely when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const buttonClass =
    variant === 'login'
      ? 'w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-xl hover:bg-blue-100 transition-colors whitespace-nowrap'
      : variant === 'header'
        ? 'inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0'
        : 'w-full flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-xl transition-colors whitespace-nowrap';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{variant === 'header' ? '앱 설치' : '홈 화면에 앱 설치'}</span>
      </button>

      <PWAInstallGuideDialog
        isOpen={showGuide}
        isIOS={isIOS}
        isAndroid={isAndroid}
        isInAppBrowser={isInAppBrowser}
        onClose={() => setShowGuide(false)}
      />
    </>
  );
};

interface PWAInstallBannerProps {
  hasBottomNav?: boolean;
}

function isBannerDismissedRecently(): boolean {
  try {
    const raw = localStorage.getItem(BANNER_DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < BANNER_DISMISS_MS;
  } catch {
    return false;
  }
}

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({
  hasBottomNav = false,
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInAppBrowser, install } =
    usePWAInstall();
  const [dismissed, setDismissed] = useState<boolean>(() =>
    isBannerDismissedRecently()
  );
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(BANNER_DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        setDismissed(true);
      }
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <div
        role="region"
        aria-label="앱 설치 안내"
        className={`fixed inset-x-3 sm:left-auto sm:right-5 sm:w-[360px] z-40 ${
          hasBottomNav ? 'bottom-[76px] lg:bottom-5' : 'bottom-4'
        }`}
      >
        <div className="bg-slate-900 text-white rounded-2xl shadow-xl border border-slate-700/80 p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-400/30 text-blue-300 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-white truncate">
              스마트 가계부 앱 설치
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
              홈 화면에 추가해 앱처럼 빠르게 실행하세요.
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              설치
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="설치 안내 닫기"
              className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <PWAInstallGuideDialog
        isOpen={showGuide}
        isIOS={isIOS}
        isAndroid={isAndroid}
        isInAppBrowser={isInAppBrowser}
        onClose={() => setShowGuide(false)}
      />
    </>
  );
};
