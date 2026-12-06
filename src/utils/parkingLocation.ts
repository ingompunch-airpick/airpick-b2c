import type { Company, Reservation } from '../types';
import { buildNaverMapCoordUrl } from './airportDistance';
import { buildNaverMapSearchUrl } from './naverMap';
import { PARKING_LABEL_INDOOR, PARKING_LABEL_OUTDOOR } from './parkingType';

export { buildNaverMapSearchUrl } from './naverMap';

const GENERIC_PARKING_LABELS = new Set([
  '실내 주차장',
  '야외 주차장',
  '실외 주차장',
  '실내',
  '야외',
  '실외',
  '미지정',
]);

export function isGenericParkingLabel(value?: string): boolean {
  const trimmed = value?.trim();
  if (!trimmed) return true;
  return GENERIC_PARKING_LABELS.has(trimmed);
}

export interface ParkingLocationDisplay {
  title: string;
  detail?: string;
  mapUrl?: string;
  lat?: number;
  lng?: number;
  lotPhotos?: string[];
}

export function getCompanyParkingLot(
  company: Company | undefined,
  isIndoor: boolean
): {
  address?: string;
  mapUrl?: string;
  lat?: number;
  lng?: number;
  label: string;
  photos?: string[];
} {
  const galleryFallback = resolveCompanyParkingGallery(company);

  if (isIndoor) {
    const address = company?.indoorParkingAddress?.trim() || undefined;
    const lat = company?.indoorParkingLat;
    const lng = company?.indoorParkingLng;
    const pinMap =
      lat != null && lng != null ? buildNaverMapCoordUrl(lat, lng) : undefined;
    const lotPhotos = company?.indoorParkingPhotos?.filter(Boolean) ?? [];
    return {
      address,
      lat,
      lng,
      mapUrl: company?.indoorParkingMapUrl?.trim() || pinMap || buildNaverMapSearchUrl(address),
      label: `${PARKING_LABEL_INDOOR} 주차장`,
      photos: lotPhotos.length ? lotPhotos : galleryFallback,
    };
  }
  const address = company?.outdoorParkingAddress?.trim() || undefined;
  const lat = company?.outdoorParkingLat;
  const lng = company?.outdoorParkingLng;
  const pinMap =
    lat != null && lng != null ? buildNaverMapCoordUrl(lat, lng) : undefined;
  const lotPhotos = company?.outdoorParkingPhotos?.filter(Boolean) ?? [];
  return {
    address,
    lat,
    lng,
    mapUrl: company?.outdoorParkingMapUrl?.trim() || pinMap || buildNaverMapSearchUrl(address),
    label: `${PARKING_LABEL_OUTDOOR} 주차장`,
    photos: lotPhotos.length ? lotPhotos : galleryFallback,
  };
}

const PLACEHOLDER_PARKING_IMAGE =
  'https://images.unsplash.com/photo-1542282088-fe8426682b8f?auto=format&fit=crop&q=80';

export function isPlaceholderParkingImage(url?: string): boolean {
  const src = url?.trim() ?? '';
  return !src || src.includes('photo-1542282088-fe8426682b8f');
}

/** 목록·상세 썸네일: 선택한 실내/야외 롯 사진 → 갤러리. 플레이스홀더는 쓰지 않음 */
export function companyCardPhotoUrl(
  company: Company | undefined,
  isIndoor: boolean
): string | undefined {
  return getCompanyParkingLot(company, isIndoor).photos?.[0];
}

/** B2B image_urls / image_url — 플레이스홀더 제외 */
function resolveCompanyParkingGallery(company: Company | undefined): string[] | undefined {
  if (!company) return undefined;
  const fromGallery = (company.image_urls ?? [])
    .map((u) => u.trim())
    .filter((u) => u && !u.startsWith(PLACEHOLDER_PARKING_IMAGE.slice(0, 40)));
  if (fromGallery.length) return fromGallery;

  const primary = company.image_url?.trim();
  if (primary && !primary.includes('photo-1542282088-fe8426682b8f')) {
    return [primary];
  }
  return undefined;
}

/** 손님 MY에 보여줄 주차장 위치 (업체 주소 + 기사 입력 구역 + 지도 + 주차장 사진) */
const GENERIC_LOT_NAME = /^(실내|실외|야외)\s*\d*$/;
const TYPED_LOT_NAME = /^(실내|실외|야외)/;

/**
 * 손님에게 보일 주차장 이름 (파트너스 서버 companyPlaces.lotDisplayName 과 같은 규칙).
 * 「실내1」→「실내」, 「수린나」→「실내(수린나)」, 「실내(A)」→ 그대로.
 */
export function lotDisplayName(lot: { type?: string; name?: string }): string {
  const typeWord = lot.type === 'outdoor' ? PARKING_LABEL_OUTDOOR : PARKING_LABEL_INDOOR;
  const name = String(lot.name || '').trim();
  if (!name || GENERIC_LOT_NAME.test(name)) return typeWord;
  if (TYPED_LOT_NAME.test(name)) return name;
  return `${typeWord}(${name})`;
}

/** 업체가 입고 때 고른 주차장(실내 A·B·수린나 등) — 없으면 undefined */
function assignedParkingLot(
  company: Company | undefined,
  lotId: string | undefined
): ReturnType<typeof getCompanyParkingLot> | undefined {
  const id = String(lotId || '').trim();
  if (!id || !company?.parkingLots?.length) return undefined;
  const lot = company.parkingLots.find((l) => l.id === id);
  if (!lot) return undefined;
  const address = lot.parkingAddress?.trim() || undefined;
  const fallback = getCompanyParkingLot(company, lot.type !== 'outdoor');
  return {
    address,
    lat: lot.lat,
    lng: lot.lng,
    mapUrl:
      lot.mapUrl ||
      (lot.lat != null && lot.lng != null ? buildNaverMapCoordUrl(lot.lat, lot.lng) : undefined) ||
      buildNaverMapSearchUrl(address),
    label: `${lotDisplayName(lot)} 주차장`,
    photos: lot.photos?.length ? lot.photos : fallback.photos,
  };
}

export function resolveParkingLocationDisplay(
  reservation: Reservation,
  company?: Company
): ParkingLocationDisplay | null {
  const lot = assignedParkingLot(company, reservation.parkingLotId) ?? getCompanyParkingLot(company, reservation.isIndoor);

  const zoneCandidate =
    reservation.parkingSpace?.trim() ||
    (reservation.parkingLocation && !isGenericParkingLabel(reservation.parkingLocation)
      ? reservation.parkingLocation.trim()
      : '');

  const zone = zoneCandidate && !isGenericParkingLabel(zoneCandidate) ? zoneCandidate : undefined;

  if (lot.address || (lot.lat != null && lot.lng != null)) {
    const mapUrl = lot.mapUrl || reservation.parkingLocationUrl;
    return {
      title: lot.address || lot.label,
      detail: zone ? `주차 구역 · ${zone}` : lot.label,
      mapUrl,
      lat: lot.lat,
      lng: lot.lng,
      lotPhotos: lot.photos?.length ? lot.photos : undefined,
    };
  }

  if (zone) {
    return {
      title: zone,
      mapUrl: reservation.parkingLocationUrl,
    };
  }

  return null;
}
