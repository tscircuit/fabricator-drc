import { expect, test } from "bun:test"
import { type AnyCircuitElement, pcb_board, pcb_via } from "circuit-json"
import { runDrcChecks } from "../lib"

test("scopes via checks to the target pcbBoardId across mounted child boards and preserves IEEE-754 0.3 mm boundary", () => {
  const circuitJson: AnyCircuitElement[] = [
    pcb_board.parse({
      type: "pcb_board",
      pcb_board_id: "carrier_board",
      subcircuit_id: "sub_carrier",
      center: { x: 0, y: 0 },
      width: 40,
      height: 40,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    }),
    pcb_board.parse({
      type: "pcb_board",
      pcb_board_id: "child_module",
      subcircuit_id: "sub_module",
      center: { x: 5, y: 5 },
      width: 15,
      height: 15,
      thickness: 1.0,
      num_layers: 4,
      material: "fr4",
    }),
    {
      type: "source_group",
      source_group_id: "sg_module_inner",
      name: "module_inner",
      subcircuit_id: "sub_module_inner",
      parent_subcircuit_id: "sub_module",
    },
    pcb_via.parse({
      type: "pcb_via",
      pcb_via_id: "via_exact_0p3_float",
      subcircuit_id: "sub_carrier",
      hole_diameter: 0.7 - 0.4,
      outer_diameter: 0.7,
      x: 0,
      y: 0,
      layers: ["top", "bottom"],
    }),
    pcb_via.parse({
      type: "pcb_via",
      pcb_via_id: "via_child_module_0p2",
      subcircuit_id: "sub_module_inner",
      hole_diameter: 0.2,
      outer_diameter: 0.45,
      x: 5,
      y: 5,
      layers: ["top", "bottom"],
    }),
  ]

  expect(
    runDrcChecks({
      circuitJson,
      fabricatorPreset: "jlcpcb_economy",
      pcbBoardId: "carrier_board",
    }),
  ).toEqual([])

  expect(
    runDrcChecks({
      circuitJson,
      fabricatorPreset: "jlcpcb_economy",
      pcbBoardId: "unknown_board",
    }),
  ).toEqual([])

  const childWarnings = runDrcChecks({
    circuitJson,
    fabricatorPreset: "jlcpcb_economy",
    pcbBoardId: "child_module",
  })
  expect(childWarnings).toHaveLength(1)
  expect(childWarnings[0]?.pcb_via_ids).toEqual(["via_child_module_0p2"])
  expect(childWarnings[0]?.subcircuit_id).toBe("sub_module")
  expect(childWarnings).toEqual(
    runDrcChecks({
      circuitJson,
      fabricatorPreset: "jlcpcb_economy",
      pcbBoardId: "child_module",
    }),
  )
})
