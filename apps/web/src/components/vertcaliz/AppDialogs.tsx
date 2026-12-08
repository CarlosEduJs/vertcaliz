import {
  CascadeDeleteDialog,
  EditalFormDialog,
  MarkdownImportDialog,
} from "@/components/vertcaliz/EditalDialogs";
import { ItemSheet } from "@/components/vertcaliz/ItemSheet";
import { useVertcaliz } from "@/components/vertcaliz/VertcalizProvider";

export function AppDialogs() {
  const {
    activeEdital,
    activeItens,
    editalDialogOpen,
    setEditalDialogOpen,
    editingEdital,
    saveEdital,
    markdownDialogOpen,
    setMarkdownDialogOpen,
    importMarkdown,
    selectedItem,
    setSelectedItem,
    updateItem,
    requestDeleteItem,
    deleteTarget,
    setDeleteTarget,
    confirmDelete,
  } = useVertcaliz();

  return (
    <>
      <EditalFormDialog
        open={editalDialogOpen}
        onOpenChange={setEditalDialogOpen}
        editingEdital={editingEdital}
        onSave={saveEdital}
      />

      {activeEdital && (
        <MarkdownImportDialog
          open={markdownDialogOpen}
          onOpenChange={setMarkdownDialogOpen}
          editalName={activeEdital.nome}
          onImport={importMarkdown}
        />
      )}

      <ItemSheet
        item={selectedItem}
        allItens={activeItens}
        onOpenChange={(open) => {
          if (!open) setSelectedItem(null);
        }}
        onSave={updateItem}
        onRequestDelete={requestDeleteItem}
      />

      <CascadeDeleteDialog
        target={deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        onConfirm={confirmDelete}
      />
    </>
  );
}
