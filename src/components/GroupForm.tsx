import { useState } from "react";
import { useSubmit } from "../lib/useSubmit";
import { deviceTimeZone } from "../lib/timeZones";
import { Form } from "./Form";
import { TimeZoneSelect } from "./TimeZoneSelect";
import { Input } from "./ui";

export type GroupValues = {
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  timeZone: string;
};

export function GroupForm({
  initial,
  defaultName,
  submitLabel,
  success,
  onSubmit,
}: {
  initial?: Omit<GroupValues, "timeZone"> & { timeZone?: string };
  /** If set, also ask for the creator's own name, prefilled with this. */
  defaultName?: string;
  submitLabel: string;
  success: string;
  onSubmit: (values: GroupValues, memberName: string) => Promise<unknown>;
}) {
  const [values, setValues] = useState<GroupValues>({
    name: initial?.name ?? "",
    destination: initial?.destination ?? "",
    startDate: initial?.startDate ?? "",
    endDate: initial?.endDate ?? "",
    timeZone: initial?.timeZone ?? deviceTimeZone(),
  });
  const [memberName, setMemberName] = useState(defaultName ?? "");
  const { run, pending, error } = useSubmit();

  const field = (key: keyof GroupValues) => ({
    value: values[key],
    required: true,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setValues({ ...values, [key]: e.target.value }),
  });

  return (
    <Form
      submitLabel={submitLabel}
      pending={pending}
      error={error}
      onSubmit={() => void run(() => onSubmit(values, memberName), success)}
    >
      {defaultName !== undefined && (
        <Input
          label="Dein Name"
          value={memberName}
          onChange={(e) => setMemberName(e.target.value)}
          maxLength={40}
          required
        />
      )}
      <Input
        label="Name der Gruppe"
        placeholder="z. B. Sommer 2027"
        maxLength={100}
        {...field("name")}
      />
      <Input label="Reiseziel" maxLength={100} {...field("destination")} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Startdatum" type="date" {...field("startDate")} />
        <Input
          label="Enddatum"
          type="date"
          min={values.startDate}
          {...field("endDate")}
        />
      </div>
      <TimeZoneSelect
        label="Zeitzone am Reiseziel"
        value={values.timeZone}
        onChange={(timeZone) => setValues({ ...values, timeZone })}
      />
    </Form>
  );
}
