import type { SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";

type Option = { label: string; value: string };

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> & {
  label?: string;
  options: Option[];
};

export function BrandSelect({ label, options, id, className = "", ...props }: Props) {
  const selectId = id || `rq-select-${label?.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "field"}`;
  return (
    <div className="min-w-0">
      {label && <label className="rq-label" htmlFor={selectId}>{label}</label>}
      <div className="relative">
        <select {...props} id={selectId} className={`rq-select appearance-none pe-10 ${className}`}>
          {options.map((option) => (
            <option value={option.value} key={option.value}>{option.label}</option>
          ))}
        </select>
        <ChevronDown size={15} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-[#9aa5a8]" />
      </div>
    </div>
  );
}
