import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "cn";
import type * as React from "react";

interface InputProps extends React.ComponentProps<"input"> {
  bg?: boolean;
  ring?: boolean;
}

function Input({ bg = true, ring = true, className, type, ...props }: InputProps) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring disabled:bg-input/50 aria-invalid:border-destructive dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 h-8 w-full min-w-0 rounded-lg px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",

        bg && "dark:bg-input/30 bg-transparent",

        ring && [
          "border-input focus-visible:ring-ring/50 border focus-visible:ring-3",
          "aria-invalid:ring-destructive/20 aria-invalid:ring-3",
          "dark:aria-invalid:ring-destructive/40",
        ],

        className,
      )}
      {...props}
    />
  );
}

export { Input };
