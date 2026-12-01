import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertIcon, BellIcon, CheckIcon } from "@/components/icons.tsx";
import SwipeToast from "@/components/reactbits/SwipeToast/SwipeToast.tsx";
import { useControlTheme, type ControlTheme } from "@/lib/use-control-theme.ts";

type ToastVariant = "default" | "success" | "destructive";

type ToastInput = {
  title: string;
  description?: string;
  variant?: ToastVariant;
};

type ToastItem = ToastInput & { id: number };

type ToastContextValue = {
  toast: (input: ToastInput) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const TOAST_DURATION = 4500;

/** Accent colour for the countdown fuse bar, matching the design tokens. */
function accentFor(variant: ToastVariant, theme: ControlTheme): string {
  if (variant === "success") {
    return theme.dark ? "#47cd89" : "#067647";
  }
  if (variant === "destructive") {
    return theme.dark ? "#f97066" : "#d92d20";
  }
  return theme.primary;
}

function iconFor(variant: ToastVariant): ReactNode {
  if (variant === "success") {
    return <CheckIcon className="text-success" />;
  }
  if (variant === "destructive") {
    return <AlertIcon className="text-destructive" />;
  }
  return <BellIcon className="text-primary" />;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const theme = useControlTheme();

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((input: ToastInput) => {
    const id = nextId.current++;
    setItems((current) => [...current, { ...input, id }]);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Below the sticky header and above the mobile tab bar; the stack grows
          downward, and each toast is inline so they never overlap. */}
      <div className="pointer-events-none fixed inset-x-4 top-20 z-[100] flex flex-col sm:inset-x-auto sm:right-6 sm:top-24 sm:w-96">
        {items.map((item) => {
          const variant = item.variant ?? "default";

          return (
            <SwipeToast
              key={item.id}
              inline
              title={item.title}
              description={item.description}
              icon={iconFor(variant)}
              closeButton
              duration={TOAST_DURATION}
              onClose={() => dismiss(item.id)}
              background={theme.surface}
              color={theme.ink}
              fuseColor={accentFor(variant, theme)}
              width={384}
              radius={12}
              className="pointer-events-auto w-full"
              cardClassName="border border-border"
            />
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return context;
}
