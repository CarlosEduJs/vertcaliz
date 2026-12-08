import { Archive, BookOpen } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";
import { NuqsAdapter } from "nuqs/adapters/react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { AppLoading, AppShell } from "@/components/vertcaliz/AppShell";
import { EditalWorkspace } from "@/components/vertcaliz/EditalWorkspace";
import { useVertcaliz, VertcalizProvider } from "@/components/vertcaliz/VertcalizProvider";

function WorkspaceContent() {
  const {
    loading,
    activeEdital,
    activeItens,
    openEditEdital,
    duplicateEdital,
    setMarkdownDialogOpen,
    createRootMateria,
    createChild,
    updateItem,
    setSelectedItem,
    requestDeleteItem,
    navigateToOverview,
  } = useVertcaliz();

  if (loading) {
    return <AppLoading />;
  }

  if (!activeEdital) {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <Empty className="bg-card/50 border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookOpen className="text-primary size-5" />
            </EmptyMedia>
            <EmptyTitle>Edital não encontrado</EmptyTitle>
            <EmptyDescription>
              O edital solicitado não existe mais ou o link está incorreto.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={navigateToOverview}>Voltar para editais</Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  if (activeEdital.arquivado) {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <Empty className="bg-card/50 border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Archive className="text-primary size-5" />
            </EmptyMedia>
            <EmptyTitle>Edital arquivado</EmptyTitle>
            <EmptyDescription>
              Restaure este edital na visão geral para voltar a estudar por ele.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={navigateToOverview}>Voltar para editais</Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  return (
    <EditalWorkspace
      edital={activeEdital}
      itens={activeItens}
      onEditEdital={() => openEditEdital(activeEdital)}
      onDuplicateEdital={() => duplicateEdital(activeEdital)}
      onOpenMarkdownImport={() => setMarkdownDialogOpen(true)}
      onCreateRootMateria={createRootMateria}
      onCreateChild={createChild}
      onUpdateItem={updateItem}
      onOpenDetail={setSelectedItem}
      onRequestDeleteItem={requestDeleteItem}
    />
  );
}

function WorkspaceLoader() {
  const [editalId] = useQueryState("id", parseAsString);

  return (
    <VertcalizProvider editalId={editalId}>
      <AppShell isOverview={false}>
        <WorkspaceContent />
      </AppShell>
    </VertcalizProvider>
  );
}

export function WorkspaceApp() {
  return (
    <NuqsAdapter>
      <WorkspaceLoader />
    </NuqsAdapter>
  );
}
