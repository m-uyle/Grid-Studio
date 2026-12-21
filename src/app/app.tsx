/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  gridStore,
  subscribeCustomPresetsStorageError,
  subscribeGridStoreNotices,
  useGridSelector,
} from "@/entities/grid";
import {
  dismissToast,
  pauseToastTimer,
  resumeToastTimer,
  showToast,
  useOnlineStatus,
  useToast,
} from "@/shared/lib";
import { ErrorBoundary, Toast, TooltipLayer } from "@/shared/ui";
import { CadViewport } from "@/widgets/cad-viewport";
import { FormatBar } from "@/widgets/format-bar";
import { InspectorSidebar } from "@/widgets/inspector-sidebar";
import { useGlobalHotkeys } from "./model/use-global-hotkeys";
import { useSidebarResponsive } from "./model/use-sidebar-responsive";
import { useUnsavedReferenceGuard } from "./model/use-unsaved-reference-guard";

const PRESETS_STORAGE_ERROR_MESSAGE =
  "Could not save custom presets — browser storage is full or restricted";

const getBoundaryDescription = (area: string): string =>
  `A rendering error occurred in the ${area}. Your grid parameters remain safely preserved.`;

const ExportModal = lazy(() =>
  import("@/features/export-grid").then((module) => ({
    default: module.ExportModal,
  }))
);

export const App = () => {
  const hasReferenceImage = useGridSelector(
    (s) => Object.keys(s.referenceImages).length > 0
  );
  const toast = useToast();
  const isOnline = useOnlineStatus();
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportModalMounted, setExportModalMounted] = useState(false);
  const headerRowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubPresets = subscribeCustomPresetsStorageError(() => {
      showToast(PRESETS_STORAGE_ERROR_MESSAGE, "error");
    });
    const unsubStore = subscribeGridStoreNotices(({ message, type }) => {
      showToast(message, type);
    });
    return () => {
      unsubPresets();
      unsubStore();
    };
  }, []);

  useUnsavedReferenceGuard(hasReferenceImage);

  const {
    isMobile,
    sidebarCollapsed,
    toggleSidebar,
    collapseSidebar,
    collapseIfOpen,
  } = useSidebarResponsive();

  const openExportModal = useCallback(() => {
    setExportModalMounted(true);
    setExportModalOpen(true);
  }, []);

  const closeExportModal = useCallback(() => {
    setExportModalOpen(false);
  }, []);

  const resetWorkspace = useCallback(() => {
    gridStore.reset();
  }, []);

  useGlobalHotkeys({
    exportModalOpen,
    onToggleExportModal: () => {
      setExportModalMounted(true);
      setExportModalOpen((prev) => !prev);
    },
    onCollapseMobileSidebar: collapseIfOpen,
  });

  return (
    <div className="app-shell">
      <div
        className={`app-workspace ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}
      >
        {isMobile && !sidebarCollapsed && (
          <button
            aria-label="Close sidebar overlay"
            className="mobile-sidebar-backdrop"
            onClick={collapseSidebar}
            type="button"
          />
        )}

        <ErrorBoundary
          description={getBoundaryDescription("inspector sidebar")}
          recoverLabel="Retry Sidebar"
          reloadLabel="Reload App"
          title="Sidebar interrupted"
        >
          <InspectorSidebar
            collapsed={sidebarCollapsed}
            isMobile={isMobile}
            onCollapse={collapseSidebar}
            onOpenExportModal={openExportModal}
          />
        </ErrorBoundary>

        <main className="viewport-area" inert={isMobile && !sidebarCollapsed}>
          <h1 className="sr-only">Grid Studio</h1>
          <div className="viewport-header-row" ref={headerRowRef}>
            <FormatBar
              onToggleSidebar={toggleSidebar}
              sidebarCollapsed={sidebarCollapsed}
            />
          </div>

          <ErrorBoundary
            description={getBoundaryDescription("canvas viewport")}
            onReset={resetWorkspace}
            recoverLabel="Retry Canvas"
            resetLabel="Reset to Defaults"
            title="Canvas viewport interrupted"
          >
            <CadViewport topBarRef={headerRowRef} />
          </ErrorBoundary>

          {!isOnline && (
            <output aria-live="polite" className="app-offline-banner">
              Offline — Cached mode
            </output>
          )}
        </main>
      </div>

      {exportModalMounted ? (
        <Suspense fallback={null}>
          <ExportModal isOpen={exportModalOpen} onClose={closeExportModal} />
        </Suspense>
      ) : null}
      <TooltipLayer />
      <Toast
        className={
          sidebarCollapsed || exportModalOpen
            ? undefined
            : "app-toast-sidebar-offset"
        }
        onDismiss={dismissToast}
        onPause={pauseToastTimer}
        onResume={resumeToastTimer}
        toast={toast}
      />
    </div>
  );
};
