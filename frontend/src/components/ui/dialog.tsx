import type { ComponentProps } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import BorderGlow from "@/components/reactbits/BorderGlow/BorderGlow.tsx";
import { XIcon } from "@/components/icons.tsx";
import { useDarkMode } from "@/lib/use-landing-data.ts";
import { cn } from "@/lib/utils.ts";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

function DialogContent({
  className,
  children,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  const dark = useDarkMode();

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay backdrop-blur-[2px]" />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          "fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 outline-none",
          className,
        )}
        {...props}
      >
        <BorderGlow
          backgroundColor={dark ? "#121826" : "#ffffff"}
          borderRadius={12}
          glowColor={dark ? "221 83 70" : "221 83 58"}
          glowIntensity={0.9}
          colors={dark ? ["#6f9bff", "#a78bfa", "#47cd89"] : ["#155eef", "#7c3aed", "#47cd89"]}
          className="w-full p-6 shadow-2xl"
        >
          {children}
          <DialogPrimitive.Close
            className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            aria-label="Đóng"
          >
            <XIcon className="size-4" />
          </DialogPrimitive.Close>
        </BorderGlow>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

function DialogHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("space-y-1.5 pr-8", className)} {...props} />;
}

function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      className={cn("text-base font-semibold text-foreground", className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
};
