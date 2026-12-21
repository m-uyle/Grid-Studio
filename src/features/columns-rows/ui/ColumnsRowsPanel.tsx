/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useId, useMemo } from "react";
import {
  formatDiagnosticMessage,
  type GridState,
  getCanonicalRatioLabel,
  getGridLimits,
  isSquareModule,
  resolveFitSquareModuleOutcome,
  resolveSubpixelSnapOutcome,
  solveScene,
  useGridStore,
} from "@/entities/grid";
import { showToast } from "@/shared/lib";
import { PairedRow, PanelBlock, ScrubberControl } from "@/shared/ui";
import { GridHeaderActions } from "./GridHeaderActions";
import { GridPresetSection } from "./GridPresetSection";
import { ModuleRatioRow } from "./ModuleRatioRow";

export const ColumnsRowsPanel = () => {
  const blockId = useId();
  const [state, store] = useGridStore();
  const sc = useMemo(() => solveScene(state), [state]);
  const locks = state.lockedFields;
  const vis = state.visibleLayers;

  const { unit } = sc.format;
  const isSquareMod = isSquareModule(sc.cellW, sc.cellH);
  const canonicalRatio = getCanonicalRatioLabel(sc.cellW, sc.cellH);
  const degradedReasons = useMemo(
    () =>
      sc.diagnostics.reasons.filter(
        (r) => r.severity === "degraded" || r.severity === "impossible"
      ),
    [sc.diagnostics.reasons]
  );
  const hasDegraded = degradedReasons.length > 0;
  const hasSubpixel = unit === "px" && sc.mathMetrics.remainder > 0;
  const hasHeaderActions = hasDegraded || hasSubpixel;
  const isMarginsLocked = Boolean(
    locks.margin || (locks.marginLeft && locks.marginRight)
  );

  const limits = useMemo(() => getGridLimits(unit === "mm"), [unit]);

  const applyPatch = useCallback(
    (patch: Partial<GridState>) => {
      store.set(patch);
    },
    [store]
  );

  const handleShowDiagnostics = useCallback(() => {
    showToast(degradedReasons.map(formatDiagnosticMessage).join(" "));
  }, [degradedReasons]);

  const handleSnapSubpixel = useCallback(() => {
    const outcome = resolveSubpixelSnapOutcome(
      state,
      isMarginsLocked,
      sc.mathMetrics.remainder,
      unit
    );
    if (outcome.patch) {
      store.set(outcome.patch);
    }
    showToast(outcome.toastMessage);
  }, [isMarginsLocked, sc.mathMetrics.remainder, state, store, unit]);

  const handleFitSquareModule = useCallback(() => {
    const outcome = resolveFitSquareModuleOutcome(
      state,
      sc.cellW,
      sc.cellH,
      sc.modAspect,
      sc.rows.length,
      unit
    );
    if (outcome.patch) {
      store.set(outcome.patch);
    }
    showToast(outcome.toastMessage);
  }, [sc.cellH, sc.cellW, sc.modAspect, sc.rows.length, state, store, unit]);

  const handleAxisCountChange = useCallback(
    (axis: "columns" | "rows", val: number, commit?: boolean) => {
      const patch = { [axis]: val, activeArchetype: "custom" };
      if (commit) {
        store.set(patch);
      } else {
        store.setFast(patch);
      }
    },
    [store]
  );

  const handleColumnsChange = useCallback(
    (val: number, commit?: boolean) =>
      handleAxisCountChange("columns", val, commit),
    [handleAxisCountChange]
  );

  const handleRowsChange = useCallback(
    (val: number, commit?: boolean) =>
      handleAxisCountChange("rows", val, commit),
    [handleAxisCountChange]
  );

  const handleToggleColumnsLock = useCallback(() => {
    store.toggleLock("columns");
  }, [store]);

  const handleToggleRowsLock = useCallback(() => {
    store.toggleLock("rows");
  }, [store]);

  const handleToggleColumnsVisibility = useCallback(() => {
    store.toggleLayer("columns");
  }, [store]);

  const handleToggleRowsVisibility = useCallback(() => {
    store.toggleLayer("rows");
  }, [store]);

  const handleToggleModulesVisibility = useCallback(() => {
    store.toggleLayer("modules");
  }, [store]);

  return (
    <PanelBlock
      actions={
        hasHeaderActions ? (
          <GridHeaderActions
            hasDegraded={hasDegraded}
            hasSubpixel={hasSubpixel}
            isMarginsLocked={isMarginsLocked}
            onShowDiagnostics={handleShowDiagnostics}
            onSnapSubpixel={handleSnapSubpixel}
          />
        ) : undefined
      }
      id={blockId}
      title="Grid"
    >
      <GridPresetSection
        activeArchetype={state.activeArchetype}
        domain={state.domain}
        onApplyPatch={applyPatch}
      />

      <PairedRow>
        <ScrubberControl
          actualValue={
            sc.columns.length === state.columns ? undefined : sc.columns.length
          }
          aria-label="Columns"
          isHidden={vis.columns === false}
          isLocked={Boolean(locks.columns)}
          label="Columns"
          max={limits.maxColumns}
          min={1}
          onChange={handleColumnsChange}
          onToggleLock={handleToggleColumnsLock}
          onToggleVisibility={handleToggleColumnsVisibility}
          step={1}
          value={state.columns}
        />

        <ScrubberControl
          actualValue={
            sc.rows.length === state.rows ? undefined : sc.rows.length
          }
          aria-label="Rows"
          isHidden={vis.rows === false}
          isLocked={Boolean(locks.rows)}
          label="Rows"
          max={limits.maxRows}
          min={1}
          onChange={handleRowsChange}
          onToggleLock={handleToggleRowsLock}
          onToggleVisibility={handleToggleRowsVisibility}
          step={1}
          value={state.rows}
        />
      </PairedRow>

      <ModuleRatioRow
        canonicalRatio={canonicalRatio}
        cellH={sc.cellH}
        cellW={sc.cellW}
        isHidden={vis.modules === false}
        isSquare={isSquareMod}
        modAspect={sc.modAspect}
        onFitSquare={handleFitSquareModule}
        onToggleVisibility={handleToggleModulesVisibility}
        unit={unit}
      />
    </PanelBlock>
  );
};
