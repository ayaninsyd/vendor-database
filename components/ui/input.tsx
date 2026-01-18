import * as React from "react";
import { cn } from "../../lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

export function Input({ className, type, ...props }: InputProps) {
  return (
    <input
      type={type}
      className={cn(
        "w-full px-4 py-3 text-base text-stone-900 bg-white",
        "border border-stone-200 rounded-lg shadow-sm",
        "placeholder:text-stone-400",
        "hover:border-stone-300",
        "focus:outline-none focus:ring-2 focus:ring-[#e86f3a]/20 focus:border-[#e86f3a]",
        "transition-all duration-150",
        "disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-stone-50",
        className
      )}
      {...props}
    />
  );
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

export function Textarea({ className, ...props }: TextareaProps) {
  return (
    <textarea
      className={cn(
        "w-full px-4 py-3 text-base text-stone-900 bg-white",
        "border border-stone-200 rounded-lg shadow-sm",
        "placeholder:text-stone-400",
        "hover:border-stone-300",
        "focus:outline-none focus:ring-2 focus:ring-[#e86f3a]/20 focus:border-[#e86f3a]",
        "transition-all duration-150",
        "disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-stone-50",
        "resize-none",
        className
      )}
      {...props}
    />
  );
}
