export type Prioridade = "muito_alta" | "alta" | "media" | "baixa" | "muito_baixa";

export type Status = "nao_iniciado" | "em_progresso" | "concluido" | "revisar";

export type Nivel = 1 | 2 | 3 | 4; // 1 Matéria, 2 Assunto, 3 Subassunto, 4 Tema

export interface Edital {
  id: string;
  nome: string;
  descricao?: string;
  arquivado: boolean;
  criadoEm: number;
  atualizadoEm: number;
}

export interface Item {
  id: string;
  editalId: string;
  parentId: string | null;
  nivel: Nivel;
  titulo: string;
  ordem: number;
  status: Status;
  prioridade: Prioridade | null;
  peso: number | null;
  anotacoes: string;
  criadoEm: number;
  atualizadoEm: number;
}

export interface ArquivoExportado {
  app: "vertcaliz";
  schemaVersion: 1 | 2;
  exportadoEm: number;
  editais: Edital[];
  itens: Item[];
}

export interface TreeNode {
  item: Item;
  children: TreeNode[];
  stats: ProgressStats;
}

export interface ProgressStats {
  total: number;
  concluidos: number;
  revisar: number;
  emProgresso: number;
  naoIniciado: number;
  estudados: number; // concluido + revisar
  pendentes: number; // nao_iniciado + em_progresso
  pesoTotal: number;
  pesoEstudado: number;
  percentual: number;
}

export const PESO_PADRAO = 1;

export const NIVEL_LABELS: Record<Nivel, string> = {
  1: "Matéria",
  2: "Assunto",
  3: "Subassunto",
  4: "Tema",
};

export const STATUS_CONFIG: Record<
  Status,
  { label: string; shortLabel: string; badgeClass: string; dotClass: string }
> = {
  nao_iniciado: {
    label: "Não Iniciado",
    shortLabel: "Não iniciado",
    badgeClass: "bg-muted text-muted-foreground border-border/60 hover:bg-muted/80",
    dotClass: "bg-muted-foreground/60",
  },
  em_progresso: {
    label: "Estudando",
    shortLabel: "Estudando",
    badgeClass:
      "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30 hover:bg-sky-500/20",
    dotClass: "bg-sky-500",
  },
  concluido: {
    label: "Concluído",
    shortLabel: "Concluído",
    badgeClass:
      "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20",
    dotClass: "bg-emerald-500",
  },
  revisar: {
    label: "Revisar",
    shortLabel: "Revisar",
    badgeClass:
      "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/20",
    dotClass: "bg-amber-500",
  },
};

export const PRIORIDADE_CONFIG: Record<
  Prioridade,
  { label: string; badgeClass: string; dotClass: string }
> = {
  muito_alta: {
    label: "Muito Alta",
    badgeClass: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
    dotClass: "bg-rose-500",
  },
  alta: {
    label: "Alta",
    badgeClass: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30",
    dotClass: "bg-orange-500",
  },
  media: {
    label: "Média",
    badgeClass: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400 border-yellow-500/30",
    dotClass: "bg-yellow-500",
  },
  baixa: {
    label: "Baixa",
    badgeClass: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",
    dotClass: "bg-blue-500",
  },
  muito_baixa: {
    label: "Muito Baixa",
    badgeClass: "bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30",
    dotClass: "bg-slate-500",
  },
};

export const PRIORIDADE_ORDER: Prioridade[] = [
  "muito_alta",
  "alta",
  "media",
  "baixa",
  "muito_baixa",
];

export const STATUS_ORDER: Status[] = ["nao_iniciado", "em_progresso", "revisar", "concluido"];
