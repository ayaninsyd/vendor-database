"use client";

import * as React from "react";
import { cn } from "../../lib/utils";
import { ChevronDown } from "lucide-react";

interface SelectProps {
  value: string;
  onValueChange: (value: string) => void;
  children: React.ReactNode;
  className?: string;
}

interface SelectItemProps {
  value: string;
  children: React.ReactNode;
  badge?: string | number;
}

export function Select({ value, onValueChange, children, className }: SelectProps) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  // Get display text from children
  const items = React.Children.toArray(children) as React.ReactElement<SelectItemProps>[];
  const selectedItem = items.find((item) => item.props.value === value);
  const displayText = selectedItem?.props.children || "Select...";

  // Close on click outside
  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          "flex items-center justify-between w-full px-4 py-3 text-left",
          "bg-white border border-stone-200 rounded-lg shadow-sm",
          "hover:border-stone-300 focus:outline-none focus:ring-2 focus:ring-[#e86f3a]/20 focus:border-[#e86f3a]",
          "transition-all duration-150"
        )}
      >
        <span className="text-stone-900 font-medium">{displayText}</span>
        <ChevronDown
          className={cn(
            "w-5 h-5 text-stone-400 transition-transform duration-200",
            open && "transform rotate-180"
          )}
        />
      </button>

      {open && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-stone-200 rounded-lg shadow-lg overflow-hidden">
          {items.map((item) => (
            <button
              key={item.props.value}
              type="button"
              onClick={() => {
                onValueChange(item.props.value);
                setOpen(false);
              }}
              className={cn(
                "flex items-center justify-between w-full px-4 py-3 text-left",
                "hover:bg-stone-50 transition-colors",
                value === item.props.value && "bg-[#fef7f4]"
              )}
            >
              <span
                className={cn(
                  "font-medium",
                  value === item.props.value ? "text-[#e86f3a]" : "text-stone-700"
                )}
              >
                {item.props.children}
              </span>
              {item.props.badge !== undefined && (
                <span
                  className={cn(
                    "px-2 py-0.5 text-xs font-medium rounded-full",
                    value === item.props.value
                      ? "bg-[#e86f3a] text-white"
                      : "bg-stone-100 text-stone-600"
                  )}
                >
                  {item.props.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function SelectItem({ value, children, badge }: SelectItemProps) {
  // This is a placeholder component - actual rendering is done in Select
  return null;
}
