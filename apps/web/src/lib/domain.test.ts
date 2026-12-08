import { describe, expect, it } from "vitest";
import {
  applyCascadingStatusUpdate,
  buildTree,
  computeEditalStats,
  filterEditais,
  filterTree,
  getDescendantIds,
  toggleCheckboxStatus,
} from "./domain";
import { exportEditalToMarkdown, parseMarkdownToItems } from "./markdown";
import {
  buildExportBundle,
  cloneWithFreshIds,
  duplicateEditalData,
  parseExportJson,
} from "./transfer";
import type { Edital, Item } from "./types";

describe("domain: progress & tree rules", () => {
  it("counts only leaf items and treats concluido + revisar as done", () => {
    const { itens } = parseMarkdownToItems(
      `# Direito Constitucional
## Direitos Fundamentais
- Direito à vida
- Liberdade de expressão
# Português
- Crase`,
      "edital-1",
    );

    const vida = itens.find((i) => i.titulo === "Direito à vida");
    const liberdade = itens.find((i) => i.titulo === "Liberdade de expressão");
    if (!vida || !liberdade) throw new Error("Expected items not found");
    vida.status = "concluido";
    liberdade.status = "revisar";

    const tree = buildTree(itens);
    expect(tree).toHaveLength(2);

    expect(tree[0].stats.total).toBe(2);
    expect(tree[0].stats.estudados).toBe(2);
    expect(tree[0].stats.concluidos).toBe(1);
    expect(tree[0].stats.revisar).toBe(1);
    expect(tree[0].stats.percentual).toBe(100);

    const overall = computeEditalStats(itens);
    expect(overall.total).toBe(3);
    expect(overall.estudados).toBe(2);
    expect(overall.pendentes).toBe(1);
    expect(overall.percentual).toBe(67);
  });

  it("toggles checkbox status between nao_iniciado and concluido", () => {
    expect(toggleCheckboxStatus("nao_iniciado")).toBe("concluido");
    expect(toggleCheckboxStatus("em_progresso")).toBe("concluido");
    expect(toggleCheckboxStatus("concluido")).toBe("nao_iniciado");
    expect(toggleCheckboxStatus("revisar")).toBe("nao_iniciado");
  });

  it("finds all descendants for cascade deletion", () => {
    const { itens } = parseMarkdownToItems(
      `# Matéria A
## Assunto 1
### Subassunto 1.1
- Tema 1
- Tema 2
# Matéria B
- Tema 3`,
      "edital-1",
    );

    const materiaA = itens.find((i) => i.titulo === "Matéria A");
    if (!materiaA) throw new Error("Expected Matéria A");
    const descendants = getDescendantIds(itens, materiaA.id);
    expect(descendants).toHaveLength(4);
  });

  it("cascades concluido and nao_iniciado status from parent to descendants", () => {
    const { itens } = parseMarkdownToItems(
      `# Matéria A
## Assunto 1
### Subassunto 1.1
- Tema 1
- Tema 2
# Matéria B
- Tema 3`,
      "edital-1",
    );

    const assunto = itens.find((i) => i.titulo === "Assunto 1");
    if (!assunto) throw new Error("Expected Assunto 1");

    const concluded = applyCascadingStatusUpdate(itens, {
      ...assunto,
      status: "concluido",
      atualizadoEm: 1000,
    });
    expect(concluded.map((i) => i.titulo).sort()).toEqual([
      "Assunto 1",
      "Subassunto 1.1",
      "Tema 1",
      "Tema 2",
    ]);
    expect(concluded.every((i) => i.status === "concluido")).toBe(true);

    const mapConcluded = new Map(concluded.map((i) => [i.id, i]));
    const afterConcluded = itens.map((i) => mapConcluded.get(i.id) ?? i);

    const unchecked = applyCascadingStatusUpdate(afterConcluded, {
      ...assunto,
      status: "nao_iniciado",
      atualizadoEm: 2000,
    });
    expect(unchecked).toHaveLength(4);
    expect(unchecked.every((i) => i.status === "nao_iniciado")).toBe(true);
  });

  it("filters tree preserving matching ancestors", () => {
    const { itens } = parseMarkdownToItems(
      `# Direito Constitucional
## Direitos Fundamentais
- Liberdade de expressão
- Direito à vida
# Português
- Crase`,
      "edital-1",
    );
    const crase = itens.find((i) => i.titulo === "Crase");
    if (!crase) throw new Error("Expected Crase");
    crase.status = "concluido";

    const tree = buildTree(itens);
    const filtered = filterTree(tree, {
      query: "liberdade",
      status: "todos",
      prioridade: "todas",
    });

    expect(filtered).toHaveLength(1);
    expect(filtered[0].item.titulo).toBe("Direito Constitucional");
    expect(filtered[0].children[0].children).toHaveLength(1);
    expect(filtered[0].children[0].children[0].item.titulo).toBe("Liberdade de expressão");
  });
});

describe("markdown parser & exporter", () => {
  it("supports flexible hierarchy (e.g. Tema directly under Matéria) with explicit nivel", () => {
    const { itens, counts } = parseMarkdownToItems(
      `# Informática
- Redes de Computadores
* Segurança da Informação
## Sistemas Operacionais
- Linux`,
      "edital-1",
    );

    expect(counts).toEqual({ 1: 1, 2: 1, 3: 0, 4: 3 });

    const info = itens[0];
    const redes = itens[1];
    const linux = itens[4];

    expect(redes.parentId).toBe(info.id);
    expect(redes.nivel).toBe(4);
    expect(linux.nivel).toBe(4);
    expect(linux.parentId).toBe(itens[3].id);
  });

  it("round-trips tree to markdown", () => {
    const md = `# Direito Constitucional
## Direitos Fundamentais
### Direitos Individuais
- Direito à vida

# Português
- Crase`;
    const { itens } = parseMarkdownToItems(md, "edital-1");
    const exported = exportEditalToMarkdown(itens);
    expect(exported).toBe(md);
  });
});

describe("JSON export, import & duplication", () => {
  it("regenerates all IDs on import while preserving parent-child links", () => {
    const edital: Edital = {
      id: "ed-orig",
      nome: "TRT 7ª Região",
      arquivado: false,
      criadoEm: 1000,
      atualizadoEm: 1000,
    };
    const { itens } = parseMarkdownToItems(
      `# Direito do Trabalho
- Contrato de Trabalho`,
      edital.id,
    );

    const bundle = buildExportBundle([edital], itens, 2000);
    const json = JSON.stringify(bundle);
    const parsed = parseExportJson(json);
    const imported = cloneWithFreshIds(parsed.editais, parsed.itens);

    expect(imported.editais).toHaveLength(1);
    expect(imported.editais[0].id).not.toBe(edital.id);
    expect(imported.itens).toHaveLength(2);
    expect(imported.itens[0].id).not.toBe(itens[0].id);
    expect(imported.itens[0].editalId).toBe(imported.editais[0].id);
    expect(imported.itens[1].parentId).toBe(imported.itens[0].id);
  });

  it("duplicates edital with (Cópia) suffix and fresh IDs", () => {
    const edital: Edital = {
      id: "ed-1",
      nome: "Câmara Municipal",
      arquivado: true,
      criadoEm: 1000,
      atualizadoEm: 1000,
    };
    const item: Item = {
      id: "it-1",
      editalId: "ed-1",
      parentId: null,
      nivel: 1,
      titulo: "Direito Administrativo",
      ordem: 0,
      status: "concluido",
      prioridade: "alta",
      anotacoes: "Revisar atos",
      criadoEm: 1000,
      atualizadoEm: 1000,
    };

    const dup = duplicateEditalData(edital, [item]);
    expect(dup.edital.nome).toBe("Câmara Municipal (Cópia)");
    expect(dup.edital.arquivado).toBe(false);
    expect(dup.edital.id).not.toBe(edital.id);
    expect(dup.itens[0].editalId).toBe(dup.edital.id);
    expect(dup.itens[0].id).not.toBe(item.id);
  });
});

describe("editais overview filtering", () => {
  const base: Edital[] = [
    {
      id: "a",
      nome: "TRT 7ª Região",
      descricao: "Analista Judiciário",
      arquivado: false,
      criadoEm: 1000,
      atualizadoEm: 3000,
    },
    {
      id: "b",
      nome: "Câmara Municipal",
      descricao: "Técnico Legislativo",
      arquivado: true,
      criadoEm: 1000,
      atualizadoEm: 2000,
    },
    {
      id: "c",
      nome: "Área Administrativa",
      arquivado: false,
      criadoEm: 1000,
      atualizadoEm: 1000,
    },
  ];

  it("filters by active or archived status", () => {
    expect(
      filterEditais(base, { query: "", status: "ativos", sort: "atualizado" }).map((e) => e.id),
    ).toEqual(["a", "c"]);
    expect(
      filterEditais(base, { query: "", status: "arquivados", sort: "atualizado" }).map((e) => e.id),
    ).toEqual(["b"]);
    expect(
      filterEditais(base, { query: "", status: "todos", sort: "atualizado" }).map((e) => e.id),
    ).toEqual(["a", "b", "c"]);
  });

  it("searches name and description ignoring accents and case", () => {
    expect(
      filterEditais(base, { query: "area", status: "todos", sort: "atualizado" }).map((e) => e.id),
    ).toEqual(["c"]);
    expect(
      filterEditais(base, { query: "legislativo", status: "todos", sort: "atualizado" }).map(
        (e) => e.id,
      ),
    ).toEqual(["b"]);
    expect(
      filterEditais(base, { query: "trt", status: "todos", sort: "atualizado" }).map((e) => e.id),
    ).toEqual(["a"]);
  });

  it("sorts by name and progress", () => {
    expect(
      filterEditais(base, { query: "", status: "todos", sort: "nome" }).map((e) => e.nome),
    ).toEqual(["Área Administrativa", "Câmara Municipal", "TRT 7ª Região"]);

    const percentuais: Record<string, number> = { a: 10, b: 90, c: 50 };
    expect(
      filterEditais(base, { query: "", status: "todos", sort: "progresso" }, (e) => {
        return percentuais[e.id] ?? 0;
      }).map((e) => e.id),
    ).toEqual(["b", "c", "a"]);
  });
});
