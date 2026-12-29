import { TIME_ZONES } from "../lib/timeZones";
import { Field, inputClass } from "./ui";

export function TimeZoneSelect({
  label,
  value,
  onChange,
  emptyLabel,
}: {
  label: string;
  value: string;
  onChange: (timeZone: string) => void;
  /** Adds an empty choice with this text. */
  emptyLabel?: string;
}) {
  // The stored zone may use a name this browser doesn't list.
  const zones =
    value && !TIME_ZONES.includes(value) ? [value, ...TIME_ZONES] : TIME_ZONES;
  return (
    <Field label={label}>
      <select
        className={inputClass}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {emptyLabel && <option value="">{emptyLabel}</option>}
        {zones.map((zone) => (
          <option key={zone} value={zone}>
            {zone.replace(/_/g, " ")}
          </option>
        ))}
      </select>
    </Field>
  );
}
