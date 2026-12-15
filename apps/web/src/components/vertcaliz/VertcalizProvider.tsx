import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import type { DeleteTarget } from "@/components/vertcaliz/EditalDialogs";
import {
  deleteEditalCascade,
  deleteItemCascade,
  getAllEditais,
  getAllItens,
  getMeta,
  saveEditaisWithItensBulk,
  saveEdital,
  saveEditalWithItens,
  saveItem,
  saveItensBulk,
  setMeta,
} from "@/lib/db";
import { applyCascadingStatusUpdate, getDescendantIds, getNextOrdem } from "@/lib/domain";
import { exportEditalToMarkdown, parseMarkdownToItems, SAMPLE_MARKDOWN } from "@/lib/markdown";
import {
  buildExportBundle,
  cloneWithFreshIds,
  downloadTextFile,
  duplicateEditalData,
  parseExportJson,
  slugifyFilename,
} from "@/lib/transfer";
import type { Edital, Item, Nivel } from "@/lib/types";

const BACKUP_REMINDER_DAYS = 7;

interface VertcalizContextValue {
  loading: boolean;
  editais: Edital[];
  allItens: Item[];
  itensByEdital: Record<string, Item[]>;
  activeEdital: Edital | null;
  activeItens: Item[];
  activeNonArchivedEditais: Edital[];
  ultimoBackup: number | null;
  showBackupReminder: boolean;
  isDark: boolean;

  editalDialogOpen: boolean;
  setEditalDialogOpen: (open: boolean) => void;
  editingEdital: Edital | null;
  markdownDialogOpen: boolean;
  setMarkdownDialogOpen: (open: boolean) => void;
  selectedItem: Item | null;
  setSelectedItem: (item: Item | null) => void;
  deleteTarget: DeleteTarget | null;
  setDeleteTarget: (target: DeleteTarget | null) => void;

  toggleTheme: () => void;
  dismissBackupReminder: () => void;
  openCreateEdital: () => void;
  openEditEdital: (edital: Edital) => void;
  saveEdital: (data: { nome: string; descricao: string }) => Promise<void>;
  createSampleEdital: () => Promise<void>;
  duplicateEdital: (edital: Edital) => Promise<void>;
  toggleArchive: (edital: Edital) => Promise<void>;
  importMarkdown: (markdown: string) => Promise<void>;
  createRootMateria: (titulo: string) => Promise<void>;
  createChild: (parentItem: Item, nivel: Nivel, titulo: string) => Promise<void>;
  updateItem: (item: Item) => Promise<void>;
  requestDeleteItem: (item: Item) => void;
  requestDeleteEdital: (edital: Edital) => void;
  confirmDelete: (target: DeleteTarget) => Promise<void>;
  exportActiveEditalJson: () => Promise<void>;
  exportActiveEditalMarkdown: () => void;
  exportFullBackup: () => Promise<void>;
  importJsonFile: (event: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  navigateToOverview: () => void;
  navigateToWorkspace: (id: string) => void;
}

const VertcalizContext = createContext<VertcalizContextValue | null>(null);

const BASE_URL = import.meta.env.BASE_URL.endsWith("/")
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

function navigateTo(url: string) {
  if (typeof window !== "undefined") {
    window.location.assign(url);
  }
}

export function useVertcaliz(): VertcalizContextValue {
  const context = useContext(VertcalizContext);
  if (!context) {
    throw new Error("useVertcaliz deve ser usado dentro de VertcalizProvider.");
  }
  return context;
}

interface VertcalizProviderProps {
  children: ReactNode;
  editalId?: string | null;
}

export function VertcalizProvider({ children, editalId = null }: VertcalizProviderProps) {
  const [loading, setLoading] = useState(true);
  const [editais, setEditais] = useState<Edital[]>([]);
  const [allItens, setAllItens] = useState<Item[]>([]);
  const [ultimoBackup, setUltimoBackup] = useState<number | null>(null);
  const [backupDismissed, setBackupDismissed] = useState(false);
  const [isDark, setIsDark] = useState(true);

  const [editalDialogOpen, setEditalDialogOpen] = useState(false);
  const [editingEdital, setEditingEdital] = useState<Edital | null>(null);
  const [markdownDialogOpen, setMarkdownDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  useEffect(() => {
    const storedTheme = localStorage.getItem("vertcaliz-theme");
    const dark = storedTheme ? storedTheme === "dark" : true;
    setIsDark(dark);
    document.documentElement.classList.toggle("dark", dark);
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("vertcaliz-theme", next ? "dark" : "light");
      return next;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialData() {
      try {
        const [loadedEditais, loadedItens, savedBackup] = await Promise.all([
          getAllEditais(),
          getAllItens(),
          getMeta<number>("ultimoBackup"),
        ]);

        if (cancelled) return;

        setEditais(loadedEditais);
        setAllItens(loadedItens);
        setUltimoBackup(savedBackup ?? null);
      } catch (err) {
        console.error(err);
        toast.error("Não foi possível carregar os dados locais do navegador.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadInitialData();
    return () => {
      cancelled = true;
    };
  }, []);

  const itensByEdital = useMemo(() => {
    const map: Record<string, Item[]> = {};
    for (const item of allItens) {
      if (!map[item.editalId]) {
        map[item.editalId] = [];
      }
      map[item.editalId].push(item);
    }
    return map;
  }, [allItens]);

  const itensByEditalRef = useRef(itensByEdital);
  itensByEditalRef.current = itensByEdital;

  const activeNonArchivedEditais = useMemo(() => editais.filter((e) => !e.arquivado), [editais]);

  const activeEdital = useMemo(
    () => editais.find((e) => e.id === editalId) ?? null,
    [editais, editalId],
  );

  const activeItens = useMemo(
    () => (activeEdital ? (itensByEdital[activeEdital.id] ?? []) : []),
    [activeEdital, itensByEdital],
  );

  const navigateToOverview = useCallback(() => navigateTo(BASE_URL), []);

  const navigateToWorkspace = useCallback((id: string) => {
    navigateTo(`${BASE_URL}edital?id=${encodeURIComponent(id)}`);
  }, []);

  const openCreateEdital = useCallback(() => {
    setEditingEdital(null);
    setEditalDialogOpen(true);
  }, []);

  const openEditEdital = useCallback((edital: Edital) => {
    setEditingEdital(edital);
    setEditalDialogOpen(true);
  }, []);

  const handleSaveEdital = useCallback(
    async (data: { nome: string; descricao: string }) => {
      const now = Date.now();
      if (editingEdital) {
        const updated: Edital = {
          ...editingEdital,
          nome: data.nome,
          descricao: data.descricao || undefined,
          atualizadoEm: now,
        };
        await saveEdital(updated);
        setEditais((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
        toast.success("Edital atualizado.");
      } else {
        const created: Edital = {
          id: crypto.randomUUID(),
          nome: data.nome,
          descricao: data.descricao || undefined,
          arquivado: false,
          criadoEm: now,
          atualizadoEm: now,
        };
        await saveEdital(created);
        toast.success(`Edital "${created.nome}" criado.`);
        navigateToWorkspace(created.id);
      }
    },
    [editingEdital, navigateToWorkspace],
  );

  const handleCreateSampleEdital = useCallback(async () => {
    const now = Date.now();
    const edital: Edital = {
      id: crypto.randomUUID(),
      nome: "Concurso Modelo — TRT",
      descricao: "Exemplo pré-carregado para testar a verticalização",
      arquivado: false,
      criadoEm: now,
      atualizadoEm: now,
    };
    const { itens } = parseMarkdownToItems(SAMPLE_MARKDOWN, edital.id, { now });
    await saveEditalWithItens(edital, itens);
    toast.success("Edital de exemplo criado!");
    navigateToWorkspace(edital.id);
  }, [navigateToWorkspace]);

  const handleDuplicateEdital = useCallback(
    async (edital: Edital) => {
      const itens = itensByEdital[edital.id] ?? [];
      const { edital: dupEdital, itens: dupItens } = duplicateEditalData(edital, itens);
      await saveEditalWithItens(dupEdital, dupItens);
      toast.success(`Edital duplicado como "${dupEdital.nome}".`);
      navigateToWorkspace(dupEdital.id);
    },
    [itensByEdital, navigateToWorkspace],
  );

  const handleToggleArchive = useCallback(async (edital: Edital) => {
    const updated: Edital = {
      ...edital,
      arquivado: !edital.arquivado,
      atualizadoEm: Date.now(),
    };
    await saveEdital(updated);
    setEditais((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    toast.success(updated.arquivado ? "Edital arquivado." : "Edital restaurado.");
  }, []);

  const handleImportMarkdown = useCallback(
    async (markdown: string) => {
      if (!activeEdital) return;
      const baseOrdem = getNextOrdem(activeItens, null);
      const { itens } = parseMarkdownToItems(markdown, activeEdital.id, {
        baseOrdem,
      });
      if (itens.length === 0) return;

      await saveItensBulk(activeEdital.id, itens);
      setAllItens((prev) => [...prev, ...itens]);
      setEditais((prev) =>
        prev.map((e) => (e.id === activeEdital.id ? { ...e, atualizadoEm: Date.now() } : e)),
      );
      toast.success(`${itens.length} itens importados com sucesso.`);
    },
    [activeEdital, activeItens],
  );

  const handleCreateRootMateria = useCallback(
    async (titulo: string) => {
      if (!activeEdital) return;
      const now = Date.now();
      const item: Item = {
        id: crypto.randomUUID(),
        editalId: activeEdital.id,
        parentId: null,
        nivel: 1,
        titulo,
        ordem: getNextOrdem(activeItens, null),
        status: "nao_iniciado",
        prioridade: null,
        peso: null,
        anotacoes: "",
        criadoEm: now,
        atualizadoEm: now,
      };
      await saveItem(item);
      setAllItens((prev) => [...prev, item]);
    },
    [activeEdital, activeItens],
  );

  const handleCreateChild = useCallback(async (parentItem: Item, nivel: Nivel, titulo: string) => {
    const now = Date.now();
    const editalItens = itensByEditalRef.current[parentItem.editalId] ?? [];
    const item: Item = {
      id: crypto.randomUUID(),
      editalId: parentItem.editalId,
      parentId: parentItem.id,
      nivel,
      titulo,
      ordem: getNextOrdem(editalItens, parentItem.id),
      status: "nao_iniciado",
      prioridade: null,
      peso: null,
      anotacoes: "",
      criadoEm: now,
      atualizadoEm: now,
    };
    setAllItens((prev) => [...prev, item]);
    await saveItem(item);
  }, []);

  const handleUpdateItem = useCallback(async (updated: Item) => {
    const editalItens = itensByEditalRef.current[updated.editalId] ?? [];
    const changedItems = applyCascadingStatusUpdate(editalItens, updated);
    const changedMap = new Map(changedItems.map((i) => [i.id, i]));

    setAllItens((prev) => prev.map((item) => changedMap.get(item.id) ?? item));
    setEditais((prev) =>
      prev.map((e) => (e.id === updated.editalId ? { ...e, atualizadoEm: Date.now() } : e)),
    );

    if (changedItems.length === 1) {
      await saveItem(updated);
    } else {
      await saveItensBulk(updated.editalId, changedItems);
    }
  }, []);

  const handleRequestDeleteItem = useCallback((item: Item) => {
    const editalItens = itensByEditalRef.current[item.editalId] ?? [];
    const descendants = getDescendantIds(editalItens, item.id);
    setDeleteTarget({
      type: "item",
      id: item.id,
      titulo: item.titulo,
      descendantCount: descendants.length,
    });
  }, []);

  const handleRequestDeleteEdital = useCallback(
    (edital: Edital) => {
      const editalItens = itensByEdital[edital.id] ?? [];
      setDeleteTarget({
        type: "edital",
        id: edital.id,
        titulo: edital.nome,
        descendantCount: editalItens.length,
      });
    },
    [itensByEdital],
  );

  const handleConfirmDelete = useCallback(
    async (target: DeleteTarget) => {
      if (target.type === "edital") {
        await deleteEditalCascade(target.id);
        setEditais((prev) => prev.filter((e) => e.id !== target.id));
        setAllItens((prev) => prev.filter((i) => i.editalId !== target.id));
        toast.success(`Edital "${target.titulo}" excluído.`);
      } else {
        const targetItem = allItens.find((i) => i.id === target.id);
        if (!targetItem) return;
        const deletedIds = await deleteItemCascade(targetItem.editalId, targetItem.id);
        const deletedSet = new Set(deletedIds);
        setAllItens((prev) => prev.filter((i) => !deletedSet.has(i.id)));
        toast.success(
          deletedIds.length > 1
            ? `"${target.titulo}" e ${deletedIds.length - 1} subitens excluídos.`
            : `"${target.titulo}" excluído.`,
        );
      }
    },
    [allItens],
  );

  const markBackupDone = useCallback(async () => {
    const now = Date.now();
    await setMeta("ultimoBackup", now);
    setUltimoBackup(now);
    setBackupDismissed(false);
  }, []);

  const handleExportActiveEditalJson = useCallback(async () => {
    if (!activeEdital) return;
    const bundle = buildExportBundle([activeEdital], activeItens);
    const filename = `vertcaliz-${slugifyFilename(activeEdital.nome)}.json`;
    downloadTextFile(filename, JSON.stringify(bundle, null, 2), "application/json");
    await markBackupDone();
    toast.success("Edital exportado em JSON.");
  }, [activeEdital, activeItens, markBackupDone]);

  const handleExportActiveEditalMarkdown = useCallback(() => {
    if (!activeEdital) return;
    const md = exportEditalToMarkdown(activeItens);
    const filename = `${slugifyFilename(activeEdital.nome)}.md`;
    downloadTextFile(filename, md, "text/markdown;charset=utf-8");
    toast.success("Edital exportado em Markdown.");
  }, [activeEdital, activeItens]);

  const handleExportFullBackup = useCallback(async () => {
    if (editais.length === 0) {
      toast.info("Não há editais para exportar.");
      return;
    }
    const bundle = buildExportBundle(editais, allItens);
    const dateStr = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `vertcaliz-backup-${dateStr}.json`,
      JSON.stringify(bundle, null, 2),
      "application/json",
    );
    await markBackupDone();
    toast.success("Backup completo exportado!");
  }, [editais, allItens, markBackupDone]);

  const handleImportJsonFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;

      try {
        const text = await file.text();
        const parsed = parseExportJson(text);
        const cloned = cloneWithFreshIds(parsed.editais, parsed.itens);

        if (cloned.editais.length === 0) {
          toast.info("O arquivo não contém editais.");
          return;
        }

        await saveEditaisWithItensBulk(cloned.editais, cloned.itens);

        const firstImported = cloned.editais.find((ed) => !ed.arquivado);
        toast.success(
          `${cloned.editais.length} ${cloned.editais.length === 1 ? "edital importado" : "editais importados"} (${cloned.itens.length} itens).`,
        );
        if (firstImported) {
          navigateToWorkspace(firstImported.id);
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao importar arquivo JSON.");
      }
    },
    [navigateToWorkspace],
  );

  const showBackupReminder = useMemo(() => {
    if (backupDismissed || allItens.length === 0) return false;
    if (!ultimoBackup) return true;
    const daysSince = (Date.now() - ultimoBackup) / (1000 * 60 * 60 * 24);
    return daysSince >= BACKUP_REMINDER_DAYS;
  }, [backupDismissed, allItens.length, ultimoBackup]);

  const value = useMemo<VertcalizContextValue>(
    () => ({
      loading,
      editais,
      allItens,
      itensByEdital,
      activeEdital,
      activeItens,
      activeNonArchivedEditais,
      ultimoBackup,
      showBackupReminder,
      isDark,
      editalDialogOpen,
      setEditalDialogOpen,
      editingEdital,
      markdownDialogOpen,
      setMarkdownDialogOpen,
      selectedItem,
      setSelectedItem,
      deleteTarget,
      setDeleteTarget,
      toggleTheme,
      dismissBackupReminder: () => setBackupDismissed(true),
      openCreateEdital,
      openEditEdital,
      saveEdital: handleSaveEdital,
      createSampleEdital: handleCreateSampleEdital,
      duplicateEdital: handleDuplicateEdital,
      toggleArchive: handleToggleArchive,
      importMarkdown: handleImportMarkdown,
      createRootMateria: handleCreateRootMateria,
      createChild: handleCreateChild,
      updateItem: handleUpdateItem,
      requestDeleteItem: handleRequestDeleteItem,
      requestDeleteEdital: handleRequestDeleteEdital,
      confirmDelete: handleConfirmDelete,
      exportActiveEditalJson: handleExportActiveEditalJson,
      exportActiveEditalMarkdown: handleExportActiveEditalMarkdown,
      exportFullBackup: handleExportFullBackup,
      importJsonFile: handleImportJsonFile,
      navigateToOverview,
      navigateToWorkspace,
    }),
    [
      loading,
      editais,
      allItens,
      itensByEdital,
      activeEdital,
      activeItens,
      activeNonArchivedEditais,
      ultimoBackup,
      showBackupReminder,
      isDark,
      editalDialogOpen,
      editingEdital,
      markdownDialogOpen,
      selectedItem,
      deleteTarget,
      toggleTheme,
      openCreateEdital,
      openEditEdital,
      handleSaveEdital,
      handleCreateSampleEdital,
      handleDuplicateEdital,
      handleToggleArchive,
      handleImportMarkdown,
      handleCreateRootMateria,
      handleCreateChild,
      handleUpdateItem,
      handleRequestDeleteItem,
      handleRequestDeleteEdital,
      handleConfirmDelete,
      handleExportActiveEditalJson,
      handleExportActiveEditalMarkdown,
      handleExportFullBackup,
      handleImportJsonFile,
      navigateToOverview,
      navigateToWorkspace,
    ],
  );

  return <VertcalizContext.Provider value={value}>{children}</VertcalizContext.Provider>;
}
