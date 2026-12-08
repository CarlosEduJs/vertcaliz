import { buildTree } from "@/lib/domain";
import type { Item, Nivel, TreeNode } from "@/lib/types";

export interface MarkdownParseSummary {
  itens: Item[];
  counts: Record<Nivel, number>;
}

function parseLine(rawLine: string): { nivel: Nivel; titulo: string } | null {
  const trimmed = rawLine.trim();
  if (!trimmed) return null;

  // Headings: #, ##, ###, ####
  const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
  if (headingMatch) {
    const hashes = headingMatch[1].length;
    const titulo = headingMatch[2].trim();
    if (!titulo) return null;
    const nivel = Math.min(hashes, 4) as Nivel;
    return { nivel, titulo };
  }

  // Bullet list: - or *
  const listMatch = /^[-*]\s+(.+)$/.exec(trimmed);
  if (listMatch) {
    const titulo = listMatch[1].trim();
    if (!titulo) return null;
    return { nivel: 4, titulo };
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

  // Mantém o último item visto por nível (1..4) para resolver parentId
  const lastByNivel = new Map<Nivel, string>();
  const siblingCountByParent = new Map<string | null, number>();

  for (const rawLine of lines) {
    const parsed = parseLine(rawLine);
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
      prioridade: null,
      anotacoes: "",
      criadoEm: now,
      atualizadoEm: now,
    };

    itens.push(item);
    counts[nivel] += 1;
    lastByNivel.set(nivel, id);
  }

  return { itens, counts };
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

  const visit = (node: TreeNode) => {
    if (node.item.nivel === 1 && lines.length > 0) {
      lines.push("");
    }
    lines.push(`${prefixForNivel(node.item.nivel)} ${node.item.titulo}`);
    for (const child of node.children) {
      visit(child);
    }
  };

  for (const root of tree) {
    visit(root);
  }

  return lines.join("\n");
}

export const SAMPLE_MARKDOWN = `# Direito Constitucional
## Direitos e Garantias Fundamentais
### Direitos Individuais e Coletivos
- Direito à vida, à liberdade e à igualdade
- Liberdade de expressão e manifestação do pensamento
- Inviolabilidade de domicílio e sigilo de correspondência
### Direitos Sociais
- Direitos dos trabalhadores urbanos e rurais
## Organização do Estado
- Competências da União, Estados e Municípios

# Língua Portuguesa
## Compreensão e Interpretação de Textos
- Tipologia e gêneros textuais
- Coesão e coerência
## Morfossintaxe
- Concordância verbal e nominal
- Regência verbal e crase`;
