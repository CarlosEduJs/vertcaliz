import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { AppDialogs } from "@/components/vertcaliz/AppDialogs";
import { AppHeader } from "@/components/vertcaliz/AppHeader";
import { useVertcaliz } from "@/components/vertcaliz/VertcalizProvider";

interface AppShellProps {
  isOverview: boolean;
  children: ReactNode;
}

export function AppShell({ isOverview, children }: AppShellProps) {
  const { showBackupReminder, dismissBackupReminder, exportFullBackup } = useVertcaliz();

  return (
    <div className="bg-background text-foreground min-h-screen">
      <AppHeader isOverview={isOverview} />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {showBackupReminder && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-700 dark:text-amber-300">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0" />
              <span>
                Seus dados ficam salvos apenas neste navegador. Faça um backup periódico em JSON
                para não perder seu progresso.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={exportFullBackup}
              >
                Exportar backup agora
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={dismissBackupReminder}
              >
                Depois
              </Button>
            </div>
          </div>
        )}

        {children}
      </main>

      <AppDialogs />
      <Toaster position="bottom-right" />
    </div>
  );
}

export function AppLoading() {
  return (
    <div className="text-muted-foreground grid gap-4 py-12 text-center text-sm">
      Carregando seus editais...
    </div>
  );
}
