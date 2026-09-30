import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "btn-apple inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer select-none disabled:pointer-events-none disabled:text-[#7a7a7a] disabled:opacity-60",
  {
    variants: {
      variant: {
        default:
          "bg-[#0066cc] text-[#ffffff] rounded-full typo-body border border-transparent",
        outline:
          "bg-transparent text-[#0066cc] border border-[#0066cc] rounded-full typo-body",
        utility:
          "bg-[#1d1d1f] text-[#ffffff] rounded-[8px] typo-button-utility border border-transparent",
        pearl:
          "bg-[#fafafc] text-[#333333] border-[3px] border-[#f0f0f0] rounded-[11px] typo-caption",
        hero:
          "bg-[#0066cc] text-[#ffffff] rounded-full typo-button-large border border-transparent",
        iconCircular:
          "bg-[rgba(210,210,215,0.64)] text-[#1d1d1f] rounded-full border border-transparent",
        link:
          "bg-transparent text-[#0066cc] typo-body p-0 rounded-none",
        linkOnDark:
          "bg-transparent text-[#2997ff] typo-body p-0 rounded-none",
      },
      size: {
        default: "px-[22px] py-[11px]",
        sm: "px-[15px] py-[7px] typo-button-utility",
        lg: "px-[28px] py-[14px]",
        icon: "h-[44px] w-[44px] rounded-full p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
