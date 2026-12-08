import {
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  FileText,
  FolderTree,
  Pencil,
  Plus,
  Search,
  X,
} from "lucide-react";
import { parseAsString, parseAsStringLiteral, throttle, useQueryStates } from "nuqs";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  AddChildRow,
  type FlatTreeRow,
  getFlatRowEstimatedHeight,
  TreeItemRow,
} from "@/components/vertcaliz/TreeItemRow";
import {
  buildTree,
  computeTreeStats,
  filterTree,
  type PrioridadeFilter,
  type StatusFilter,
} from "@/lib/domain";
import {
  type Edital,
  type Item,
  type Nivel,
  PRIORIDADE_CONFIG,
  PRIORIDADE_ORDER,
  type TreeNode,
} from "@/lib/types";

const WORKSPACE_STATUS_FILTERS = [
  "todos",
  "pendentes",
  "concluidos",
  "revisar",
] as const satisfies readonly StatusFilter[];

const WORKSPACE_PRIORIDADE_FILTERS = [
  "todas",
  "sem_prioridade",
  "muito_alta",
  "alta",
  "media",
  "baixa",
  "muito_baixa",
] as const satisfies readonly PrioridadeFilter[];

const VIRTUALIZE_THRESHOLD = 50;
const VIRTUAL_OVERSCAN_PX = 450;

function flattenVisibleTree(
  roots: TreeNode[],
  expandedIds: Set<string>,
  forceExpand: boolean,
  addingChildParentId: string | null,
): FlatTreeRow[] {
  const rows: FlatTreeRow[] = [];

  for (let r = 0; r < roots.length; r++) {
    const rootStartIdx = rows.length;
    const walk = (node: TreeNode, depth: number) => {
      const hasChildren = node.children.length > 0;
      const isAddingChildHere = addingChildParentId === node.item.id;
      const isExpanded = forceExpand || expandedIds.has(node.item.id);

      rows.push({
        kind: "item",
        key: node.item.id,
        node,
        depth,
        isExpanded,
        hasChildren: hasChildren || isAddingChildHere,
        isLastInMateria: false,
        isLastOverall: false,
      });

      if ((hasChildren || isAddingChildHere) && isExpanded) {
        for (const child of node.children) {
          walk(child, depth + 1);
        }
        if (isAddingChildHere) {
          const childNivel = Math.min(node.item.nivel + 1, 4) as Nivel;
          rows.push({
            kind: "add-child",
            key: `add-${node.item.id}`,
            parentItem: node.item,
            childNivel,
            depth: depth + 1,
            isLastInMateria: false,
            isLastOverall: false,
          });
        }
      }
    };

    walk(roots[r], 0);
    if (rows.length > rootStartIdx) {
      rows[rows.length - 1].isLastInMateria = true;
    }
  }

  if (rows.length > 0) {
    rows[rows.length - 1].isLastOverall = true;
  }

  return rows;
}

function findIndexForOffset(offsets: number[], target: number): number {
  let low = 0;
  let high = offsets.length - 2;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (offsets[mid + 1] <= target) {
      low = mid + 1;
    } else if (offsets[mid] > target) {
      high = mid - 1;
    } else {
      return mid;
    }
  }
  return Math.max(0, Math.min(low, offsets.length - 2));
}

function useWindowRowRange(rows: FlatTreeRow[], listRef: React.RefObject<HTMLDivElement | null>) {
  const shouldVirtualize = rows.length > VIRTUALIZE_THRESHOLD;

  const { offsets, totalHeight } = useMemo(() => {
    if (!shouldVirtualize) {
      return { offsets: [] as number[], totalHeight: 0 };
    }
    const nextOffsets = new Array<number>(rows.length + 1);
    nextOffsets[0] = 0;
    for (let i = 0; i < rows.length; i++) {
      nextOffsets[i + 1] = nextOffsets[i] + getFlatRowEstimatedHeight(rows[i]);
    }
    return { offsets: nextOffsets, totalHeight: nextOffsets[rows.length] };
  }, [rows, shouldVirtualize]);

  const [range, setRange] = useState<{ start: number; end: number }>({ start: 0, end: 40 });

  useEffect(() => {
    if (!shouldVirtualize || typeof window === "undefined") {
      return;
    }

    let rafId = 0;

    const updateRange = () => {
      rafId = 0;
      const el = listRef.current;
      if (!el || offsets.length < 2) return;

      const rect = el.getBoundingClientRect();
      const viewTop = Math.max(0, -rect.top - VIRTUAL_OVERSCAN_PX);
      const viewBottom = Math.max(0, -rect.top + window.innerHeight + VIRTUAL_OVERSCAN_PX);

      const start = findIndexForOffset(offsets, viewTop);
      const end = Math.min(rows.length, findIndexForOffset(offsets, viewBottom) + 1);

      setRange((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
    };

    const scheduleUpdate = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(updateRange);
      }
    };

    updateRange();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [shouldVirtualize, offsets, rows.length, listRef]);

  if (!shouldVirtualize) {
    return {
      start: 0,
      end: rows.length,
      topSpacer: 0,
      bottomSpacer: 0,
    };
  }

  const start = Math.min(range.start, Math.max(0, rows.length - 1));
  const end = Math.min(Math.max(range.end, start + 1), rows.length);
  const topSpacer = offsets[start] ?? 0;
  const bottomSpacer = Math.max(0, totalHeight - (offsets[end] ?? totalHeight));

  return { start, end, topSpacer, bottomSpacer };
}

interface EditalWorkspaceProps {
  edital: Edital;
  itens: Item[];
  onEditEdital: () => void;
  onDuplicateEdital: () => void;
  onOpenMarkdownImport: () => void;
  onCreateRootMateria: (titulo: string) => void;
  onCreateChild: (parentItem: Item, nivel: Nivel, titulo: string) => void;
  onUpdateItem: (item: Item) => void;
  onOpenDetail: (item: Item) => void;
  onRequestDeleteItem: (item: Item) => void;
}

export function EditalWorkspace({
  edital,
  itens,
  onEditEdital,
  onDuplicateEdital,
  onOpenMarkdownImport,
  onCreateRootMateria,
  onCreateChild,
  onUpdateItem,
  onOpenDetail,
  onRequestDeleteItem,
}: EditalWorkspaceProps) {
  const [filters, setFilters] = useQueryStates(
    {
      q: parseAsString.withDefault(""),
      status: parseAsStringLiteral(WORKSPACE_STATUS_FILTERS).withDefault("todos"),
      prioridade: parseAsStringLiteral(WORKSPACE_PRIORIDADE_FILTERS).withDefault("todas"),
    },
    { history: "replace", limitUrlUpdates: throttle(300) },
  );

  const query = filters.q;
  const statusFilter = filters.status;
  const prioridadeFilter = filters.prioridade;

  const [newMateriaTitle, setNewMateriaTitle] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [addingChildParentId, setAddingChildParentId] = useState<string | null>(null);
  const itensRef = useRef(itens);
  itensRef.current = itens;
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void edital.id;
    const rootIds = itensRef.current
      .filter((i) => i.parentId === null || i.nivel === 1)
      .map((i) => i.id);
    setExpandedIds(new Set(rootIds));
    setAddingChildParentId(null);
  }, [edital.id]);

  const deferredQuery = useDeferredValue(query);
  const deferredStatus = useDeferredValue(statusFilter);
  const deferredPrioridade = useDeferredValue(prioridadeFilter);

  const fullTree = useMemo(() => buildTree(itens), [itens]);
  const stats = useMemo(() => computeTreeStats(fullTree), [fullTree]);

  const filteredTree = useMemo(
    () =>
      filterTree(fullTree, {
        query: deferredQuery,
        status: deferredStatus,
        prioridade: deferredPrioridade,
      }),
    [fullTree, deferredQuery, deferredStatus, deferredPrioridade],
  );

  const hasActiveFilter =
    deferredQuery.trim().length > 0 || deferredStatus !== "todos" || deferredPrioridade !== "todas";

  const visibleRows = useMemo(
    () => flattenVisibleTree(filteredTree, expandedIds, hasActiveFilter, addingChildParentId),
    [filteredTree, expandedIds, hasActiveFilter, addingChildParentId],
  );

  const { start, end, topSpacer, bottomSpacer } = useWindowRowRange(visibleRows, listRef);

  const handleToggleExpand = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleStartAddChild = useCallback((parentId: string) => {
    setAddingChildParentId(parentId);
    setExpandedIds((prev) => {
      if (prev.has(parentId)) return prev;
      const next = new Set(prev);
      next.add(parentId);
      return next;
    });
  }, []);

  const handleCancelAddChild = useCallback(() => {
    setAddingChildParentId(null);
  }, []);

  const handleExpandAll = () => {
    setExpandedIds(new Set(itens.filter((i) => i.nivel < 4).map((i) => i.id)));
  };

  const handleCollapseAll = () => {
    setExpandedIds(new Set());
  };

  const handleAddMateria = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMateriaTitle.trim();
    if (!trimmed) return;
    onCreateRootMateria(trimmed);
    setNewMateriaTitle("");
  };

  return (
    <div className="grid min-w-0 gap-5">
      <Card className="py-4" ring={false} bg={false}>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-xl font-semibold tracking-tight">{edital.nome}</h1>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={onEditEdital}
                  title="Editar edital"
                  aria-label="Editar edital"
                >
                  <Pencil className="size-3.5" />
                </Button>
              </div>
              {edital.descricao && (
                <p className="text-muted-foreground mt-0.5 text-sm">{edital.descricao}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={onDuplicateEdital}
                title="Criar uma cópia deste edital"
              >
                <Copy className="mr-1.5 size-3.5" />
                Duplicar edital
              </Button>
            </div>
          </div>

          <div className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="flex items-baseline gap-2">
                <span className="text-primary text-2xl font-bold tracking-tight tabular-nums">
                  {stats.percentual}%
                </span>
                <span className="text-muted-foreground text-xs tabular-nums">
                  {stats.estudados} de {stats.total}{" "}
                  {stats.total === 1 ? "tópico estudado" : "tópicos estudados"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant="outline"
                  className="border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-600 dark:text-emerald-400"
                >
                  {stats.concluidos} concluídos
                </Badge>
                <Badge
                  variant="outline"
                  className="border-amber-500/30 bg-amber-500/10 text-[11px] text-amber-600 dark:text-amber-400"
                >
                  {stats.revisar} revisar
                </Badge>
                <Badge
                  variant="outline"
                  className="border-sky-500/30 bg-sky-500/10 text-[11px] text-sky-600 dark:text-sky-400"
                >
                  {stats.emProgresso} estudando
                </Badge>
                <Badge variant="outline" className="text-[11px]">
                  {stats.naoIniciado} não iniciados
                </Badge>
              </div>
            </div>

            <Progress value={stats.percentual} />
          </div>
        </CardContent>
      </Card>

      {itens.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-52 flex-1 sm:max-w-xs">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
              <Input
                value={query}
                onChange={(e) => setFilters({ q: e.target.value || null })}
                placeholder="Buscar matéria, assunto ou tema..."
                className="h-8 pr-8 pl-8 text-sm"
              />
              {query && (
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
              value={[statusFilter]}
              onValueChange={(vals) => {
                const next = vals[0] as (typeof WORKSPACE_STATUS_FILTERS)[number] | undefined;
                if (next) setFilters({ status: next });
              }}
              variant="outline"
              size="sm"
            >
              <ToggleGroupItem value="todos">Todos</ToggleGroupItem>
              <ToggleGroupItem value="pendentes">Pendentes</ToggleGroupItem>
              <ToggleGroupItem value="concluidos">Concluídos</ToggleGroupItem>
              <ToggleGroupItem value="revisar">Revisar</ToggleGroupItem>
            </ToggleGroup>

            <Select
              value={prioridadeFilter}
              onValueChange={(val) => {
                if (val) {
                  setFilters({ prioridade: val as (typeof WORKSPACE_PRIORIDADE_FILTERS)[number] });
                }
              }}
            >
              <SelectTrigger size="sm" className="w-40">
                <SelectValue>
                  {prioridadeFilter === "todas"
                    ? "Todas prioridades"
                    : prioridadeFilter === "sem_prioridade"
                      ? "Sem prioridade"
                      : PRIORIDADE_CONFIG[prioridadeFilter].label}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas prioridades</SelectItem>
                {PRIORIDADE_ORDER.map((p) => (
                  <SelectItem key={p} value={p}>
                    <span className="flex items-center gap-2">
                      <span className={`size-2 rounded-full ${PRIORIDADE_CONFIG[p].dotClass}`} />
                      {PRIORIDADE_CONFIG[p].label}
                    </span>
                  </SelectItem>
                ))}
                <SelectItem value="sem_prioridade">Sem prioridade</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground h-8 gap-1 text-xs"
              onClick={handleExpandAll}
            >
              <ChevronsUpDown className="size-3.5" />
              Expandir tudo
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground h-8 gap-1 text-xs"
              onClick={handleCollapseAll}
            >
              <ChevronsDownUp className="size-3.5" />
              Recolher tudo
            </Button>
          </div>
        </div>
      )}

      <div className="flex w-full min-w-0 flex-wrap items-center gap-2">
        <form onSubmit={handleAddMateria} className="flex min-w-56 flex-1 items-center gap-2">
          <Input
            value={newMateriaTitle}
            onChange={(e) => setNewMateriaTitle(e.target.value)}
            placeholder="Adicionar nova matéria (ex: Direito Administrativo)..."
            className="bg-card/60 h-9 min-w-0"
          />
          <Button type="submit" size="lg" disabled={!newMateriaTitle.trim()}>
            <Plus className="mr-1.5 size-4" />
            Matéria
          </Button>
        </form>
        <div className="hidden h-9 w-0.5 border-l sm:block" />
        <Button size="lg" className="w-full sm:w-auto" onClick={onOpenMarkdownImport}>
          <FileText className="mr-1.5 size-3.5" />
          Importar em massa
        </Button>
      </div>

      {itens.length === 0 ? (
        <Empty className="bg-card/40 border py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FolderTree className="text-primary size-5" />
            </EmptyMedia>
            <EmptyTitle>Edital ainda vazio</EmptyTitle>
            <EmptyDescription>
              Cole o conteúdo programático do edital (# Matéria, ## Assunto, ### Subassunto, - Tema)
              ou adicione matérias manualmente acima.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={onOpenMarkdownImport}>
              <FileText className="mr-1.5 size-4" />
              Importar conteúdo em massa
            </Button>
          </EmptyContent>
        </Empty>
      ) : filteredTree.length === 0 ? (
        <Empty className="bg-card/40 border py-10">
          <EmptyHeader>
            <EmptyTitle>Nenhum tópico encontrado</EmptyTitle>
            <EmptyDescription>
              Nenhum conteúdo corresponde aos filtros selecionados.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFilters({ q: null, status: null, prioridade: null });
              }}
            >
              Limpar filtros
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div ref={listRef} className="min-w-0">
          {topSpacer > 0 && <div style={{ height: `${topSpacer}px` }} aria-hidden="true" />}
          {visibleRows
            .slice(start, end)
            .map((row) =>
              row.kind === "item" ? (
                <TreeItemRow
                  key={row.key}
                  node={row.node}
                  depth={row.depth}
                  isExpanded={row.isExpanded}
                  hasChildren={row.hasChildren}
                  isLastInMateria={row.isLastInMateria}
                  isLastOverall={row.isLastOverall}
                  onToggleExpand={handleToggleExpand}
                  onUpdateItem={onUpdateItem}
                  onStartAddChild={handleStartAddChild}
                  onOpenDetail={onOpenDetail}
                  onRequestDelete={onRequestDeleteItem}
                />
              ) : (
                <AddChildRow
                  key={row.key}
                  parentItem={row.parentItem}
                  childNivel={row.childNivel}
                  depth={row.depth}
                  isLastInMateria={row.isLastInMateria}
                  isLastOverall={row.isLastOverall}
                  onSubmit={onCreateChild}
                  onCancel={handleCancelAddChild}
                />
              ),
            )}
          {bottomSpacer > 0 && <div style={{ height: `${bottomSpacer}px` }} aria-hidden="true" />}
        </div>
      )}
    </div>
  );
}
