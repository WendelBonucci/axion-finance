import { CalendarDays } from "lucide-react";
import { useId, useRef } from "react";
import { useLanguage } from "@/i18n/language";

export default function CalendarField({ initial, onChange }: { initial: string; onChange?: (value: string) => void }) {
  const { t: tr } = useLanguage();

  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  function open() {
    const field = ref.current;
    if (!field) return;
    field.focus();
    try {
      field.showPicker?.();
    } catch {
      field.focus();
    }
  }
  return (
    <div className="calendar-field">
      <label htmlFor={id}>{tr("Data")}</label>
      <input
        ref={ref}
        id={id}
        type="date"
        name="date"
        min="1900-01-01"
        max="2999-12-31"
        required
        defaultValue={initial}
        onChange={(e) => onChange?.(e.target.validity.valid ? e.target.value : "")}
      />
      <button type="button" aria-label="Abrir calendário" onClick={open}>
        <CalendarDays size={18} />
      </button>
    </div>
  );
}
