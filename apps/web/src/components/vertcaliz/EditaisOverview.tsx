import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  BookOpen,
  Copy,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { parseAsString, parseAsStringLiteral, throttle, useQueryStates } from "nuqs";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  computeEditalStats,
  EDITAIS_SORTS,
  EDITAIS_STATUS_FILTERS,
  type EditalSort,
  type EditalStatusFilter,
  filterEditais,
} from "@/lib/domain";
import type { Edital, Item, ProgressStats } from "@/lib/types";

interface EditaisOverviewProps {
  editais: Edital[];
  itensByEdital: Record<string, Item[]>;
  onOpenEdital: (id: string) => void;
  onCreateEdital: () => void;
  onCreateSampleEdital: () => void;
  onEditEdital: (edital: Edital) => void;
  onDuplicateEdital: (edital: Edital) => void;
  onToggleArchive: (edital: Edital) => void;
  onDeleteEdital: (edital: Edital) => void;
}

const SORT_LABELS: Record<EditalSort, string> = {
  atualizado: "Mais recentes",
  nome: "Nome (A-Z)",
  progresso: "Maior progresso",
};

function formatRelativeDate(timestamp: number): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(timestamp));
}

export function EditaisOverview({
  editais,
  itensByEdital,
  onOpenEdital,
  onCreateEdital,
  onCreateSampleEdital,
  onEditEdital,
  onDuplicateEdital,
  onToggleArchive,
  onDeleteEdital,
}: EditaisOverviewProps) {
  const [filters, setFilters] = useQueryStates(
    {
      q: parseAsString.withDefault(""),
      status: parseAsStringLiteral(EDITAIS_STATUS_FILTERS).withDefault("ativos"),
      sort: parseAsStringLiteral(EDITAIS_SORTS).withDefault("atualizado"),
    },
    { history: "replace", limitUrlUpdates: throttle(300) },
  );

  const { q, status, sort } = filters;

  const statsByEdital = useMemo(() => {
    const map: Record<string, ProgressStats> = {};
    for (const edital of editais) {
      map[edital.id] = computeEditalStats(itensByEdital[edital.id] ?? []);
    }
    return map;
  }, [editais, itensByEdital]);

  const activeCount = useMemo(() => editais.filter((e) => !e.arquivado).length, [editais]);
  const archivedCount = editais.length - activeCount;

  const displayedEditais = useMemo(
    () =>
      filterEditais(editais, { query: q, status, sort }, (edital) => {
        return statsByEdital[edital.id]?.percentual ?? 0;
      }),
    [editais, q, status, sort, statsByEdital],
  );

  const hasQueryOrSort = q.trim().length > 0 || sort !== "atualizado";

  const clearFilters = () => {
    setFilters({ q: null, status: null, sort: null });
  };

  if (editais.length === 0) {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <Empty className="bg-card/50 border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookOpen className="text-primary size-5" />
            </EmptyMedia>
            <EmptyTitle>Nenhum edital cadastrado</EmptyTitle>
            <EmptyDescription>
              Cadastre seu primeiro concurso e cole o conteúdo programático para verticalizar em
              segundos. Tudo fica salvo offline no seu navegador.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button onClick={onCreateEdital}>
                <Plus className="mr-1.5 size-4" />
                Novo Edital
              </Button>
              <Button variant="outline" onClick={onCreateSampleEdital}>
                Testar com edital modelo
              </Button>
            </div>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  const title =
    status === "arquivados"
      ? "Editais Arquivados"
      : status === "todos"
        ? "Todos os Editais"
        : "Meus Editais";

  const description =
    status === "arquivados"
      ? "Editais arquivados mantêm todos os dados e podem ser restaurados."
      : status === "todos"
        ? "Todos os seus editais, ativos e arquivados, em um só lugar."
        : "Acompanhe o progresso geral e alterne rapidamente entre seus concursos.";

  const isStatusEmpty = displayedEditais.length === 0 && !hasQueryOrSort;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="text-muted-foreground text-sm">{description}</p>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
        <div className="relative min-w-0">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input
            value={q}
            onChange={(event) => setFilters({ q: event.target.value || null })}
            placeholder="Buscar edital por nome ou descrição..."
            className="h-8 pr-8 pl-8 text-sm"
            aria-label="Buscar editais"
          />
          {q && (
            <button
              type="button"
              onClick={() => setFilters({ q: null })}
              className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2"
              aria-label="Limpar busca"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <ToggleGroup
          value={[status]}
          onValueChange={(vals) => {
            const next = vals[0] as EditalStatusFilter | undefined;
            if (next) setFilters({ status: next });
          }}
          variant="outline"
          size="sm"
        >
          <ToggleGroupItem value="ativos">Ativos ({activeCount})</ToggleGroupItem>
          <ToggleGroupItem value="arquivados">Arquivados ({archivedCount})</ToggleGroupItem>
          <ToggleGroupItem value="todos">Todos ({editais.length})</ToggleGroupItem>
        </ToggleGroup>

        <Select
          value={sort}
          onValueChange={(val) => {
            if (val) setFilters({ sort: val as EditalSort });
          }}
        >
          <SelectTrigger size="sm" className="w-full sm:w-44" aria-label="Ordenar editais">
            <SelectValue>{SORT_LABELS[sort]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {EDITAIS_SORTS.map((option) => (
              <SelectItem key={option} value={option}>
                {SORT_LABELS[option]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {displayedEditais.length === 0 ? (
        isStatusEmpty ? (
          <Empty className="bg-card/50 border py-10">
            <EmptyHeader>
              <EmptyTitle>
                {status === "arquivados"
                  ? "Nenhum edital arquivado"
                  : "Todos os editais estão arquivados"}
              </EmptyTitle>
              <EmptyDescription>
                {status === "arquivados"
                  ? "Quando você arquivar um edital, ele aparecerá aqui."
                  : "Crie um novo edital ou restaure um edital arquivado."}
              </EmptyDescription>
            </EmptyHeader>
            {status === "ativos" && archivedCount > 0 && (
              <EmptyContent>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setFilters({ status: "arquivados" })}
                >
                  <Archive className="mr-1.5 size-4" />
                  Ver arquivados ({archivedCount})
                </Button>
              </EmptyContent>
            )}
          </Empty>
        ) : (
          <Empty className="bg-card/50 border py-10">
            <EmptyHeader>
              <EmptyTitle>Nenhum edital encontrado</EmptyTitle>
              <EmptyDescription>
                Nenhum edital corresponde aos filtros selecionados.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Limpar filtros
              </Button>
            </EmptyContent>
          </Empty>
        )
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {displayedEditais.map((edital) => {
            const stats = statsByEdital[edital.id] ?? computeEditalStats([]);

            return (
              <Card
                key={edital.id}
                className="group hover:border-foreground/20 flex flex-col justify-between transition-colors"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <CardTitle className="truncate text-base">{edital.nome}</CardTitle>
                      {edital.descricao ? (
                        <CardDescription className="mt-1 line-clamp-2 text-xs">
                          {edital.descricao}
                        </CardDescription>
                      ) : (
                        <CardDescription className="mt-1 text-xs">
                          Atualizado em {formatRelativeDate(edital.atualizadoEm)}
                        </CardDescription>
                      )}
                    </div>

                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button variant="ghost" size="icon-sm" aria-label="Ações do edital" />
                        }
                      >
                        <MoreVertical className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => onEditEdital(edital)}>
                          <Pencil className="mr-2 size-4" />
                          Renomear / editar
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onDuplicateEdital(edital)}>
                          <Copy className="mr-2 size-4" />
                          Duplicar estrutura
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onToggleArchive(edital)}>
                          {edital.arquivado ? (
                            <>
                              <ArchiveRestore className="mr-2 size-4" />
                              Restaurar
                            </>
                          ) : (
                            <>
                              <Archive className="mr-2 size-4" />
                              Arquivar
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => onDeleteEdital(edital)}
                        >
                          <Trash2 className="mr-2 size-4" />
                          Excluir
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>

                <CardContent className="grid gap-3 pb-3">
                  <div className="grid gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium tabular-nums">
                        {stats.estudados}/{stats.total}{" "}
                        <span className="text-muted-foreground font-normal">tópicos estudados</span>
                      </span>
                      <span className="text-primary font-semibold tabular-nums">
                        {stats.percentual}%
                      </span>
                    </div>
                    <Progress value={stats.percentual} />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline" className="text-[11px] font-normal">
                      {stats.concluidos} concluídos
                    </Badge>
                    {stats.revisar > 0 && (
                      <Badge
                        variant="outline"
                        className="border-amber-500/30 bg-amber-500/10 text-[11px] font-normal text-amber-600 dark:text-amber-400"
                      >
                        {stats.revisar} revisar
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[11px] font-normal">
                      {stats.pendentes} pendentes
                    </Badge>
                  </div>
                </CardContent>

                <CardFooter className="pt-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full justify-between"
                    onClick={() => onOpenEdital(edital.id)}
                  >
                    Abrir edital
                    <ArrowRight className="size-4" />
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
