import * as React from "react";
import { cn } from "@/src/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

type Option = { value: string; label: React.ReactNode; disabled?: boolean };

/** <option> elements, however they were nested (fragments, arrays, conditions) → a flat list. */
export function readOptions(children: React.ReactNode): Option[] {
  const out: Option[] = [];
  React.Children.forEach(children, (c) => {
    if (!React.isValidElement(c)) return;
    const props = c.props as { value?: string | number; children?: React.ReactNode; disabled?: boolean };
    if (c.type === "option") {
      const { value, children: label, disabled } = props;
      out.push({ value: String(value ?? (typeof label === "string" ? label : "")), label, disabled });
    } else out.push(...readOptions(props.children));
  });
  return out;
}

export type SelectFieldProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "value" | "multiple" | "size"> & { value?: string | number };

/**
 * The app's dropdown: a shadcn Select that is written like a native one
 * (<option> children, onChange with e.target.value), so every form uses the
 * same component and looks the same in dark, light and Arabic.
 */
export const SelectField: React.FC<SelectFieldProps> = ({ value, onChange, children, className, id, name, disabled, required, title, dir, ...rest }) => {
  const options = readOptions(children);
  const current = String(value ?? "");
  const items = options.map((o) => ({ value: o.value, label: o.label }));
  return (
    <Select items={items} value={current} name={name} disabled={disabled} required={required}
      onValueChange={(v) => {
        const target = { value: String(v ?? ""), name };
        onChange?.({ target, currentTarget: target } as unknown as React.ChangeEvent<HTMLSelectElement>);
      }}>
      <SelectTrigger id={id} title={title} dir={dir} aria-label={rest["aria-label"]} data-testid={(rest as any)["data-testid"]}
        className={cn("h-auto! min-h-9 rounded-xl text-start text-xs", className)}>
        <SelectValue className="min-w-0 truncate" />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start" className="rounded-2xl bg-popover" onKeyDown={(e) => { if (e.key === "Escape") e.nativeEvent.stopPropagation(); }}>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} disabled={o.disabled} className="min-h-9 text-xs">{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
