import { ChevronRight, Flag, MoreHorizontal, Pencil, Plus, StickyNote, Trash2 } from "lucide-react";
import { memo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { isDoneStatus, toggleCheckboxStatus } from "@/lib/domain";
import {
  type Item,
  NIVEL_LABELS,
  type Nivel,
  PRIORIDADE_CONFIG,
  PRIORIDADE_ORDER,
  type Prioridade,
  type ProgressStats,
  STATUS_CONFIG,
  STATUS_ORDER,
  type Status,
  type TreeNode,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export type FlatTreeRow =
  | {
      kind: "item";
      key: string;
      node: TreeNode;
      depth: number;
      isExpanded: boolean;
      hasChildren: boolean;
      isLastInMateria: boolean;
      isLastOverall: boolean;
    }
  | {
      kind: "add-child";
      key: string;
      parentItem: Item;
      childNivel: Nivel;
      depth: number;
      isLastInMateria: boolean;
      isLastOverall: boolean;
    };

export function getFlatRowEstimatedHeight(row: FlatTreeRow): number {
  const base = row.kind === "item" && row.depth === 0 ? 50 : 44;
  const endPadding = row.isLastInMateria ? (row.depth > 0 ? 8 : 0) : 0;
  const cardGap = row.isLastInMateria && !row.isLastOverall ? 12 : 0;
  return base + endPadding + cardGap;
}

const GUIDE_LEFT_PX = [24, 54, 84] as const;
const CONTENT_PADDING_LEFT_PX = [14, 34, 64, 94] as const;

interface TreeItemRowProps {
  node: TreeNode;
  depth: number;
  isExpanded: boolean;
  hasChildren: boolean;
  isLastInMateria: boolean;
  isLastOverall: boolean;
  onToggleExpand: (id: string) => void;
  onUpdateItem: (item: Item) => void;
  onStartAddChild: (parentId: string) => void;
  onOpenDetail: (item: Item) => void;
  onRequestDelete: (item: Item) => void;
}

function statsEqual(a: ProgressStats, b: ProgressStats): boolean {
  return (
    a.total === b.total &&
    a.concluidos === b.concluidos &&
    a.revisar === b.revisar &&
    a.emProgresso === b.emProgresso &&
    a.naoIniciado === b.naoIniciado &&
    a.pesoTotal === b.pesoTotal &&
    a.pesoEstudado === b.pesoEstudado &&
    a.percentual === b.percentual
  );
}

function arePropsEqual(prev: TreeItemRowProps, next: TreeItemRowProps): boolean {
  return (
    prev.node.item === next.node.item &&
    prev.depth === next.depth &&
    prev.isExpanded === next.isExpanded &&
    prev.hasChildren === next.hasChildren &&
    prev.isLastInMateria === next.isLastInMateria &&
    prev.isLastOverall === next.isLastOverall &&
    prev.onToggleExpand === next.onToggleExpand &&
    prev.onUpdateItem === next.onUpdateItem &&
    prev.onStartAddChild === next.onStartAddChild &&
    prev.onOpenDetail === next.onOpenDetail &&
    prev.onRequestDelete === next.onRequestDelete &&
    statsEqual(prev.node.stats, next.node.stats)
  );
}

type ActiveMenu = "priority" | "status" | "actions" | null;

export const TreeItemRow = memo(function TreeItemRow({
  node,
  depth,
  isExpanded,
  hasChildren,
  isLastInMateria,
  isLastOverall,
  onToggleExpand,
  onUpdateItem,
  onStartAddChild,
  onOpenDetail,
  onRequestDelete,
}: TreeItemRowProps) {
  const { item, stats } = node;
  const isDone = isDoneStatus(item.status);
  const canAddChild = item.nivel < 4;
  const [activeMenu, setActiveMenu] = useState<ActiveMenu>(null);

  const childNivel = Math.min(item.nivel + 1, 4) as Nivel;
  const isMateria = depth === 0;
  const statusCfg = STATUS_CONFIG[item.status];
  const prioCfg = item.prioridade ? PRIORIDADE_CONFIG[item.prioridade] : null;

  const handleCheckboxChange = () => {
    onUpdateItem({
      ...item,
      status: toggleCheckboxStatus(item.status),
      atualizadoEm: Date.now(),
    });
  };

  const handleStatusChange = (status: Status) => {
    onUpdateItem({
      ...item,
      status,
      atualizadoEm: Date.now(),
    });
  };

  const handlePriorityChange = (prioridade: Prioridade | null) => {
    onUpdateItem({
      ...item,
      prioridade,
      atualizadoEm: Date.now(),
    });
  };

  const priorityTrigger = (
    <button
      type="button"
      onClick={activeMenu === "priority" ? undefined : () => setActiveMenu("priority")}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors",
        prioCfg
          ? prioCfg.badgeClass
          : "text-muted-foreground/60 hover:border-border hover:bg-muted/60 border-transparent opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
      )}
      aria-label="Definir prioridade"
    >
      <Flag className="size-3 shrink-0" />
      {prioCfg && <span className="hidden md:inline">{prioCfg.label}</span>}
    </button>
  );

  const statusTrigger = (
    <Badge
      variant="outline"
      onClick={activeMenu === "status" ? undefined : () => setActiveMenu("status")}
      className={cn(
        "cursor-pointer gap-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:w-26 sm:justify-center",
        statusCfg.badgeClass,
      )}
    >
      <span className={`size-1.5 shrink-0 rounded-full ${statusCfg.dotClass}`} />
      <span className="hidden sm:inline">{statusCfg.shortLabel}</span>
    </Badge>
  );

  const actionsTrigger = (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={activeMenu === "actions" ? undefined : () => setActiveMenu("actions")}
      className="text-muted-foreground size-7 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
      aria-label="Mais ações"
    >
      <MoreHorizontal className="size-4" />
    </Button>
  );

  const paddingLeft = CONTENT_PADDING_LEFT_PX[Math.min(depth, 3)] ?? 94;

  return (
    <div className={cn("min-w-0", isLastInMateria && !isLastOverall && "pb-3")}>
      <div
        className={cn(
          "bg-card/70 relative min-w-0 border-x",
          isMateria && "rounded-t-xl border-t shadow-xs",
          isLastInMateria && "rounded-b-xl border-b",
          !isMateria && isLastInMateria && "pb-1.5",
        )}
      >
        {depth > 0 &&
          GUIDE_LEFT_PX.slice(0, depth).map((leftPx, idx) => (
            <span
              key={leftPx}
              aria-hidden="true"
              style={{ left: `${leftPx}px` }}
              className={cn(
                "pointer-events-none absolute top-0 bottom-0 border-l",
                idx === 0 ? "border-border/60" : "border-border/50",
              )}
            />
          ))}

        <div
          style={{ paddingLeft: `${paddingLeft}px`, paddingRight: "14px" }}
          className={cn(
            "group flex items-center gap-2 rounded-lg transition-colors",
            isMateria ? "hover:bg-accent/40 py-3" : "hover:bg-accent/50 py-2",
          )}
        >
          <div className="flex w-5 shrink-0 items-center justify-center">
            {hasChildren ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground size-6"
                aria-label={isExpanded ? "Recolher" : "Expandir"}
                aria-expanded={isExpanded}
                onClick={() => onToggleExpand(item.id)}
              >
                <ChevronRight
                  className={cn(
                    "size-4 transition-transform duration-150",
                    isExpanded && "rotate-90",
                  )}
                />
              </Button>
            ) : (
              <span className="bg-border size-1.5 rounded-full" />
            )}
          </div>

          <Checkbox
            checked={isDone}
            onCheckedChange={handleCheckboxChange}
            aria-label={`Marcar ${item.titulo}`}
          />

          <button
            type="button"
            onClick={() => onOpenDetail(item)}
            className="flex min-w-0 flex-1 items-center gap-2 text-left outline-none"
          >
            <span
              className={cn(
                "truncate text-sm",
                isMateria && "font-semibold tracking-tight",
                item.nivel === 2 && "font-medium",
                item.status === "concluido" && !hasChildren && "text-muted-foreground line-through",
              )}
            >
              {item.titulo}
            </span>

            {item.anotacoes.trim().length > 0 && (
              <StickyNote
                className="size-3.5 shrink-0 text-amber-500/80"
                aria-label="Possui anotações"
              />
            )}
          </button>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {item.peso !== null && (
              <Badge
                variant="outline"
                title={`Peso (grau de importância): ${item.peso}`}
                className="text-muted-foreground hidden text-[11px] font-medium tabular-nums sm:inline-flex"
              >
                Peso {item.peso}
              </Badge>
            )}

            {hasChildren && (
              <div className="hidden items-center gap-2 sm:flex">
                <div className="bg-muted hidden h-1.5 w-16 overflow-hidden rounded-full lg:block">
                  <div
                    className="bg-primary h-full transition-all"
                    style={{ width: `${stats.percentual}%` }}
                  />
                </div>
                <span className="text-muted-foreground min-w-14 text-right text-xs font-medium tabular-nums">
                  {stats.estudados}/{stats.total} · {stats.percentual}%
                </span>
              </div>
            )}

            <div className="flex justify-end md:w-22">
              {activeMenu === "priority" ? (
                <DropdownMenu
                  defaultOpen
                  onOpenChange={(open) => {
                    if (!open) setActiveMenu(null);
                  }}
                >
                  <DropdownMenuTrigger render={priorityTrigger} />
                  <DropdownMenuContent align="end">
                    {PRIORIDADE_ORDER.map((p) => (
                      <DropdownMenuItem key={p} onClick={() => handlePriorityChange(p)}>
                        <span
                          className={`mr-2 size-2 rounded-full ${PRIORIDADE_CONFIG[p].dotClass}`}
                        />
                        {PRIORIDADE_CONFIG[p].label}
                      </DropdownMenuItem>
                    ))}
                    {item.prioridade !== null && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => handlePriorityChange(null)}>
                          Remover prioridade
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                priorityTrigger
              )}
            </div>

            {activeMenu === "status" ? (
              <DropdownMenu
                defaultOpen
                onOpenChange={(open) => {
                  if (!open) setActiveMenu(null);
                }}
              >
                <DropdownMenuTrigger render={statusTrigger} />
                <DropdownMenuContent align="end">
                  {STATUS_ORDER.map((s) => (
                    <DropdownMenuItem key={s} onClick={() => handleStatusChange(s)}>
                      <span className={`mr-2 size-2 rounded-full ${STATUS_CONFIG[s].dotClass}`} />
                      {STATUS_CONFIG[s].label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              statusTrigger
            )}

            {canAddChild ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hidden size-7 shrink-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 md:inline-flex"
                title={`Adicionar ${NIVEL_LABELS[childNivel]}`}
                aria-label={`Adicionar ${NIVEL_LABELS[childNivel]}`}
                onClick={() => onStartAddChild(item.id)}
              >
                <Plus className="size-3.5" />
              </Button>
            ) : (
              <span className="hidden size-7 shrink-0 md:block" aria-hidden="true" />
            )}

            {activeMenu === "actions" ? (
              <DropdownMenu
                defaultOpen
                onOpenChange={(open) => {
                  if (!open) setActiveMenu(null);
                }}
              >
                <DropdownMenuTrigger render={actionsTrigger} />
                <DropdownMenuContent align="end" className="min-w-55">
                  <DropdownMenuItem onClick={() => onOpenDetail(item)}>
                    <Pencil className="mr-2 size-4" />
                    Editar e anotações
                  </DropdownMenuItem>
                  {canAddChild && (
                    <DropdownMenuItem onClick={() => onStartAddChild(item.id)}>
                      <Plus className="mr-2 size-4" />
                      Adicionar {NIVEL_LABELS[childNivel]}
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => onRequestDelete(item)}>
                    <Trash2 className="mr-2 size-4" />
                    Excluir
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              actionsTrigger
            )}
          </div>
        </div>
      </div>
    </div>
  );
}, arePropsEqual);

interface AddChildRowProps {
  parentItem: Item;
  childNivel: Nivel;
  depth: number;
  isLastInMateria: boolean;
  isLastOverall: boolean;
  onSubmit: (parentItem: Item, nivel: Nivel, titulo: string) => void;
  onCancel: () => void;
}

export function AddChildRow({
  parentItem,
  childNivel,
  depth,
  isLastInMateria,
  isLastOverall,
  onSubmit,
  onCancel,
}: AddChildRowProps) {
  const [title, setTitle] = useState("");
  const paddingLeft = CONTENT_PADDING_LEFT_PX[Math.min(depth, 3)] ?? 94;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onSubmit(parentItem, childNivel, trimmed);
    setTitle("");
    onCancel();
  };

  return (
    <div className={cn(isLastInMateria && !isLastOverall && "pb-3")}>
      <div
        className={cn(
          "bg-card/70 relative border-x",
          isLastInMateria && "rounded-b-xl border-b pb-1.5",
        )}
      >
        {GUIDE_LEFT_PX.slice(0, depth).map((leftPx, idx) => (
          <span
            key={leftPx}
            aria-hidden="true"
            style={{ left: `${leftPx}px` }}
            className={cn(
              "pointer-events-none absolute top-0 bottom-0 border-l",
              idx === 0 ? "border-border/60" : "border-border/50",
            )}
          />
        ))}

        <form
          onSubmit={handleSubmit}
          style={{ paddingLeft: `${paddingLeft + 24}px`, paddingRight: "14px" }}
          className="flex items-center gap-2 py-1.5"
        >
          <Input
            value={title}
            bg={false}
            ring={false}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={`Novo ${NIVEL_LABELS[childNivel].toLowerCase()}...`}
            className="h-8 text-sm"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                onCancel();
              }
            }}
          />
          <Button type="submit" size="sm" className="h-8" disabled={!title.trim()}>
            Adicionar
          </Button>
          <Button type="button" variant="ghost" size="sm" className="h-8" onClick={onCancel}>
            Cancelar
          </Button>
        </form>
      </div>
    </div>
  );
}
