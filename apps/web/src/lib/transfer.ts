import { z } from "zod";
import type { ArquivoExportado, Edital, Item } from "@/lib/types";

const PrioridadeSchema = z.enum(["muito_alta", "alta", "media", "baixa", "muito_baixa"]);

const StatusSchema = z.enum(["nao_iniciado", "em_progresso", "concluido", "revisar"]);

const NivelSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);

const EditalSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  descricao: z.string().optional(),
  arquivado: z.boolean(),
  criadoEm: z.number(),
  atualizadoEm: z.number(),
});

const ItemSchema = z.object({
  id: z.string().min(1),
  editalId: z.string().min(1),
  parentId: z.string().nullable(),
  nivel: NivelSchema,
  titulo: z.string().min(1),
  ordem: z.number(),
  status: StatusSchema,
  prioridade: PrioridadeSchema.nullable(),
  peso: z.number().positive().nullable().default(null),
  anotacoes: z.string(),
  criadoEm: z.number(),
  atualizadoEm: z.number(),
});

export const ArquivoExportadoSchema = z.object({
  app: z.literal("vertcaliz"),
  schemaVersion: z.union([z.literal(1), z.literal(2)]),
  exportadoEm: z.number(),
  editais: z.array(EditalSchema),
  itens: z.array(ItemSchema),
});

export function buildExportBundle(
  editais: Edital[],
  itens: Item[],
  now = Date.now(),
): ArquivoExportado {
  const editalIds = new Set(editais.map((e) => e.id));
  return {
    app: "vertcaliz",
    schemaVersion: 2,
    exportadoEm: now,
    editais,
    itens: itens.filter((i) => editalIds.has(i.editalId)),
  };
}

export function parseExportJson(rawText: string): ArquivoExportado {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Arquivo JSON inválido.");
  }

  const result = ArquivoExportadoSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error(
      "Formato de backup incompatível. Verifique se o arquivo foi exportado pelo vertcaliz.",
    );
  }
  return result.data;
}

/**
 * Regenera todos os IDs mantendo as relações editalId e parentId intactas.
 * Garante que importar o mesmo arquivo duas vezes nunca sobrescreva dados existentes.
 */
export function cloneWithFreshIds(
  editais: Edital[],
  itens: Item[],
  options?: { now?: number; renameSuffix?: string; unarchive?: boolean },
): { editais: Edital[]; itens: Item[] } {
  const now = options?.now ?? Date.now();
  const editalIdMap = new Map<string, string>();
  const itemIdMap = new Map<string, string>();

  const newEditais: Edital[] = editais.map((edital) => {
    const newId = crypto.randomUUID();
    editalIdMap.set(edital.id, newId);
    return {
      ...edital,
      id: newId,
      nome: options?.renameSuffix ? `${edital.nome}${options.renameSuffix}` : edital.nome,
      arquivado: options?.unarchive ? false : edital.arquivado,
      criadoEm: now,
      atualizadoEm: now,
    };
  });

  // Primeiro gera todos os novos IDs de itens para suportar qualquer ordem no array
  for (const item of itens) {
    itemIdMap.set(item.id, crypto.randomUUID());
  }

  const newItens: Item[] = [];
  for (const item of itens) {
    const newEditalId = editalIdMap.get(item.editalId);
    const newId = itemIdMap.get(item.id);
    if (!newEditalId || !newId) continue;

    const newParentId = item.parentId !== null ? (itemIdMap.get(item.parentId) ?? null) : null;

    newItens.push({
      ...item,
      id: newId,
      editalId: newEditalId,
      parentId: newParentId,
      criadoEm: now,
      atualizadoEm: now,
    });
  }

  return { editais: newEditais, itens: newItens };
}

export function duplicateEditalData(
  edital: Edital,
  itens: Item[],
  now = Date.now(),
): { edital: Edital; itens: Item[] } {
  const cloned = cloneWithFreshIds([edital], itens, {
    now,
    renameSuffix: " (Cópia)",
    unarchive: true,
  });
  return {
    edital: cloned.editais[0],
    itens: cloned.itens,
  };
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function slugifyFilename(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "edital"
  );
}
