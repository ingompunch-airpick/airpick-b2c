/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/vanillajs" />
/// <reference types="navermaps" />

interface ImportMetaEnv {
  readonly VITE_NAVER_MAP_NCP_KEY_ID?: string;
  readonly VITE_PORTONE_ENABLED?: string;
  readonly VITE_PORTONE_STORE_ID?: string;
  /** 포트원 → 토스페이먼츠 테스트 채널키 (paymentMode off·test) */
  readonly VITE_PORTONE_CHANNEL_KEY_TOSS?: string;
  /** 포트원 → 토스페이먼츠 실연동 채널키 (paymentMode live 일 때만) */
  readonly VITE_PORTONE_CHANNEL_KEY_TOSS_LIVE?: string;
}
