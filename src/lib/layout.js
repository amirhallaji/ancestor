export const CARD_W = 168
export const CARD_H = 186
export const BLOCK_GAP = 30
export const ADULT_GAP = 22
export const LEVEL_GAP = 62
export const PAD = 40

function birthKey(p) {
  return p?.birthDate || '9999-99-99'
}

function buildBlocks(people) {
  const byId = new Map(people.map((p) => [p.id, p]))
  const blockOf = new Map()
  const blocks = []
  const seen = new Set()
  for (const person of people) {
    if (seen.has(person.id)) continue
    const comp = []
    const stack = [person.id]
    seen.add(person.id)
    while (stack.length) {
      const cur = stack.pop()
      comp.push(cur)
      const p = byId.get(cur)
      for (const sp of p.spouseIds) {
        if (byId.has(sp) && !seen.has(sp)) {
          seen.add(sp)
          stack.push(sp)
        }
      }
    }
    const block = { id: `b${blocks.length}`, adults: comp, gen: 0 }
    blocks.push(block)
    for (const id of comp) blockOf.set(id, block)
  }
  return { byId, blockOf, blocks }
}

function computeGenerations(byId, blocks) {
  const gen = new Map()
  for (const b of blocks) for (const id of b.adults) gen.set(id, 0)
  const limit = blocks.length * 2 + 4
  for (let iter = 0; iter < limit; iter++) {
    let changed = false
    for (const b of blocks) {
      const maxAdult = Math.max(...b.adults.map((id) => gen.get(id)))
      for (const id of b.adults) {
        if (gen.get(id) < maxAdult) {
          gen.set(id, maxAdult)
          changed = true
        }
      }
    }
    for (const p of byId.values()) {
      const g = gen.get(p.id)
      for (const pid of p.parentIds) {
        if (!byId.has(pid)) continue
        const want = gen.get(pid) + 1
        if (g < want) {
          gen.set(p.id, want)
          changed = true
        }
      }
    }
    if (!changed) break
  }
  for (const b of blocks) b.gen = Math.max(...b.adults.map((id) => gen.get(id)))
}

function orderAdults(block, byId) {
  const adults = [...block.adults]
  const score = (id) => {
    const p = byId.get(id)
    return `${p.parentIds.length ? 0 : 1}-${birthKey(p)}-${id}`
  }
  adults.sort((a, b) => score(a).localeCompare(score(b)))
  return adults
}

export function layoutTree(people) {
  if (!people.length) {
    return {
      nodes: [],
      blocks: [],
      edges: [],
      bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0, width: 0, height: 0 },
    }
  }
  const { byId, blockOf, blocks } = buildBlocks(people)
  computeGenerations(byId, blocks)
  for (const b of blocks) b.ordered = orderAdults(b, byId)

  const blockWidth = (b) => b.ordered.length * CARD_W + (b.ordered.length - 1) * ADULT_GAP

  const linksByParent = new Map(blocks.map((b) => [b.id, new Map()]))
  for (const p of people) {
    const childBlock = blockOf.get(p.id)
    for (const pid of p.parentIds) {
      if (!byId.has(pid)) continue
      const parentBlock = blockOf.get(pid)
      if (parentBlock.id === childBlock.id) continue
      const map = linksByParent.get(parentBlock.id)
      let link = map.get(childBlock.id)
      if (!link) {
        link = { parentBlockId: parentBlock.id, childBlockId: childBlock.id, parentIds: [], childIds: [] }
        map.set(childBlock.id, link)
      }
      if (!link.parentIds.includes(pid)) link.parentIds.push(pid)
      if (!link.childIds.includes(p.id)) link.childIds.push(p.id)
    }
  }

  const primaryLink = new Map()
  for (const b of blocks) {
    for (const link of linksByParent.get(b.id).values()) {
      const prev = primaryLink.get(link.childBlockId)
      if (!prev || b.gen < blockOf.get(prev.parentIds[0]).gen) {
        primaryLink.set(link.childBlockId, link)
      }
    }
  }

  const orderedChildren = new Map()
  for (const b of blocks) {
    const kids = [...linksByParent.get(b.id).values()].filter(
      (l) => primaryLink.get(l.childBlockId) === l,
    )
    kids.sort((x, y) => {
      const kx = x.childIds.map((id) => birthKey(byId.get(id)) + id).sort()[0]
      const ky = y.childIds.map((id) => birthKey(byId.get(id)) + id).sort()[0]
      return kx.localeCompare(ky)
    })
    orderedChildren.set(b.id, kids)
  }

  const widths = new Map()
  const visiting = new Set()
  const widthOf = (b) => {
    if (widths.has(b.id)) return widths.get(b.id)
    if (visiting.has(b.id)) return blockWidth(b)
    visiting.add(b.id)
    const kids = orderedChildren.get(b.id) || []
    let w = blockWidth(b)
    if (kids.length) {
      const childBlockById = new Map(blocks.map((x) => [x.id, x]))
      let sum = BLOCK_GAP * (kids.length - 1)
      for (const k of kids) sum += widthOf(childBlockById.get(k.childBlockId))
      w = Math.max(w, sum)
    }
    visiting.delete(b.id)
    widths.set(b.id, w)
    return w
  }

  const positions = new Map()
  const blockById = new Map(blocks.map((b) => [b.id, b]))
  const place = (b, left) => {
    if (positions.has(b.id)) return
    const w = widthOf(b)
    const kids = orderedChildren.get(b.id) || []
    if (!kids.length) {
      positions.set(b.id, { x: left + (w - blockWidth(b)) / 2 })
      return
    }
    const totalKids = kids.reduce((s, k) => s + widthOf(blockById.get(k.childBlockId)), 0) + BLOCK_GAP * (kids.length - 1)
    let cursor = left + (w - totalKids) / 2
    const centers = []
    for (const k of kids) {
      const kb = blockById.get(k.childBlockId)
      place(kb, cursor)
      centers.push(positions.get(kb.id).x + blockWidth(kb) / 2)
      cursor += widthOf(kb) + BLOCK_GAP
    }
    const center = (centers[0] + centers[centers.length - 1]) / 2
    positions.set(b.id, { x: center - blockWidth(b) / 2 })
  }

  const roots = blocks.filter((b) => !primaryLink.has(b.id))
  roots.sort((a, b) => {
    const ka = a.adults.map((id) => birthKey(byId.get(id)) + id).sort()[0]
    const kb = b.adults.map((id) => birthKey(byId.get(id)) + id).sort()[0]
    return ka.localeCompare(kb)
  })
  let cursor = 0
  for (const root of roots) {
    place(root, cursor)
    cursor += widthOf(root) + BLOCK_GAP * 2
  }

  const ROW_H = CARD_H + LEVEL_GAP
  const minGen = Math.min(...blocks.map((b) => b.gen))
  const nodes = []
  const outBlocks = []
  for (const b of blocks) {
    const left = positions.get(b.id)?.x ?? 0
    const y = (b.gen - minGen) * ROW_H
    b.ordered.forEach((id, i) => {
      nodes.push({ id, blockId: b.id, x: left + i * (CARD_W + ADULT_GAP), y, gen: b.gen })
    })
    outBlocks.push({
      id: b.id,
      x: left,
      y,
      width: blockWidth(b),
      gen: b.gen,
      adultIds: b.ordered,
    })
  }

  const nodeById = new Map(nodes.map((n) => [n.id, n]))
  const spouses = []
  for (const p of people) {
    const a = nodeById.get(p.id)
    if (!a) continue
    for (const spId of p.spouseIds) {
      if (p.id > spId) continue
      const b = nodeById.get(spId)
      if (!b || b.blockId !== a.blockId) continue
      spouses.push({
        id: `${p.id}--${spId}`,
        a: p.id,
        b: spId,
        x1: a.x + CARD_W / 2,
        x2: b.x + CARD_W / 2,
        y: a.y + CARD_H / 2,
      })
    }
  }
  const edges = []
  for (const b of blocks) {
    for (const link of linksByParent.get(b.id).values()) {
      const parentNodes = link.parentIds.map((id) => nodeById.get(id)).filter(Boolean)
      const childNodes = link.childIds.map((id) => nodeById.get(id)).filter(Boolean)
      if (!parentNodes.length || !childNodes.length) continue
      const pLeft = Math.min(...parentNodes.map((n) => n.x))
      const pRight = Math.max(...parentNodes.map((n) => n.x)) + CARD_W
      const cLeft = Math.min(...childNodes.map((n) => n.x))
      const cRight = Math.max(...childNodes.map((n) => n.x)) + CARD_W
      const fromX = (pLeft + pRight) / 2
      const fromY = Math.max(...parentNodes.map((n) => n.y)) + CARD_H
      const toX = (cLeft + cRight) / 2
      const toY = Math.min(...childNodes.map((n) => n.y))
      edges.push({
        id: `${link.parentBlockId}->${link.childBlockId}`,
        fromX,
        fromY,
        toX,
        toY,
        midY: fromY + (toY - fromY) * 0.55,
        parentIds: link.parentIds,
        childIds: link.childIds,
      })
    }
  }

  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const n of nodes) {
    minX = Math.min(minX, n.x)
    maxX = Math.max(maxX, n.x + CARD_W)
    minY = Math.min(minY, n.y)
    maxY = Math.max(maxY, n.y + CARD_H)
  }
  for (const e of edges) {
    minX = Math.min(minX, e.fromX, e.toX)
    maxX = Math.max(maxX, e.fromX, e.toX)
  }
  const ox = -minX + PAD
  const oy = -minY + PAD
  for (const n of nodes) {
    n.x += ox
    n.y += oy
  }
  for (const b of outBlocks) {
    b.x += ox
    b.y += oy
  }
  for (const e of edges) {
    e.fromX += ox
    e.toX += ox
    e.fromY += oy
    e.toY += oy
    e.midY += oy
  }
  const bounds = {
    minX: 0,
    minY: 0,
    maxX: maxX - minX + PAD * 2,
    maxY: maxY - minY + PAD * 2,
    width: maxX - minX + PAD * 2,
    height: maxY - minY + PAD * 2,
  }
  return { nodes, blocks: outBlocks, edges, spouses, bounds, pad: PAD }
}

export function edgePath(edge) {
  const { fromX, fromY, toX, toY, midY } = edge
  const dx = toX - fromX
  if (Math.abs(dx) < 1) return `M ${fromX} ${fromY} L ${fromX} ${toY}`
  const dir = Math.sign(dx)
  const rad = Math.min(18, Math.abs(midY - fromY), Math.abs(toY - midY), Math.abs(dx) / 2)
  return [
    `M ${fromX} ${fromY}`,
    `L ${fromX} ${midY - rad}`,
    `Q ${fromX} ${midY} ${fromX + dir * rad} ${midY}`,
    `L ${toX - dir * rad} ${midY}`,
    `Q ${toX} ${midY} ${toX} ${midY + rad}`,
    `L ${toX} ${toY}`,
  ].join(' ')
}

export function spouseLinks(blocks) {
  const pairs = []
  for (const b of blocks) {
    for (let i = 0; i < b.adultIds.length - 1; i++) {
      pairs.push({
        id: `${b.id}-${i}`,
        a: b.adultIds[i],
        b: b.adultIds[i + 1],
        x1: b.x + i * (CARD_W + ADULT_GAP) + CARD_W,
        x2: b.x + (i + 1) * (CARD_W + ADULT_GAP),
        y: b.y + CARD_H / 2,
      })
    }
  }
  return pairs
}
