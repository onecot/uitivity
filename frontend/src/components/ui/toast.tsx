import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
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

/** The variant colours the old text title used, as literal ink for SwipeToast. */
function inkFor(variant: ToastVariant, theme: ControlTheme): string {
  if (variant === "success") {
    return theme.dark ? "#47cd89" : "#067647";
  }
  if (variant === "destructive") {
    return theme.dark ? "#f97066" : "#d92d20";
  }
  return theme.ink;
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
          const ink = inkFor(variant, theme);

          return (
            <SwipeToast
              key={item.id}
              inline
              title={item.title}
              description={item.description}
              actionLabel="Đóng"
              duration={TOAST_DURATION}
              onClose={() => dismiss(item.id)}
              background={theme.surface}
              color={ink}
              fuseColor={ink}
              width={356}
              radius={12}
              className="pointer-events-auto border border-border shadow-lg"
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
