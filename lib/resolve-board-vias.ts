import type { AnyCircuitElement, PcbBoard, PcbVia } from "circuit-json"

export function resolveBoardVias(
  circuitJson: AnyCircuitElement[],
  pcbBoardId: string,
): { subcircuitId: string | undefined; vias: PcbVia[] } | null {
  const boardIdBySubcircuit: Record<string, string> = Object.create(null)
  const parentSubcircuitById: Record<string, string> = Object.create(null)
  const allVias: PcbVia[] = []
  let boardCount = 0
  let targetBoard: PcbBoard | undefined

  for (const element of circuitJson) {
    if (element.type === "pcb_board") {
      boardCount += 1
      if (element.pcb_board_id === pcbBoardId) {
        targetBoard = element
      }
      if (element.subcircuit_id) {
        boardIdBySubcircuit[element.subcircuit_id] = element.pcb_board_id
      }
    } else if (element.type === "source_group") {
      if (element.subcircuit_id && element.parent_subcircuit_id) {
        parentSubcircuitById[element.subcircuit_id] =
          element.parent_subcircuit_id
      }
    } else if (element.type === "pcb_via") {
      allVias.push(element)
    }
  }

  if (boardCount === 0) {
    return { subcircuitId: undefined, vias: allVias }
  }
  if (!targetBoard) {
    return null
  }

  const vias: PcbVia[] = []
  for (const candidateVia of allVias) {
    let cursor = candidateVia.subcircuit_id
    let ownerBoardId: string | undefined
    const visited: Record<string, true> = Object.create(null)
    while (cursor && !visited[cursor]) {
      visited[cursor] = true
      const mappedBoardId = boardIdBySubcircuit[cursor]
      if (mappedBoardId) {
        ownerBoardId = mappedBoardId
        break
      }
      cursor = parentSubcircuitById[cursor]
    }
    if (!ownerBoardId || ownerBoardId === pcbBoardId) {
      vias.push(candidateVia)
    }
  }

  return { subcircuitId: targetBoard.subcircuit_id, vias }
}
