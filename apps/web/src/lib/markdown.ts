import { buildTree } from "@/lib/domain";
import type { Item, Nivel, Prioridade, TreeNode } from "@/lib/types";

export interface MarkdownParseSummary {
  itens: Item[];
  counts: Record<Nivel, number>;
  warnings: string[];
}

interface ParsedLine {
  nivel: Nivel;
  titulo: string;
  prioridade?: Prioridade;
  peso?: number;
}

const PRIORIDADE_ALIASES: Record<string, Prioridade> = {
  muito_alta: "muito_alta",
  alta: "alta",
  media: "media",
  baixa: "baixa",
  muito_baixa: "muito_baixa",
};

const PRIORIDADE_VALUES = "muito_alta, alta, media, baixa ou muito_baixa";

function normalizeMetadataToken(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[\s_-]+/g, "_");
}

function parsePesoValue(rawValue: string): number | null {
  const normalized = rawValue.trim().replace(",", ".");
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(normalized)) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

function extractMetadata(
  rawTitle: string,
  lineNumber: number,
  warnings: string[],
): { titulo: string; prioridade?: Prioridade; peso?: number } {
  let titulo = rawTitle.trim();
  let prioridade: Prioridade | undefined;
  let peso: number | undefined;

  while (true) {
    const match = /\[([^[\]]+)\]\s*$/.exec(titulo);
    if (!match) break;

    const content = match[1].trim();
    const colonIndex = content.indexOf(":");
    if (colonIndex === -1) break;

    const key = normalizeMetadataToken(content.slice(0, colonIndex));
    const rawValue = content.slice(colonIndex + 1).trim();

    if (key === "prioridade") {
      const resolved = PRIORIDADE_ALIASES[normalizeMetadataToken(rawValue)];
      if (!resolved) {
        warnings.push(
          `Linha ${lineNumber}: prioridade inválida "${rawValue}" em "${titulo}". Use ${PRIORIDADE_VALUES}.`,
        );
        break;
      }
      if (prioridade === undefined) prioridade = resolved;
      titulo = titulo.slice(0, match.index).trimEnd();
      continue;
    }

    if (key === "peso") {
      const resolved = parsePesoValue(rawValue);
      if (resolved === null) {
        warnings.push(
          `Linha ${lineNumber}: peso inválido "${rawValue}" em "${titulo}". Use um número positivo (ex.: 10 ou 2,5).`,
        );
        break;
      }
      if (peso === undefined) peso = resolved;
      titulo = titulo.slice(0, match.index).trimEnd();
      continue;
    }

    break;
  }

  return { titulo, prioridade, peso };
}

function parseLine(rawLine: string, lineNumber: number, warnings: string[]): ParsedLine | null {
  const trimmed = rawLine.trim();
  if (!trimmed) return null;

  const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
  if (headingMatch) {
    const hashes = headingMatch[1].length;
    const metadata = extractMetadata(headingMatch[2], lineNumber, warnings);
    if (!metadata.titulo) return null;
    const nivel = Math.min(hashes, 4) as Nivel;
    return { nivel, ...metadata };
  }

  const listMatch = /^[-*]\s+(.+)$/.exec(trimmed);
  if (listMatch) {
    const metadata = extractMetadata(listMatch[1], lineNumber, warnings);
    if (!metadata.titulo) return null;
    return { nivel: 4, ...metadata };
  }

  return null;
}

/**
 * Converte texto Markdown em itens planos vinculados ao edital.
 * Cada linha vira um Item filho do item de nível menor mais próximo acima dela.
 */
export function parseMarkdownToItems(
  markdown: string,
  editalId: string,
  options?: { baseOrdem?: number; now?: number },
): MarkdownParseSummary {
  const lines = markdown.split(/\r?\n/);
  const now = options?.now ?? Date.now();
  const baseOrdem = options?.baseOrdem ?? 0;

  const itens: Item[] = [];
  const counts: Record<Nivel, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const warnings: string[] = [];
  const itemsById = new Map<string, Item>();

  // Mantém o último item visto por nível (1..4) para resolver parentId
  const lastByNivel = new Map<Nivel, string>();
  const siblingCountByParent = new Map<string | null, number>();

  for (let index = 0; index < lines.length; index++) {
    const parsed = parseLine(lines[index], index + 1, warnings);
    if (!parsed) continue;

    const { nivel, titulo } = parsed;

    // Limpa níveis >= nivel atual para que um novo # não deixe ## antigo como pai de ###
    for (const n of [1, 2, 3, 4] as Nivel[]) {
      if (n >= nivel) {
        lastByNivel.delete(n);
      }
    }

    // Procura o pai de nível menor mais próximo acima
    let parentId: string | null = null;
    for (let n = nivel - 1; n >= 1; n--) {
      const candidate = lastByNivel.get(n as Nivel);
      if (candidate) {
        parentId = candidate;
        break;
      }
    }

    const parent = parentId ? itemsById.get(parentId) : undefined;
    const currentSiblings = siblingCountByParent.get(parentId) ?? 0;
    const ordem = parentId === null ? baseOrdem + currentSiblings : currentSiblings;
    siblingCountByParent.set(parentId, currentSiblings + 1);

    const id = crypto.randomUUID();
    const item: Item = {
      id,
      editalId,
      parentId,
      nivel,
      titulo,
      ordem,
      status: "nao_iniciado",
      prioridade: parsed.prioridade ?? parent?.prioridade ?? null,
      peso: parsed.peso ?? parent?.peso ?? null,
      anotacoes: "",
      criadoEm: now,
      atualizadoEm: now,
    };

    itens.push(item);
    itemsById.set(id, item);
    counts[nivel] += 1;
    lastByNivel.set(nivel, id);
  }

  return { itens, counts, warnings };
}

export function exportEditalToMarkdown(itens: Item[]): string {
  const tree = buildTree(itens);
  const lines: string[] = [];

  const prefixForNivel = (nivel: Nivel): string => {
    switch (nivel) {
      case 1:
        return "#";
      case 2:
        return "##";
      case 3:
        return "###";
      case 4:
        return "-";
    }
  };

  const metadataForItem = (item: Item): string => {
    const parts: string[] = [];
    if (item.prioridade !== null) {
      parts.push(`[prioridade: ${item.prioridade}]`);
    }
    if (item.peso !== null) {
      parts.push(`[peso: ${item.peso}]`);
    }
    return parts.length > 0 ? ` ${parts.join(" ")}` : "";
  };

  const visit = (node: TreeNode) => {
    if (node.item.nivel === 1 && lines.length > 0) {
      lines.push("");
    }
    lines.push(
      `${prefixForNivel(node.item.nivel)} ${node.item.titulo}${metadataForItem(node.item)}`,
    );
    for (const child of node.children) {
      visit(child);
    }
  };

  for (const root of tree) {
    visit(root);
  }

  return lines.join("\n");
}

export const SAMPLE_MARKDOWN = `# Direito Constitucional [prioridade: alta] [peso: 10]
## Direitos e Garantias Fundamentais [peso: 6]
### Direitos Individuais e Coletivos [prioridade: muito_alta] [peso: 4]
- Direito à vida, à liberdade e à igualdade [peso: 2]
- Liberdade de expressão e manifestação do pensamento
- Inviolabilidade de domicílio e sigilo de correspondência
### Direitos Sociais [peso: 2]
- Direitos dos trabalhadores urbanos e rurais
## Organização do Estado [peso: 4]
- Competências da União, Estados e Municípios

# Língua Portuguesa [prioridade: media] [peso: 8]
## Compreensão e Interpretação de Textos [peso: 4]
- Tipologia e gêneros textuais
- Coesão e coerência
## Morfossintaxe [peso: 4]
- Concordância verbal e nominal
- Regência verbal e crase [prioridade: alta] [peso: 2]`;
