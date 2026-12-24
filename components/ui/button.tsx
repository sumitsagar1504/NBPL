import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
const buttonVariants = cva("button", {
  variants: {
    variant: {
      default: "primary",
      outline: "outline",
      secondary: "secondary",
      destructive: "danger",
    },
  },
  defaultVariants: { variant: "default" },
});
type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants>;
export function Button({
  className,
  variant,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      data-slot="button"
      className={twMerge(clsx(buttonVariants({ variant }), className))}
      {...props}
    />
  );
}
