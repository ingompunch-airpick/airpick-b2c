/** 접수증 공개 API 응답 (토큰 검증 후) */
export interface ReceiptPublic {
  id: string;
  /** 예약번호(AP-…). 예전 예약에는 없을 수 있다 */
  bookingNo?: string;
  companyId?: string;
  companyName: string;
  userName: string;
  carModel: string;
  carNumber: string;
  phone: string;
  departureDate: string;
  departureTime: string;
  arrivalDate: string;
  arrivalTime: string;
  departureTerminal: string;
  arrivalTerminal?: string;
  destination?: string;
  departureAirline?: string;
  departureFlight?: string;
  arrivalAirline?: string;
  arrivalFlight?: string;
  totalPrice: number;
  pointSpentWon?: number;
  isIndoor: boolean;
  createdAt: string;
  status: string;
  /** 손님이 고른 인계 방식 — 대면(출국장)이면 true. 예전 서버 응답엔 없음 */
  /** 인계 방식 확정값 — 있으면 가장 먼저 */
  handoffType?: string;
  faceToFace?: boolean;
  valetFee?: number;
  dropFee?: number;
  parkingProductId?: string;
}
