import {
  type AnyCircuitElement,
  type PcbBoard,
  type PcbFabricatorExtraChargeWarning,
  pcb_fabricator_extra_charge_warning,
} from "circuit-json"
import { resolveBoardVias } from "./resolve-board-vias"

export interface FabricatorDrcParams {
  /** Board subtree in Circuit JSON world coordinates: +X right, +Y up, +Z above; positions and distances in mm. */
  circuitJson: AnyCircuitElement[]
  fabricatorPreset: string
  pcbBoardId: PcbBoard["pcb_board_id"]
}

/** Dated presets keep fixed rules; unversioned names select the current rules. */
export const fabricatorPresets = {
  jlcpcb_economy_20260912: { minimumViaHoleDiameterWithoutExtraCharge: 0.3 },
  jlcpcb_standard_20260912: { minimumViaHoleDiameterWithoutExtraCharge: 0.3 },
} as const

const presetAliases = {
  jlcpcb_economy: "jlcpcb_economy_20260912",
  jlcpcb_standard: "jlcpcb_standard_20260912",
} as const

const DIAMETER_EPSILON = 1e-9

/** Generate surcharge diagnostics without modifying geometry or input records. */
export function runDrcChecks({
  circuitJson,
  fabricatorPreset,
  pcbBoardId,
}: FabricatorDrcParams): PcbFabricatorExtraChargeWarning[] {
  const resolvedPresetName = Object.hasOwn(presetAliases, fabricatorPreset)
    ? presetAliases[fabricatorPreset as keyof typeof presetAliases]
    : fabricatorPreset
  const preset = Object.hasOwn(fabricatorPresets, resolvedPresetName)
    ? fabricatorPresets[resolvedPresetName as keyof typeof fabricatorPresets]
    : undefined
  if (!preset) return []

  const scoped = resolveBoardVias(circuitJson, pcbBoardId)
  if (!scoped) return []

  const threshold = preset.minimumViaHoleDiameterWithoutExtraCharge
  const smallViaIds: string[] = []
  for (const candidateVia of scoped.vias) {
    if (candidateVia.hole_diameter < threshold - DIAMETER_EPSILON) {
      smallViaIds.push(candidateVia.pcb_via_id)
    }
  }
  if (smallViaIds.length === 0) return []

  return [
    pcb_fabricator_extra_charge_warning.parse({
      type: "pcb_fabricator_extra_charge_warning",
      pcb_fabricator_extra_charge_warning_id: `pcb_fabricator_extra_charge_warning_${pcbBoardId}_via_hole_diameter`,
      fabricator_preset: fabricatorPreset,
      pcb_board_id: pcbBoardId,
      subcircuit_id: scoped.subcircuitId,
      pcb_via_ids: smallViaIds,
      message: `${fabricatorPreset}: ${smallViaIds.length} via(s) have a hole diameter below ${threshold} mm and incur an extra fabrication charge. Use a hole diameter of at least ${threshold} mm to avoid this charge.`,
    }),
  ]
}

/** Install as platform.fabricatorEngine in @tscircuit/core. */
export const fabricatorEngine = { runDrcChecks }
