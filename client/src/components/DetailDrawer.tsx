import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useEffect } from "react";

interface DetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  width?: "sm" | "md" | "lg";
  footer?: React.ReactNode;
}

export function DetailDrawer({
  isOpen,
  onClose,
  title,
  children,
  width = "md",
  footer,
}: DetailDrawerProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  const widthClasses = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50"
          onClick={onClose}
          data-testid="drawer-overlay"
        />
      )}
      
      <div
        className={cn(
          "fixed top-0 right-0 h-full bg-white shadow-xl z-50 flex flex-col transition-transform duration-300 ease-in-out w-full",
          widthClasses[width],
          isOpen ? "translate-x-0" : "translate-x-full"
        )}
        data-testid="detail-drawer"
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-gray-100 bg-white flex-shrink-0">
          <h2 className="font-heading text-xl font-bold text-gray-900">{title}</h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
            data-testid="button-close-drawer"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-5">
          {children}
        </div>
        
        {footer && (
          <div className="p-4 border-t border-gray-100 bg-white flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </>
  );
}

export function DrawerSection({
  title,
  children,
  className,
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-6", className)}>
      {title && (
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
          {title}
        </h3>
      )}
      {children}
    </div>
  );
}

export function DrawerField({
  label,
  value,
  className,
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex justify-between py-2 border-b border-gray-50", className)}>
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-medium text-gray-900">{value ?? "-"}</span>
    </div>
  );
}
