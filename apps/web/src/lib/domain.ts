import {
  type Edital,
  type Item,
  PESO_PADRAO,
  type Prioridade,
  type ProgressStats,
  type Status,
  type TreeNode,
} from "@/lib/types";

export type StatusFilter =
  | "todos"
  | "pendentes"
  | "concluidos"
  | "revisar"
  | "em_progresso"
  | "nao_iniciado";

export type PrioridadeFilter = "todas" | "sem_prioridade" | Prioridade;

export interface TreeFilters {
  query: string;
  status: StatusFilter;
  prioridade: PrioridadeFilter;
}

export const EDITAIS_STATUS_FILTERS = ["ativos", "arquivados", "todos"] as const;
export type EditalStatusFilter = (typeof EDITAIS_STATUS_FILTERS)[number];

export const EDITAIS_SORTS = ["atualizado", "nome", "progresso"] as const;
export type EditalSort = (typeof EDITAIS_SORTS)[number];

export interface EditalFilters {
  query: string;
  status: EditalStatusFilter;
  sort: EditalSort;
}

export function isDoneStatus(status: Status): boolean {
  return status === "concluido" || status === "revisar";
}

export function toggleCheckboxStatus(status: Status): Status {
  return isDoneStatus(status) ? "nao_iniciado" : "concluido";
}

export function emptyStats(): ProgressStats {
  return {
    total: 0,
    concluidos: 0,
    revisar: 0,
    emProgresso: 0,
    naoIniciado: 0,
    estudados: 0,
    pendentes: 0,
    pesoTotal: 0,
    pesoEstudado: 0,
    percentual: 0,
  };
}

export function getEffectivePeso(item: Pick<Item, "peso">): number {
  if (item.peso === null || !Number.isFinite(item.peso) || item.peso <= 0) {
    return PESO_PADRAO;
  }
  return item.peso;
}

function statsFromLeafStatus(status: Status, peso: number): ProgressStats {
  const stats = emptyStats();
  stats.total = 1;
  stats.pesoTotal = peso;
  if (status === "concluido") {
    stats.concluidos = 1;
    stats.estudados = 1;
    stats.pesoEstudado = peso;
  } else if (status === "revisar") {
    stats.revisar = 1;
    stats.estudados = 1;
    stats.pesoEstudado = peso;
  } else if (status === "em_progresso") {
    stats.emProgresso = 1;
    stats.pendentes = 1;
  } else {
    stats.naoIniciado = 1;
    stats.pendentes = 1;
  }
  stats.percentual =
    stats.pesoTotal > 0 ? Math.round((stats.pesoEstudado / stats.pesoTotal) * 100) : 0;
  return stats;
}

function mergeStats(list: ProgressStats[]): ProgressStats {
  const merged = emptyStats();
  for (const s of list) {
    merged.total += s.total;
    merged.concluidos += s.concluidos;
    merged.revisar += s.revisar;
    merged.emProgresso += s.emProgresso;
    merged.naoIniciado += s.naoIniciado;
    merged.estudados += s.estudados;
    merged.pendentes += s.pendentes;
    merged.pesoTotal += s.pesoTotal;
    merged.pesoEstudado += s.pesoEstudado;
  }
  merged.percentual =
    merged.pesoTotal > 0 ? Math.round((merged.pesoEstudado / merged.pesoTotal) * 100) : 0;
  return merged;
}

export function buildTree(itens: Item[]): TreeNode[] {
  const byParent = new Map<string | null, Item[]>();
  const idSet = new Set(itens.map((i) => i.id));

  for (const item of itens) {
    const key = item.parentId !== null && idSet.has(item.parentId) ? item.parentId : null;
    const group = byParent.get(key);
    if (group) {
      group.push(item);
    } else {
      byParent.set(key, [item]);
    }
  }

  const sortSiblings = (list: Item[]) =>
    list.sort((a, b) => a.ordem - b.ordem || a.criadoEm - b.criadoEm);

  const buildNode = (item: Item, visited: Set<string>): TreeNode => {
    visited.add(item.id);
    const rawChildren = byParent.get(item.id) ?? [];
    const sortedChildren = sortSiblings([...rawChildren]).filter((child) => !visited.has(child.id));

    if (sortedChildren.length === 0) {
      return {
        item,
        children: [],
        stats: statsFromLeafStatus(item.status, getEffectivePeso(item)),
      };
    }

    const children = sortedChildren.map((child) => buildNode(child, visited));
    return {
      item,
      children,
      stats: mergeStats(children.map((c) => c.stats)),
    };
  };

  const roots = sortSiblings([...(byParent.get(null) ?? [])]);
  const visited = new Set<string>();
  return roots.map((root) => buildNode(root, visited));
}

export function computeTreeStats(tree: TreeNode[]): ProgressStats {
  if (tree.length === 0) return emptyStats();
  return mergeStats(tree.map((node) => node.stats));
}

export function computeEditalStats(itens: Item[]): ProgressStats {
  if (itens.length === 0) return emptyStats();
  return computeTreeStats(buildTree(itens));
}

export function getDescendantIds(itens: Item[], rootId: string): string[] {
  const childrenMap = new Map<string, string[]>();
  for (const item of itens) {
    if (item.parentId !== null) {
      const list = childrenMap.get(item.parentId);
      if (list) {
        list.push(item.id);
      } else {
        childrenMap.set(item.parentId, [item.id]);
      }
    }
  }

  const descendants: string[] = [];
  const stack = [...(childrenMap.get(rootId) ?? [])];
  const visited = new Set<string>([rootId]);

  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || visited.has(current)) continue;
    visited.add(current);
    descendants.push(current);
    const children = childrenMap.get(current);
    if (children) {
      for (const c of children) {
        stack.push(c);
      }
    }
  }

  return descendants;
}

export function applyCascadingStatusUpdate(editalItens: Item[], updated: Item): Item[] {
  const prev = editalItens.find((i) => i.id === updated.id);
  const statusChanged = prev ? prev.status !== updated.status : true;
  const shouldCascade =
    statusChanged && (updated.status === "concluido" || updated.status === "nao_iniciado");

  if (!shouldCascade) {
    return [updated];
  }

  const descendantIds = new Set(getDescendantIds(editalItens, updated.id));
  if (descendantIds.size === 0) {
    return [updated];
  }

  const changed: Item[] = [updated];
  for (const item of editalItens) {
    if (descendantIds.has(item.id) && item.status !== updated.status) {
      changed.push({
        ...item,
        status: updated.status,
        atualizadoEm: updated.atualizadoEm,
      });
    }
  }
  return changed;
}

function matchesStatusFilter(status: Status, filter: StatusFilter): boolean {
  switch (filter) {
    case "todos":
      return true;
    case "pendentes":
      return !isDoneStatus(status);
    case "concluidos":
      return isDoneStatus(status);
    case "revisar":
      return status === "revisar";
    case "em_progresso":
      return status === "em_progresso";
    case "nao_iniciado":
      return status === "nao_iniciado";
  }
}

function matchesPrioridadeFilter(prioridade: Prioridade | null, filter: PrioridadeFilter): boolean {
  if (filter === "todas") return true;
  if (filter === "sem_prioridade") return prioridade === null;
  return prioridade === filter;
}

export function filterTree(nodes: TreeNode[], filters: TreeFilters): TreeNode[] {
  const query = filters.query.trim().toLowerCase();
  const hasFilter =
    query.length > 0 || filters.status !== "todos" || filters.prioridade !== "todas";

  if (!hasFilter) return nodes;

  const filterNode = (node: TreeNode): TreeNode | null => {
    const filteredChildren = node.children.map(filterNode).filter((n): n is TreeNode => n !== null);

    const selfMatchesQuery =
      query.length === 0 ||
      node.item.titulo.toLowerCase().includes(query) ||
      node.item.anotacoes.toLowerCase().includes(query);

    const selfMatchesStatus = matchesStatusFilter(node.item.status, filters.status);
    const selfMatchesPrioridade = matchesPrioridadeFilter(node.item.prioridade, filters.prioridade);

    const selfMatches = selfMatchesQuery && selfMatchesStatus && selfMatchesPrioridade;

    if (selfMatches || filteredChildren.length > 0) {
      return {
        ...node,
        children: filteredChildren,
      };
    }

    return null;
  };

  return nodes.map(filterNode).filter((n): n is TreeNode => n !== null);
}

function normalizeSearchTerm(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function filterEditais(
  editais: Edital[],
  filters: EditalFilters,
  getPercentual: (edital: Edital) => number = () => 0,
): Edital[] {
  const query = normalizeSearchTerm(filters.query.trim());

  const filtered = editais.filter((edital) => {
    if (filters.status === "ativos" && edital.arquivado) return false;
    if (filters.status === "arquivados" && !edital.arquivado) return false;
    if (query.length === 0) return true;

    return (
      normalizeSearchTerm(edital.nome).includes(query) ||
      normalizeSearchTerm(edital.descricao ?? "").includes(query)
    );
  });

  const sorted = [...filtered];

  switch (filters.sort) {
    case "nome":
      sorted.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));
      break;
    case "progresso":
      sorted.sort((a, b) => getPercentual(b) - getPercentual(a) || b.atualizadoEm - a.atualizadoEm);
      break;
    default:
      sorted.sort((a, b) => b.atualizadoEm - a.atualizadoEm);
  }

  return sorted;
}

export function getNextOrdem(itens: Item[], parentId: string | null): number {
  let max = -1;
  for (const item of itens) {
    if (item.parentId === parentId && item.ordem > max) {
      max = item.ordem;
    }
  }
  return max + 1;
}

export function getItemBreadcrumb(itens: Item[], itemId: string): string[] {
  const byId = new Map(itens.map((i) => [i.id, i]));
  const path: string[] = [];
  let current = byId.get(itemId);
  const visited = new Set<string>();

  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    path.unshift(current.titulo);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }

  return path;
}
