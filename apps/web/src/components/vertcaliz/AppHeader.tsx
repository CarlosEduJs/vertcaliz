import {
  Database,
  Download,
  FileDown,
  FileUp,
  LayoutGrid,
  Moon,
  Plus,
  Sun,
  Upload,
} from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useVertcaliz } from "@/components/vertcaliz/VertcalizProvider";

interface AppHeaderProps {
  isOverview: boolean;
}

export function AppHeader({ isOverview }: AppHeaderProps) {
  const {
    activeEdital,
    activeNonArchivedEditais,
    isDark,
    toggleTheme,
    navigateToOverview,
    navigateToWorkspace,
    openCreateEdital,
    setMarkdownDialogOpen,
    exportActiveEditalMarkdown,
    exportActiveEditalJson,
    exportFullBackup,
    importJsonFile,
  } = useVertcaliz();

  const jsonInputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <header className="bg-background/85 sticky top-0 z-30 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={navigateToOverview}
              className="hover:bg-accent flex shrink-0 items-center gap-2 rounded-md px-1.5 py-1 text-left transition-colors"
            >
              <span className="text-base font-bold tracking-tight">vertcaliz</span>
            </button>

            <span className="text-border hidden sm:inline">/</span>

            {activeNonArchivedEditais.length > 0 && (
              <Select
                value={activeEdital && !activeEdital.arquivado ? activeEdital.id : ""}
                onValueChange={(val) => {
                  if (val) navigateToWorkspace(val);
                }}
              >
                <SelectTrigger size="sm" className="max-w-48 sm:max-w-64">
                  <SelectValue placeholder="Selecionar edital...">
                    {activeEdital ? activeEdital.nome : "Selecionar edital..."}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="min-w-fit">
                  {activeNonArchivedEditais.map((edital) => (
                    <SelectItem key={edital.id} value={edital.id}>
                      {edital.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Button
              variant={isOverview ? "secondary" : "ghost"}
              size="sm"
              className="hidden md:inline-flex"
              onClick={navigateToOverview}
            >
              <LayoutGrid className="size-3.5" />
              Todos os editais
            </Button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button size="sm" onClick={openCreateEdital}>
              <Plus className="size-3.5" />
              <span className="hidden sm:inline">Novo Edital</span>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
                <Database className="size-3.5" />
                <span className="hidden sm:inline">Dados</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {activeEdital && (
                  <>
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>Edital ativo</DropdownMenuLabel>
                      <DropdownMenuItem onClick={() => setMarkdownDialogOpen(true)}>
                        <FileUp className="mr-2 size-4" />
                        Importar Markdown
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={exportActiveEditalMarkdown}>
                        <FileDown className="mr-2 size-4" />
                        Exportar Markdown (.md)
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={exportActiveEditalJson}>
                        <Download className="mr-2 size-4" />
                        Exportar Edital (.json)
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                  </>
                )}

                <DropdownMenuGroup>
                  <DropdownMenuLabel>Backup local</DropdownMenuLabel>
                  <DropdownMenuItem onClick={exportFullBackup}>
                    <Download className="mr-2 size-4" />
                    Backup completo (.json)
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => jsonInputRef.current?.click()}>
                    <Upload className="mr-2 size-4" />
                    Importar JSON
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              variant="ghost"
              size="icon-sm"
              onClick={toggleTheme}
              aria-label={isDark ? "Ativar tema claro" : "Ativar tema escuro"}
              title={isDark ? "Ativar tema claro" : "Ativar tema escuro"}
            >
              {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
          </div>
        </div>
      </header>

      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={importJsonFile}
      />
    </>
  );
}
