import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './firebase';
import './index.css';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import { installGlobalErrorReporting, setErrorReportContext } from './lib/errorReport.ts';
import { rememberPaymentReviewFlag } from './lib/paymentMode.ts';
import { installChunkReload } from './lib/chunkReload.ts';
import AdminReviewsPage from './pages/AdminReviewsPage.tsx';
import DirectionsPage from './pages/DirectionsPage.tsx';
import ReceiptPage from './pages/ReceiptPage.tsx';
import { AffiliateProvider } from './context/AffiliateContext.tsx';
import { parseReceiptIdFromPath } from './lib/receipt';
import { recoverStolenSeoDocument } from './utils/appPath';
import { registerSW } from 'virtual:pwa-register';

function isDirectionsPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  return path === '/directions' || path.startsWith('/directions/');
}

installGlobalErrorReporting();
installChunkReload();
rememberPaymentReviewFlag();
setErrorReportContext({ screen: window.location.pathname || '/' });

if (import.meta.env.PROD) {
  // 새 버전은 손님이 보는 중에 새로고침하지 않고, 화면이 숨겨질 때(다른 앱·탭으로 갈 때) 바꾼다.
  // 탭을 닫았다 열어도 새 버전이 된다. 지난 버전 조각 파일이 없으면 chunkReload 가 한 번 새로고침한다.
  let updateReady = false;
  const applyUpdateWhenHidden = () => {
    if (updateReady && document.visibilityState === 'hidden') void updateSW(true);
  };
  const updateSW = registerSW({
    onNeedRefresh() {
      updateReady = true;
      applyUpdateWhenHidden();
    },
    onRegisterError() {
      // 사파리·인앱 브라우저는 서비스 워커를 거절한다. 예약 화면에는 영향이 없다.
    },
  });
  document.addEventListener('visibilitychange', applyUpdateWhenHidden);
}

/**
 * 첫 화면이 실제로 그려진 뒤(커밋 후)에 index.html 의 「뜨기 전」 표시(boot)를 끈다.
 * render() 바로 뒤에 끄면 React가 화면을 바꾸기 전이라 SEO 본문(업체 비교 상자)이 잠깐 보인다.
 */
function BootDone() {
  useEffect(() => {
    document.documentElement.classList.remove('boot');
  }, []);
  return null;
}

async function boot() {
  if (await recoverStolenSeoDocument()) return;

  const pathname = window.location.pathname;
  const receiptId = parseReceiptIdFromPath(pathname);
  const isAdminReviews = /^\/admin\/reviews\/?$/.test(pathname);
  const showDirections = isDirectionsPath(pathname);

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BootDone />
      <ErrorBoundary>
        {isAdminReviews ? (
          <AdminReviewsPage />
        ) : showDirections ? (
          <DirectionsPage />
        ) : receiptId ? (
          <ReceiptPage reservationId={receiptId} />
        ) : (
          <AffiliateProvider>
            <App />
          </AffiliateProvider>
        )}
      </ErrorBoundary>
    </StrictMode>
  );
}

void boot();
