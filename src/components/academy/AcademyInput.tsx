"use client";

import { forwardRef, useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

interface Props extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
}

const AcademyInput = forwardRef<HTMLInputElement, Props>(
  ({ label, error, icon, className = "", type, id, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === "password";

    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block font-cinzel text-[10px] uppercase tracking-widest text-[#C5A059]/80">
            {label}
          </label>
        )}
        <div className="relative">
          {icon && (
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
              {icon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            type={isPassword && showPassword ? "text" : type}
            className={`
              w-full bg-[#0e1b30] border text-gray-200 font-crimson text-base
              px-4 py-3 ${icon ? "pl-10" : ""} ${isPassword ? "pr-12" : ""}
              placeholder-gray-600 focus:outline-none transition-colors
              ${error
                ? "border-red-500/60 focus:border-red-500"
                : "border-white/10 focus:border-[#C5A059]/60"
              }
              ${className}
            `}
            {...props}
          />
          {isPassword && (
            <button
              type="button"
              aria-label={`${showPassword ? "Ocultar" : "Mostrar"} ${label?.toLowerCase() ?? "contraseña"}`}
              aria-controls={inputId}
              disabled={props.disabled}
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute inset-y-0 right-0 flex min-h-11 w-11 items-center justify-center text-gray-400 hover:text-[#C5A059] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#C5A059] disabled:opacity-50"
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          )}
        </div>
        {error && (
          <p className="text-red-400 text-xs font-crimson">{error}</p>
        )}
      </div>
    );
  }
);

AcademyInput.displayName = "AcademyInput";
export default AcademyInput;
