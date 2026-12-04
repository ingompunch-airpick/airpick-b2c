import { useEffect, useState } from 'react';
import {
  AIRLINE_OTHER_NAME,
  AIRLINE_OPTIONS,
  canonicalAirlineName,
  icnTerminalHintForAirline,
  isKnownAirlineName,
  suggestedIcnTerminalForAirline,
} from '../constants/airlines';
import type { Terminal } from '../types';
import { cn } from '../utils/cn';

const SELECT_CLASS =
  'w-full rounded-xl border border-[#e4e7ec] bg-white px-3 py-2.5 text-sm font-semibold text-ink outline-none placeholder:font-medium placeholder:text-[#b0b6c0] focus:border-brand';

const INPUT_CLASS = SELECT_CLASS;

export default function AirlineSelect({
  label,
  value,
  onChange,
  required = false,
  /** YYYY-MM-DD — 아시아나 T2 이전일 판단용 (출국일) */
  referenceDateYmd,
  /** 지금 고른 터미널 — 항공사 터미널과 같으면 안내를 숨긴다 */
  currentTerminal,
  /** 화면 읽기·AI용 이름 (예: 출국 항공사). 없으면 label */
  ariaLabel,
  name,
  invalid = false,
}: {
  label: string;
  value: string;
  onChange: (name: string) => void;
  required?: boolean;
  referenceDateYmd?: string;
  currentTerminal?: Terminal;
  ariaLabel?: string;
  name?: string;
  /** 예약하기를 눌렀는데 비어 있으면 빨갛게 */
  invalid?: boolean;
}) {
  const isCustomValue = !!value && !isKnownAirlineName(value);
  const [otherMode, setOtherMode] = useState(isCustomValue);

  useEffect(() => {
    if (isCustomValue) setOtherMode(true);
  }, [isCustomValue]);

  const showCustomInput = otherMode || isCustomValue;
  // 옛 이름으로 저장된 값(「티웨이항공」)도 지금 목록 이름으로 골라 보이게
  const selectValue = showCustomInput ? AIRLINE_OTHER_NAME : canonicalAirlineName(value);
  const suggestedTerminal = !showCustomInput ? suggestedIcnTerminalForAirline(value, referenceDateYmd) : null;
  const terminalHint =
    !showCustomInput && !(currentTerminal && suggestedTerminal === currentTerminal)
      ? icnTerminalHintForAirline(value, referenceDateYmd)
      : null;

  return (
    <div className="block">
      <span className="mb-1 block text-[13px] font-bold text-muted">
        {label}
        {required ? ' *' : ''}
      </span>
      <select
        aria-label={ariaLabel || label}
        aria-required={required || undefined}
        aria-invalid={(invalid && !showCustomInput) || undefined}
        name={name}
        value={selectValue}
        onChange={(e) => {
          const next = e.target.value;
          if (next === AIRLINE_OTHER_NAME) {
            setOtherMode(true);
            if (isKnownAirlineName(value)) onChange('');
            return;
          }
          setOtherMode(false);
          onChange(next);
        }}
        className={cn(SELECT_CLASS, invalid && !showCustomInput && 'border-rose-400 bg-rose-50/40')}
      >
        <option value="" disabled>
          항공사 선택
        </option>
        {AIRLINE_OPTIONS.map((airline) => (
          <option key={airline.id} value={airline.allowCustom ? AIRLINE_OTHER_NAME : airline.name}>
            {airline.name}
          </option>
        ))}
      </select>
      {showCustomInput && (
        <input
          // AI·화면 낭독기가 어떤 칸인지 알 수 있게 이름을 붙인다
          name={name ? `${name}_custom` : undefined}
          aria-label={`${ariaLabel || label} 직접 입력`}
          aria-required={required || undefined}
          aria-invalid={invalid || undefined}
          value={value}
          onChange={(e) => {
            setOtherMode(true);
            onChange(e.target.value);
          }}
          placeholder="항공사명 직접 입력"
          className={cn(INPUT_CLASS, 'mt-2', invalid && 'border-rose-400 bg-rose-50/40')}
        />
      )}
      {terminalHint ? (
        <p className="mt-1.5 text-[13px] font-semibold leading-snug text-amber-800">{terminalHint}</p>
      ) : null}
    </div>
  );
}
