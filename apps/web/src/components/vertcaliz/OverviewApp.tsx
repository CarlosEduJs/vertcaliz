import { NuqsAdapter } from "nuqs/adapters/react";
import { AppLoading, AppShell } from "@/components/vertcaliz/AppShell";
import { EditaisOverview } from "@/components/vertcaliz/EditaisOverview";
import { useVertcaliz, VertcalizProvider } from "@/components/vertcaliz/VertcalizProvider";

function OverviewContent() {
  const {
    loading,
    editais,
    itensByEdital,
    navigateToWorkspace,
    openCreateEdital,
    createSampleEdital,
    openEditEdital,
    duplicateEdital,
    toggleArchive,
    requestDeleteEdital,
  } = useVertcaliz();

  if (loading) {
    return <AppLoading />;
  }

  return (
    <EditaisOverview
      editais={editais}
      itensByEdital={itensByEdital}
      onOpenEdital={navigateToWorkspace}
      onCreateEdital={openCreateEdital}
      onCreateSampleEdital={createSampleEdital}
      onEditEdital={openEditEdital}
      onDuplicateEdital={duplicateEdital}
      onToggleArchive={toggleArchive}
      onDeleteEdital={requestDeleteEdital}
    />
  );
}

export function OverviewApp() {
  return (
    <NuqsAdapter>
      <VertcalizProvider>
        <AppShell isOverview>
          <OverviewContent />
        </AppShell>
      </VertcalizProvider>
    </NuqsAdapter>
  );
}
