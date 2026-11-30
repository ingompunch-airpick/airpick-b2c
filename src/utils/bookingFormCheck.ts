/**
 * 예약 폼 — 어떤 칸이 틀렸는지 (사람·AI 에이전트 모두에게 칸 이름으로 알려 주기 위함)
 */
import type { BookingForm } from '../lib/reservations';
import { AIRLINE_OTHER_NAME } from '../constants/airlines';
import { formatPhoneInput, isValidMobilePhone } from './contact';
import { isLikelyCarNumber } from './carNumber';

/** 폼 input 의 name 과 같다 */
export type BookingFieldKey =
  | 'name'
  | 'tel'
  | 'departure_airline'
  | 'departure_flight'
  | 'return_airline'
  | 'return_flight'
  | 'car_number'
  | 'car_model';

export const BOOKING_FIELD_LABELS: Record<BookingFieldKey, string> = {
  name: '이름',
  tel: '휴대전화(010-1234-5678)',
  departure_airline: '출국 항공사',
  departure_flight: '가는 편명',
  return_airline: '귀국 항공사',
  return_flight: '오는 편명',
  car_number: '차량번호(예: 12가3456)',
  car_model: '차량 모델',
};

/** 화면 위에서 아래 순서 — 첫 번째 틀린 칸으로 이동할 때 쓴다 */
export function invalidBookingFields(form: BookingForm): BookingFieldKey[] {
  const out: BookingFieldKey[] = [];
  if (!form.userName.trim()) out.push('name');
  if (!isValidMobilePhone(form.phone)) out.push('tel');
  if (!form.departureAirline.trim()) out.push('departure_airline');
  if (!form.departureFlight.trim()) out.push('departure_flight');
  if (!form.arrivalAirline.trim()) out.push('return_airline');
  if (!form.arrivalFlight.trim()) out.push('return_flight');
  if (!isLikelyCarNumber(form.carNumber)) out.push('car_number');
  if (!form.carModel.trim()) out.push('car_model');
  return out;
}

export function invalidFieldsMessage(keys: BookingFieldKey[]): string {
  if (!keys.length) return '';
  return `입력을 확인해 주세요: ${keys.map((k) => BOOKING_FIELD_LABELS[k]).join(', ')}`;
}

const flight = (v: string) => v.toUpperCase().replace(/\s+/g, '');

/**
 * 자동 입력 도구가 칸에 값만 넣고 입력 이벤트를 보내지 않으면 화면엔 글자가 보여도 앱은 빈칸으로 안다.
 * 앱 값이 비어 있는 칸만 화면에 보이는 값으로 채운다 (앱 값이 있으면 그대로 둔다).
 */
export function fillEmptyFromFormElement(
  form: BookingForm,
  el: HTMLFormElement | null
): BookingForm {
  if (!el) return form;
  const read = (name: string): string => {
    const node = el.elements.namedItem(name);
    if (!node || !('value' in node)) return '';
    return String((node as unknown as { value?: string }).value ?? '').trim();
  };
  const airline = (name: string): string => {
    const v = read(name);
    // 「기타」를 고르면 아래 직접 입력 칸(name_custom)에 항공사명이 있다
    if (v === AIRLINE_OTHER_NAME) return read(`${name}_custom`);
    return v;
  };

  const next: BookingForm = { ...form };
  let changed = false;
  const fill = <K extends keyof BookingForm>(key: K, value: string) => {
    if (!String(next[key] ?? '').trim() && value) {
      next[key] = value as BookingForm[K];
      changed = true;
    }
  };

  fill('userName', read('name'));
  fill('phone', read('tel') ? formatPhoneInput(read('tel')) : '');
  fill('departureAirline', airline('departure_airline'));
  fill('departureFlight', flight(read('departure_flight')));
  fill('arrivalAirline', airline('return_airline'));
  fill('arrivalFlight', flight(read('return_flight')));
  fill('carNumber', read('car_number'));
  fill('carModel', read('car_model'));
  return changed ? next : form;
}
