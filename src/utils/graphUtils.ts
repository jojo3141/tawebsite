
export * from './hashUtils';
import { Graph, Node, Edge, AlgorithmStep, PriorityQueueItem, EdgeType } from '@/types/graph';

// Helper to detect negative cycles using Bellman-Ford logic
const hasNegativeCycle = (nodes: Node[], edges: Edge[]): boolean => {
  const dist: Record<string, number> = {};
  nodes.forEach(n => dist[n.id] = 0);

  const limit = nodes.length;

  // Relax edges |V| times
  for (let i = 0; i < limit; i++) {
    let updated = false;
    for (const e of edges) {
      if (dist[e.source] + e.weight < dist[e.target]) {
        dist[e.target] = dist[e.source] + e.weight;
        updated = true;
        // If we can still relax on the V-th iteration, there is a negative cycle
        if (i === limit - 1) return true;
      }
    }
    if (!updated) break;
  }
  return false;
};

// Helper to generate random graph with fixed positions
export const generateRandomGraph = (
  nodeCount: number = 9,
  width: number,
  height: number,
  isDirected: boolean = true,
  uniqueWeights: boolean = false,
  hasNegativeWeights: boolean = false,
  minEdges: number = 15,
  maxEdges: number = 20
): Graph => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const letters = "ABCDEFGHIJKLM";

  // Fixed Layout Templates (Normalized 0-1 coordinates)
  // Shifted up slightly (approx -0.02) to move graph upwards in the box
  const layout = [
    { x: 0.10, y: 0.43 }, // Node A (Start) - Middle Left
    { x: 0.20, y: 0.13 }, // Node B - Top Left (Outwards)
    { x: 0.20, y: 0.68 }, // Node C - Bottom Left (Outwards)
    { x: 0.50, y: 0.10 }, // Node D - Top Center
    { x: 0.50, y: 0.43 }, // Node E - Dead Center
    { x: 0.50, y: 0.73 }, // Node F - Bottom Center
    { x: 0.80, y: 0.13 }, // Node G - Top Right (Outwards)
    { x: 0.80, y: 0.68 }, // Node H - Bottom Right (Outwards)
    { x: 0.90, y: 0.43 }, // Node I - Middle Right
  ];

  // 1. Generate Nodes using fixed layout
  for (let i = 0; i < nodeCount; i++) {
    const pos = layout[i] || {
      x: 0.1 + Math.random() * 0.8,
      y: 0.1 + Math.random() * 0.8
    };

    nodes.push({
      id: letters[i],
      label: letters[i],
      x: pos.x * width,
      y: pos.y * height,
    });
  }

  // 2. Generate Edges
  // Target total edges based on range
  const targetEdgeCount = Math.floor(Math.random() * (maxEdges - minEdges + 1)) + minEdges;

  // Helper to find valid targets for a specific node based on distance
  // VISUAL PROXIMITY FILTER: Max distance approx 260px
  const getValidTargets = (source: Node) => {
    return nodes.filter(target => {
      if (source.id === target.id) return false;
      const dist = Math.hypot(source.x - target.x, source.y - target.y);

      // Explicitly disallow edges between B-C and G-H
      if ((source.id === 'B' && target.id === 'C') || (source.id === 'C' && target.id === 'B')) return false;
      if ((source.id === 'G' && target.id === 'H') || (source.id === 'H' && target.id === 'G')) return false;

      return dist < 260;
    });
  };

  // Pass 1: Ensure every node has at least 1 outgoing edge (or connection)
  for (const source of nodes) {
    const possible = getValidTargets(source);
    if (possible.length > 0) {
      const target = possible[Math.floor(Math.random() * possible.length)];

      // Ensure we don't duplicate connection if undirected
      const exists = edges.some(e => {
        if (isDirected) return e.source === source.id && e.target === target.id;
        return (e.source === source.id && e.target === target.id) || (e.source === target.id && e.target === source.id);
      });

      if (!exists) {
        edges.push({
          source: source.id,
          target: target.id,
          weight: Math.floor(Math.random() * 9) + 1
        });
      }
    }
  }

  // Pass 2: Add edges until we reach target count
  let safetyCounter = 0;
  while (edges.length < targetEdgeCount && safetyCounter < 1000) {
    safetyCounter++;
    // Pick random source
    const source = nodes[Math.floor(Math.random() * nodes.length)];
    const possible = getValidTargets(source);

    if (possible.length === 0) continue;

    const target = possible[Math.floor(Math.random() * possible.length)];

    // Check existence
    const exists = edges.some(e => {
      if (isDirected) return e.source === source.id && e.target === target.id;
      return (e.source === source.id && e.target === target.id) || (e.source === target.id && e.target === source.id);
    });

    if (!exists) {
      edges.push({
        source: source.id,
        target: target.id,
        weight: Math.floor(Math.random() * 9) + 1
      });
    }
  }

  // 3. Handle Weight Logic (Unique or Negative)

  // Ensure Unique Weights if requested (1 to N)
  if (uniqueWeights) {
    const count = edges.length;
    const weights = Array.from({ length: count }, (_, i) => i + 1);
    // Fisher-Yates Shuffle
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [weights[i], weights[j]] = [weights[j], weights[i]];
    }

    // If negative weights requested, flip the sign of the first 3 weights
    if (hasNegativeWeights && count >= 3) {
      // Since weights are shuffled, we can just flip the first 3 to get 3 random negative weights
      weights[0] *= -1;
      weights[1] *= -1;
      weights[2] *= -1;
    }

    edges.forEach((edge, idx) => {
      edge.weight = weights[idx];
    });
  }
  // Handle Negative Weights logic (Random duplicates allowed, typical for Bellman-Ford/Prim/Kruskal)
  else if (hasNegativeWeights) {
    // Try to assign negative weights without creating a negative cycle
    let valid = false;
    let attempts = 0;

    while (!valid && attempts < 50) {
      attempts++;

      // Reset all to positive (1-9)
      edges.forEach(e => e.weight = Math.floor(Math.random() * 9) + 1);

      // Pick 3 random distinct indices to be negative
      const indices = new Set<number>();
      while (indices.size < 3 && indices.size < edges.length) {
        indices.add(Math.floor(Math.random() * edges.length));
      }

      // Assign negative values (-1 to -5)
      indices.forEach(idx => {
        edges[idx].weight = -1 * (Math.floor(Math.random() * 5) + 1);
      });

      // Check for negative cycles
      if (!hasNegativeCycle(nodes, edges)) {
        valid = true;
      }
    }

    // Fallback: If we couldn't find a valid negative config, revert to positive
    // to prevent breaking the visualizer with an infinite loop graph.
    if (!valid) {
      console.warn("Could not generate negative weights without cycle. Reverting to positive.");
      edges.forEach(e => {
        if (e.weight < 0) e.weight = Math.abs(e.weight);
      });
    }
  }

  return { nodes, edges, isDirected, hasUniqueWeights: uniqueWeights };
};

// --- DIJKSTRA SOLVER ---
export const calculateDijkstraSteps = (graph: Graph, startNodeId: string): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];

  const distances: Record<string, number> = {};
  const parents: Record<string, string | null> = {};
  const visited: Record<string, boolean> = {};
  const queue: PriorityQueueItem[] = []; // Binary Min-Heap array
  const processedSet: string[] = [];

  let stepCounter = 0;
  const pushStep = (
    line: number | number[],
    desc: string,
    u: string | null = null,
    v: string | null = null,
    edge: { source: string, target: string } | null = null,
    heapHighlights?: AlgorithmStep['heapHighlights']
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: { ...distances },
      parents: { ...parents },
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: {},
      mstEdges: [],
      // Deep copy in exact binary min-heap order (do not sort!)
      queue: queue.map(i => ({ ...i })),
      stack: [], // Not used
      processedSet: [...processedSet],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: edge,
      heapHighlights: heapHighlights ? { nodeIds: [...heapHighlights.nodeIds], type: heapHighlights.type } : undefined
    });
  };

  // Bubble-up helper for ENQUEUE and DECREASE-KEY (multi-step animation)
  const bubbleUp = (
    startIdx: number,
    line: number,
    u: string | null,
    v: string | null,
    edge: { source: string, target: string } | null
  ) => {
    let idx = startIdx;
    if (idx === 0) {
      pushStep(
        line,
        `Min-Heap: ${queue[0].nodeId} (${queue[0].distance}) is at root, heap property holds`,
        u,
        v,
        edge,
        { nodeIds: [queue[0].nodeId], type: 'settled' }
      );
      return;
    }

    while (idx > 0) {
      const parentIdx = Math.floor((idx - 1) / 2);
      const currentItem = queue[idx];
      const parentItem = queue[parentIdx];

      if (currentItem.distance < parentItem.distance) {
        pushStep(
          line,
          `Min-Heap Bubble-Up: Compare ${currentItem.nodeId} (${currentItem.distance}) < parent ${parentItem.nodeId} (${parentItem.distance})`,
          u,
          v,
          edge,
          { nodeIds: [currentItem.nodeId, parentItem.nodeId], type: 'compare' }
        );

        queue[idx] = parentItem;
        queue[parentIdx] = currentItem;

        pushStep(
          line,
          `Min-Heap Bubble-Up: Swap ${currentItem.nodeId} (${currentItem.distance}) with parent ${parentItem.nodeId} (${parentItem.distance})`,
          u,
          v,
          edge,
          { nodeIds: [currentItem.nodeId, parentItem.nodeId], type: 'swap' }
        );

        idx = parentIdx;
      } else {
        pushStep(
          line,
          `Min-Heap Bubble-Up: ${currentItem.nodeId} (${currentItem.distance}) ≥ parent ${parentItem.nodeId} (${parentItem.distance}), heap property holds`,
          u,
          v,
          edge,
          { nodeIds: [currentItem.nodeId, parentItem.nodeId], type: 'settled' }
        );
        break;
      }
    }
  };

  // Sift-down helper for EXTRACT-MIN (multi-step animation)
  const siftDown = (startIdx: number, line: number, extractedNodeId: string) => {
    let idx = startIdx;
    while (true) {
      const leftIdx = 2 * idx + 1;
      const rightIdx = 2 * idx + 2;
      if (leftIdx >= queue.length) break;

      let smallestIdx = leftIdx;
      if (rightIdx < queue.length && queue[rightIdx].distance < queue[leftIdx].distance) {
        smallestIdx = rightIdx;
      }

      const currentItem = queue[idx];
      const childItem = queue[smallestIdx];

      if (childItem.distance < currentItem.distance) {
        pushStep(
          line,
          `Min-Heap Sift-Down: Compare ${currentItem.nodeId} (${currentItem.distance}) > child ${childItem.nodeId} (${childItem.distance})`,
          extractedNodeId,
          null,
          null,
          { nodeIds: [currentItem.nodeId, childItem.nodeId], type: 'compare' }
        );

        queue[idx] = childItem;
        queue[smallestIdx] = currentItem;

        pushStep(
          line,
          `Min-Heap Sift-Down: Swap ${currentItem.nodeId} (${currentItem.distance}) with child ${childItem.nodeId} (${childItem.distance})`,
          extractedNodeId,
          null,
          null,
          { nodeIds: [currentItem.nodeId, childItem.nodeId], type: 'swap' }
        );

        idx = smallestIdx;
      } else {
        pushStep(
          line,
          `Min-Heap Sift-Down: ${currentItem.nodeId} (${currentItem.distance}) ≤ child ${childItem.nodeId} (${childItem.distance}), heap property holds`,
          extractedNodeId,
          null,
          null,
          { nodeIds: [currentItem.nodeId, childItem.nodeId], type: 'settled' }
        );
        break;
      }
    }
  };

  graph.nodes.forEach(n => {
    if (n.id !== startNodeId) {
      distances[n.id] = Infinity;
      parents[n.id] = null;
      visited[n.id] = false;
    }
  });
  pushStep([1, 2], "Initialize all v ≠ s: d[v] = ∞, visited[v] = false");

  distances[startNodeId] = 0;
  parents[startNodeId] = null;
  visited[startNodeId] = true;
  // Use startNodeId as 'u' here so it highlights in Orange/Yellow
  pushStep(3, `Initialize start node ${startNodeId}: d[${startNodeId}] = 0, visited[${startNodeId}] = true`, startNodeId);

  pushStep(4, "Initialize empty Min-Heap Q ← Ø", startNodeId);

  queue.push({ nodeId: startNodeId, distance: 0 });
  pushStep(5, `Insert start node ${startNodeId} (dist: 0) into Min-Heap Q`, startNodeId, null, null, {
    nodeIds: [startNodeId],
    type: 'insert'
  });

  while (queue.length > 0) {
    pushStep(6, "Check if Q is not empty");

    const minItem = queue[0];
    let u: PriorityQueueItem;

    if (queue.length === 1) {
      pushStep(7, `Extract-Min: Identify minimum at root ${minItem.nodeId} (Dist: ${minItem.distance})`, minItem.nodeId, null, null, {
        nodeIds: [minItem.nodeId],
        type: 'extract'
      });
      u = queue.pop()!;
      processedSet.push(u.nodeId);
      pushStep(7, `Extract-Min: Remove ${u.nodeId} (Dist: ${u.distance}) from Min-Heap`, u.nodeId);
    } else {
      pushStep(7, `Extract-Min: Identify minimum at root ${minItem.nodeId} (Dist: ${minItem.distance})`, minItem.nodeId, null, null, {
        nodeIds: [minItem.nodeId],
        type: 'extract'
      });
      const lastItem = queue.pop()!;
      u = minItem;
      queue[0] = lastItem;
      processedSet.push(u.nodeId);
      pushStep(
        7,
        `Extract-Min: Remove ${u.nodeId} (Dist: ${u.distance}), move last leaf ${lastItem.nodeId} (${lastItem.distance}) to root`,
        u.nodeId,
        null,
        null,
        { nodeIds: [lastItem.nodeId], type: 'swap' }
      );
      siftDown(0, 7, u.nodeId);
    }

    // --- NEIGHBOR EXTRACTION (Directed vs Undirected Logic) ---
    const neighbors: { id: string, weight: number, edge: Edge }[] = [];

    graph.edges.forEach(e => {
      if (e.source === u.nodeId) {
        neighbors.push({ id: e.target, weight: e.weight, edge: e });
      } else if (graph.isDirected === false && e.target === u.nodeId) {
        neighbors.push({ id: e.source, weight: e.weight, edge: e });
      }
    });

    // Sort neighbors alphabetically by ID to ensure deterministic iteration
    neighbors.sort((a, b) => a.id.localeCompare(b.id));

    for (const { id: vId, weight, edge } of neighbors) {
      pushStep(8, `Inspect neighbor ${vId} of ${u.nodeId} (Weight: ${weight})`, u.nodeId, vId, edge);

      if (!visited[vId]) {
        pushStep(9, `visited[${vId}] = false (${vId} has not been visited yet)`, u.nodeId, vId, edge);

        const newDist = distances[u.nodeId] + weight;
        distances[vId] = newDist;
        parents[vId] = u.nodeId;
        pushStep(10, `Calculate distance: d[${vId}] = ${distances[u.nodeId]} + ${weight} = ${newDist}`, u.nodeId, vId, edge);

        visited[vId] = true;
        pushStep(11, `Mark ${vId} as visited: visited[${vId}] = true`, u.nodeId, vId, edge);

        queue.push({ nodeId: vId, distance: newDist });
        pushStep(12, `Enqueue(${vId}, ${newDist}, Q): Insert ${vId} at end of Min-Heap`, u.nodeId, vId, edge, {
          nodeIds: [vId],
          type: 'insert'
        });
        if (queue.length > 1) {
          bubbleUp(queue.length - 1, 12, u.nodeId, vId, edge);
        }

      } else {
        const currentDist = distances[vId];
        const newDist = distances[u.nodeId] + weight;

        pushStep(13, `visited[${vId}] = true: Check if ${newDist} < d[${vId}] (${currentDist})`, u.nodeId, vId, edge);

        if (newDist < currentDist) {
          const oldDist = distances[vId];
          distances[vId] = newDist;
          parents[vId] = u.nodeId;
          pushStep(14, `Found shorter path! Update d[${vId}] = ${newDist}`, u.nodeId, vId, edge);

          const qIdx = queue.findIndex(item => item.nodeId === vId);
          if (qIdx >= 0) {
            queue[qIdx].distance = newDist;
            pushStep(
              15,
              `Decrease-Key(${vId}, ${newDist}, Q): Update key of ${vId} from ${oldDist} to ${newDist}`,
              u.nodeId,
              vId,
              edge,
              { nodeIds: [vId], type: 'update' }
            );
            bubbleUp(qIdx, 15, u.nodeId, vId, edge);
          }
        }
      }
    }
  }
  pushStep(6, "Queue is empty. Algorithm Complete.");
  return steps;
};

// --- DIJKSTRA HIGH-LEVEL SOLVER ---
export const calculateDijkstraHighLevelSteps = (graph: Graph, startNodeId: string): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];

  const distances: Record<string, number> = {};
  const parents: Record<string, string | null> = {};
  const queue: PriorityQueueItem[] = []; // Maintained silently as a binary min-heap for the PQ panel
  const processedSet: string[] = [];

  let stepCounter = 0;
  const pushStep = (
    line: number | number[],
    desc: string,
    u: string | null = null,
    v: string | null = null,
    edge: { source: string, target: string } | null = null,
    heapHighlights?: AlgorithmStep['heapHighlights']
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: { ...distances },
      parents: { ...parents },
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: {},
      mstEdges: [],
      queue: queue.map(i => ({ ...i })),
      stack: [],
      processedSet: [...processedSet],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: edge,
      heapHighlights: heapHighlights ? { nodeIds: [...heapHighlights.nodeIds], type: heapHighlights.type } : undefined
    });
  };

  // Silent binary min-heap operations (no intermediate animation steps)
  const silentBubbleUp = (startIdx: number) => {
    let idx = startIdx;
    while (idx > 0) {
      const parentIdx = Math.floor((idx - 1) / 2);
      if (queue[idx].distance < queue[parentIdx].distance) {
        const tmp = queue[idx];
        queue[idx] = queue[parentIdx];
        queue[parentIdx] = tmp;
        idx = parentIdx;
      } else {
        break;
      }
    }
  };

  const silentSiftDown = (startIdx: number) => {
    let idx = startIdx;
    while (true) {
      const leftIdx = 2 * idx + 1;
      const rightIdx = 2 * idx + 2;
      if (leftIdx >= queue.length) break;

      let smallestIdx = leftIdx;
      if (rightIdx < queue.length && queue[rightIdx].distance < queue[leftIdx].distance) {
        smallestIdx = rightIdx;
      }

      if (queue[smallestIdx].distance < queue[idx].distance) {
        const tmp = queue[idx];
        queue[idx] = queue[smallestIdx];
        queue[smallestIdx] = tmp;
        idx = smallestIdx;
      } else {
        break;
      }
    }
  };

  const heapUpsert = (nodeId: string, distance: number) => {
    const existingIdx = queue.findIndex(item => item.nodeId === nodeId);
    if (existingIdx >= 0) {
      queue[existingIdx].distance = distance;
      silentBubbleUp(existingIdx);
    } else {
      queue.push({ nodeId, distance });
      silentBubbleUp(queue.length - 1);
    }
  };

  const heapExtractMin = () => {
    if (queue.length === 0) return null;
    const minItem = queue[0];
    if (queue.length === 1) {
      queue.pop();
    } else {
      queue[0] = queue.pop()!;
      silentSiftDown(0);
    }
    return minItem;
  };

  // Line 1: d[s] ← 0; d[v] ← ∞ für alle v ∈ V \ {s}
  graph.nodes.forEach(n => {
    distances[n.id] = n.id === startNodeId ? 0 : Infinity;
    parents[n.id] = null;
  });
  heapUpsert(startNodeId, 0);
  pushStep(1, `Initialize d[${startNodeId}] ← 0 and d[v] ← ∞ for all v ∈ V \\ {${startNodeId}}`, startNodeId);

  // Line 2: S ← ∅
  pushStep(2, "Initialize S ← ∅");

  const sortedNodeIds = [...graph.nodes].map(n => n.id).sort((a, b) => a.localeCompare(b));

  // Line 3: while S ≠ V do
  while (processedSet.length < graph.nodes.length) {
    pushStep(3, `Check S ≠ V (${processedSet.length}/${graph.nodes.length} nodes finalized)`);

    // Line 4: wähle v* ∈ V \ S mit d[v*] minimal
    let vStarId: string;
    let fromHeap = false;
    if (queue.length > 0) {
      vStarId = queue[0].nodeId;
      fromHeap = true;
    } else {
      vStarId = sortedNodeIds.find(id => !processedSet.includes(id))!;
    }

    const vStarDist = distances[vStarId];
    const vStarDistStr = vStarDist === Infinity ? '∞' : `${vStarDist}`;
    pushStep(
      4,
      `Choose v* = ${vStarId} ∈ V \\ S with minimal d[${vStarId}] = ${vStarDistStr}`,
      vStarId,
      null,
      null,
      fromHeap ? { nodeIds: [vStarId], type: 'extract' } : undefined
    );

    // Line 5: S ← S ∪ {v*}
    if (fromHeap) {
      heapExtractMin();
    }
    processedSet.push(vStarId);
    pushStep(5, `Add ${vStarId} to S: S ← S ∪ {${vStarId}}`, vStarId);

    // Line 6: for alle Kanten (v*, v) ∈ E mit v ∉ S do
    const neighbors: { id: string, weight: number, edge: Edge }[] = [];
    graph.edges.forEach(e => {
      if (e.source === vStarId && !processedSet.includes(e.target)) {
        neighbors.push({ id: e.target, weight: e.weight, edge: e });
      } else if (graph.isDirected === false && e.target === vStarId && !processedSet.includes(e.source)) {
        neighbors.push({ id: e.source, weight: e.weight, edge: e });
      }
    });
    neighbors.sort((a, b) => a.id.localeCompare(b.id));

    for (const { id: vId, weight, edge } of neighbors) {
      const edgeLabel = graph.isDirected === false ? `{${vStarId}, ${vId}}` : `(${vStarId}, ${vId})`;
      pushStep(6, `Inspect edge ${edgeLabel} with ${vId} ∉ S (cost: ${weight})`, vStarId, vId, edge);

      // Line 7: d[v] ← min { d[v], d[v*] + c(v*, v) }
      const oldDist = distances[vId];
      const oldDistStr = oldDist === Infinity ? '∞' : `${oldDist}`;
      const candidateDist = vStarDist + weight;

      if (candidateDist < oldDist) {
        distances[vId] = candidateDist;
        parents[vId] = vStarId;
        heapUpsert(vId, candidateDist);
        pushStep(
          7,
          `Update d[${vId}] ← min { ${oldDistStr}, ${vStarDist} + ${weight} } = ${candidateDist}`,
          vStarId,
          vId,
          edge,
          { nodeIds: [vId], type: oldDist === Infinity ? 'insert' : 'update' }
        );
      } else {
        const candExpr = vStarDist === Infinity ? '∞' : `${vStarDist} + ${weight}`;
        pushStep(
          7,
          `Keep d[${vId}] = ${oldDistStr} (min { ${oldDistStr}, ${candExpr} } = ${oldDistStr})`,
          vStarId,
          vId,
          edge
        );
      }
    }
  }

  pushStep(3, "S = V. Algorithm Complete.");
  return steps;
};

// --- BFS SOLVER ---
export const calculateBFSSteps = (graph: Graph, startNodeId: string): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  const distances: Record<string, number> = {};
  const parents: Record<string, string | null> = {};
  const queue: PriorityQueueItem[] = []; // Simple FIFO queue, weight used for visualization consistency
  const visited: string[] = []; // "processedSet"

  // BFS Time Tracking (Enter/Leave)
  let time = 0;
  const discoveryTimes: Record<string, number> = {}; // Enter Q
  const finishTimes: Record<string, number> = {}; // Leave Q

  let stepCounter = 0;
  const pushStep = (line: number, desc: string, u: string | null = null, v: string | null = null, edge: { source: string, target: string } | null = null) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: { ...distances },
      parents: { ...parents },
      discoveryTimes: { ...discoveryTimes },
      finishTimes: { ...finishTimes },
      edgeClassifications: {},
      mstEdges: [],
      queue: [...queue], // Snapshop
      stack: [],
      processedSet: [...visited],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: edge
    });
  };

  // 1. Init
  graph.nodes.forEach(n => {
    distances[n.id] = Infinity;
    parents[n.id] = null;
  });
  distances[startNodeId] = 0;
  visited.push(startNodeId);
  pushStep(1, `Set dist[${startNodeId}] ← 0`, startNodeId);
  pushStep(2, `Set dist[v] ← ∞ for all v ≠ ${startNodeId}`);

  // 3. Q Init
  pushStep(3, "Initialize empty queue Q");

  // 4. Enqueue Start Node
  time++;
  discoveryTimes[startNodeId] = time; // Enter Time
  queue.push({ nodeId: startNodeId, distance: 0 });
  pushStep(4, `Enqueue ${startNodeId} into Q`, startNodeId);

  // 5. Loop
  while (queue.length > 0) {
    pushStep(5, "Check if Q is not empty");

    const uItem = queue.shift()!;
    const u = uItem.nodeId;

    time++;
    finishTimes[u] = time; // Leave Time

    pushStep(6, `Dequeue node ${u}`, u);

    // --- NEIGHBOR EXTRACTION & SORTING ---
    const neighbors: { id: string, edge: Edge }[] = [];
    graph.edges.forEach(e => {
      if (e.source === u) neighbors.push({ id: e.target, edge: e });
      else if (graph.isDirected === false && e.target === u) neighbors.push({ id: e.source, edge: e });
    });

    // Sort alphabetically by NEIGHBOR ID
    neighbors.sort((a, b) => a.id.localeCompare(b.id));

    for (const { id: v, edge } of neighbors) {
      pushStep(7, `Inspect neighbor ${v} of ${u}`, u, v, edge);

      // 8. check dist[v] == ∞
      if (distances[v] === Infinity) {
        pushStep(8, `dist[${v}] == ∞ (${v} not visited yet)`, u, v, edge);

        // 9. update dist
        distances[v] = distances[u] + 1;
        parents[v] = u;
        visited.push(v);
        pushStep(9, `Set dist[${v}] ← ${distances[v]}`, u, v, edge);

        // 10. enqueue
        time++;
        discoveryTimes[v] = time; // Enter Time
        queue.push({ nodeId: v, distance: distances[v] });
        pushStep(10, `Enqueue ${v} into Q`, u, v, edge);
      } else {
        pushStep(8, `dist[${v}] = ${distances[v]} ≠ ∞ (already visited), skip`, u, v, edge);
      }
    }
  }

  pushStep(5, "Queue is empty. Algorithm Complete.");
  return steps;
};

// --- DFS SOLVER ---
export const calculateDFSSteps = (graph: Graph, startNodeId: string): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  const visited: string[] = [];
  const stack: string[] = []; // For visualization of recursion
  const parents: Record<string, string | null> = {};
  const distances: Record<string, number> = {}; // Used for 'visited' color logic in Canvas

  // Time Tracking for Pre/Post order
  let time = 1;
  const discoveryTimes: Record<string, number> = {};
  const finishTimes: Record<string, number> = {};

  let stepCounter = 0;
  const pushStep = (line: number, desc: string, u: string | null = null, v: string | null = null, edge: { source: string, target: string } | null = null, classifications: Record<string, EdgeType> = {}) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: { ...distances },
      parents: { ...parents },
      discoveryTimes: { ...discoveryTimes },
      finishTimes: { ...finishTimes },
      edgeClassifications: classifications,
      mstEdges: [],
      queue: [],
      stack: [...stack],
      processedSet: [...visited],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: edge
    });
  };

  graph.nodes.forEach(n => {
    distances[n.id] = Infinity;
    parents[n.id] = null;
  });

  // Helper for DFS-Visit
  const dfsVisit = (u: string) => {
    stack.push(u);
    visited.push(u);
    distances[u] = 0; // Mark as visited for canvas

    // Line 8: Mark v as visited
    pushStep(8, `DFS-VISIT(G, ${u}): Mark ${u} as visited`, u);

    // Line 9: pre[v] ← T; T ← T + 1
    discoveryTimes[u] = time;
    time++;
    pushStep(9, `Set pre[${u}] ← ${discoveryTimes[u]}; T ← ${time}`, u);

    // Line 10: Iterate neighbors - SORTED ALPHABETICALLY
    const neighbors: { id: string, edge: Edge }[] = [];
    graph.edges.forEach(e => {
      if (e.source === u) neighbors.push({ id: e.target, edge: e });
      else if (graph.isDirected === false && e.target === u) neighbors.push({ id: e.source, edge: e });
    });

    neighbors.sort((a, b) => a.id.localeCompare(b.id));

    for (const { id: w, edge } of neighbors) {
      pushStep(10, `Check edge ${graph.isDirected !== false ? `(${u}, ${w})` : `{${u}, ${w}}`}`, u, w, edge);

      // Line 11: If not visited
      if (!visited.includes(w)) {
        pushStep(11, `${w} is not visited`, u, w, edge);
        parents[w] = u;

        // Line 12: Recurse
        pushStep(12, `Call DFS-VISIT(G, ${w})`, u, w, edge);
        dfsVisit(w);

        // Return from recursion
        pushStep(12, `Returned from DFS-VISIT(G, ${w}), back to ${u}`, u);
      } else {
        pushStep(11, `${w} already visited`, u, w, edge);
      }
    }

    // Line 13: post[v] ← T; T ← T + 1
    finishTimes[u] = time;
    time++;
    pushStep(13, `Set post[${u}] ← ${finishTimes[u]}; T ← ${time}`, u);

    stack.pop();
  };

  // Main Loop
  pushStep(1, "Start DFS(G)");
  pushStep(2, "Initialize T ← 1");

  const sortedNodes = [
    graph.nodes.find(n => n.id === startNodeId)!,
    ...graph.nodes.filter(n => n.id !== startNodeId).sort((a, b) => a.id.localeCompare(b.id))
  ];

  for (const node of sortedNodes) {
    pushStep(3, `Check main loop node ${node.id}`, node.id);
    if (!visited.includes(node.id)) {
      pushStep(4, `Node ${node.id} not visited. Call DFS-VISIT`, node.id);
      pushStep(5, `Calling DFS-VISIT(G, ${node.id})`, node.id);
      dfsVisit(node.id);
    }
  }

  pushStep(1, "DFS Complete");

  // Edge Classification Step - Only for DIRECTED graphs
  if (graph.isDirected !== false) {
    const edgeClassifications: Record<string, EdgeType> = {};

    for (const edge of graph.edges) {
      const u = edge.source;
      const v = edge.target;
      const key = `${u}-${v}`;

      let type: EdgeType | null = null;

      // DIRECTED LOGIC
      // Tree Edge: u is parent of v
      if (parents[v] === u) {
        type = EdgeType.TREE;
      } else {
        // Classify non-tree edges based on times
        const d_u = discoveryTimes[u];
        const f_u = finishTimes[u];
        const d_v = discoveryTimes[v];
        const f_v = finishTimes[v];

        // Back Edge: v is ancestor of u (v discovered before u, finished after u)
        if (d_v < d_u && f_u < f_v) type = EdgeType.BACK;
        // Forward Edge: v is descendant of u (u discovered before v, finished after v)
        else if (d_u < d_v && f_v < f_u) type = EdgeType.FORWARD;
        // Cross Edge: All other cases
        else type = EdgeType.CROSS;
      }

      if (type) edgeClassifications[key] = type;
    }

    pushStep(1, "Classify Edges", null, null, null, edgeClassifications);
  }

  return steps;
};

// Helper to find an edge index that closes a directed cycle (or -1 if acyclic)
const findDirectedCycleEdgeIndex = (nodes: Node[], edges: Edge[]): number => {
  const state: Record<string, number> = {}; // 0 = unvisited, 1 = visiting (on stack), 2 = finished
  nodes.forEach(n => { state[n.id] = 0; });

  const dfs = (u: string): number => {
    state[u] = 1;
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (e.source === u) {
        const v = e.target;
        if (state[v] === 1) {
          return i; // Back edge closing a directed cycle
        }
        if (state[v] === 0) {
          const res = dfs(v);
          if (res !== -1) return res;
        }
      }
    }
    state[u] = 2;
    return -1;
  };

  for (const node of nodes) {
    if (state[node.id] === 0) {
      const idx = dfs(node.id);
      if (idx !== -1) return idx;
    }
  }
  return -1;
};

export const hasDirectedCycle = (graph: Graph): boolean => {
  return findDirectedCycleEdgeIndex(graph.nodes, graph.edges) !== -1;
};

// Remove edges from a graph as long as there is a directed cycle
export const removeCyclesFromGraph = (graph: Graph): Graph => {
  const edges = [...graph.edges];
  let cycleEdgeIdx = findDirectedCycleEdgeIndex(graph.nodes, edges);
  while (cycleEdgeIdx !== -1) {
    edges.splice(cycleEdgeIdx, 1);
    cycleEdgeIdx = findDirectedCycleEdgeIndex(graph.nodes, edges);
  }
  return {
    ...graph,
    isDirected: true,
    edges,
  };
};

// --- DFS TOPOLOGICAL SORT SOLVER ---
export const calculateDFSTopoSteps = (graph: Graph, startNodeId: string): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  const visited: string[] = [];
  const stack: string[] = [];
  const parents: Record<string, string | null> = {};
  const distances: Record<string, number> = {};
  const topologicalOrder: string[] = [];
  const deletedNodes: string[] = [];

  let stepCounter = 0;
  const pushStep = (
    line: number,
    desc: string,
    u: string | null = null,
    v: string | null = null,
    edge: { source: string; target: string } | null = null
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: { ...distances },
      parents: { ...parents },
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: {},
      topologicalOrder: [...topologicalOrder],
      deletedNodes: [...deletedNodes],
      mstEdges: [],
      queue: [],
      stack: [...stack],
      processedSet: [...visited],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: edge,
    });
  };

  graph.nodes.forEach(n => {
    distances[n.id] = Infinity;
    parents[n.id] = null;
  });

  const visit = (u: string) => {
    stack.push(u);
    visited.push(u);
    distances[u] = 0;

    // Line 7: markiere u
    pushStep(7, `VISIT(${u}): Mark ${u}`, u);

    // Line 8: while u hat einen unmarkierten Nachfolger v do VISIT(v)
    const neighbors: { id: string; edge: Edge }[] = [];
    graph.edges.forEach(e => {
      if (e.source === u && !deletedNodes.includes(e.target)) {
        neighbors.push({ id: e.target, edge: e });
      }
    });
    neighbors.sort((a, b) => a.id.localeCompare(b.id));

    for (const { id: v, edge } of neighbors) {
      if (!visited.includes(v)) {
        pushStep(8, `Unmarked successor ${v} of ${u} found → Call VISIT(${v})`, u, v, edge);
        parents[v] = u;
        visit(v);
        pushStep(8, `Returned from VISIT(${v}) to ${u}`, u);
      }
    }

    pushStep(8, `No unmarked successors left for ${u}`, u);

    // Line 9: if u ist im Restgraphen eine Senke then
    pushStep(9, `${u} is a sink in the remaining graph`, u);

    // Line 10: füge u vorne an die topologische Sortierung an
    topologicalOrder.unshift(u);
    pushStep(10, `Prepend ${u} to topological sorting`, u);

    // Line 11: lösche u aus G
    deletedNodes.push(u);
    stack.pop();
    pushStep(11, `Delete ${u} from G`, u);
  };

  pushStep(1, "Start DFS(G)");
  pushStep(2, "Initialize topological sorting ← empty list");

  const sortedNodes = [
    graph.nodes.find(n => n.id === startNodeId)!,
    ...graph.nodes.filter(n => n.id !== startNodeId).sort((a, b) => a.id.localeCompare(b.id)),
  ];

  for (const node of sortedNodes) {
    if (!visited.includes(node.id)) {
      pushStep(3, `Unmarked node u₀ = ${node.id} found`, node.id);
      pushStep(4, `Call VISIT(${node.id})`, node.id);
      visit(node.id);
    }
  }

  pushStep(1, "Algorithm Complete");
  return steps;
};

// --- BELLMAN-FORD SOLVER ---
export const calculateBellmanFordSteps = (graph: Graph, startNodeId: string): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  const distances: Record<string, number> = {};
  const parents: Record<string, string | null> = {};

  let stepCounter = 0;
  const pushStep = (
    line: number,
    desc: string,
    u: string | null = null,
    v: string | null = null,
    edge: { source: string, target: string } | null = null,
    edges: { source: string, target: string }[] = []
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: { ...distances },
      parents: { ...parents },
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: {},
      mstEdges: [],
      queue: [],
      stack: [],
      processedSet: [], // BF re-visits nodes, 'processed' isn't a strict set like Dijkstra
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: edge,
      activeEdges: edges
    });
  };

  // 1. Initialization
  graph.nodes.forEach(n => {
    distances[n.id] = n.id === startNodeId ? 0 : Infinity;
    parents[n.id] = null;
  });
  pushStep(1, `Initialize T[${startNodeId}] ← 0, T[v] ← ∞ for all v ∈ V \\ {${startNodeId}}`, startNodeId);

  const n = graph.nodes.length;
  const sortedNodes = [...graph.nodes].sort((a, b) => a.id.localeCompare(b.id));

  // 2. Loop k = 1 to n-1
  for (let k = 1; k < n; k++) {
    pushStep(2, `Start Iteration k = ${k} (of ${n - 1})`);

    // 3. Loop v in V
    for (const node of sortedNodes) {
      const v = node.id;
      pushStep(3, `Inspect node v = ${v}`, v);

      // Find all incoming edges (u, v) in E
      const incomingEdges: { u: string, weight: number }[] = [];
      graph.edges.forEach(e => {
        if (e.target === v) {
          incomingEdges.push({ u: e.source, weight: e.weight });
        } else if (graph.isDirected === false && e.source === v) {
          incomingEdges.push({ u: e.target, weight: e.weight });
        }
      });
      incomingEdges.sort((a, b) => a.u.localeCompare(b.u));

      if (incomingEdges.length === 0) {
        pushStep(4, `No incoming edges for ${v}. T[${v}] remains ${distances[v] === Infinity ? '∞' : distances[v]}`, v);
        continue;
      }

      const activeEdgesList = incomingEdges.map(e => ({ source: e.u, target: v }));
      const oldTv = distances[v];
      let bestDist = oldTv;
      let bestParent: string | null = parents[v];

      for (const { u, weight: w } of incomingEdges) {
        const tu = distances[u];
        if (tu !== Infinity && tu + w < bestDist) {
          bestDist = tu + w;
          bestParent = u;
        }
      }

      const oldTvStr = oldTv === Infinity ? '∞' : `${oldTv}`;
      if (bestDist < oldTv) {
        distances[v] = bestDist;
        parents[v] = bestParent;
        pushStep(4, `Update T[${v}] ← ${bestDist} via (${bestParent}, ${v}) (was ${oldTvStr})`, v, bestParent, null, activeEdgesList);
      } else {
        pushStep(4, `Check incoming edges of ${v}: T[${v}] = ${oldTvStr} (no improvement)`, v, null, null, activeEdgesList);
      }
    }
  }

  // 5. Return T
  const finalizedNodes = Object.keys(distances).filter(id => distances[id] !== Infinity);

  steps.push({
    stepId: stepCounter++,
    lineNumber: 5,
    description: "Algorithm Complete: Return T (Shortest Path Tree Finalized).",
    distances: { ...distances },
    parents: { ...parents },
    discoveryTimes: {},
    finishTimes: {},
    edgeClassifications: {},
    mstEdges: [],
    queue: [],
    stack: [],
    processedSet: finalizedNodes, // This triggers the green highlight
    currentNodeId: null,
    currentNeighborId: null,
    activeEdge: null
  });

  return steps;
}

// --- FLOYD-WARSHALL GRAPH GENERATOR (Always Directed, 6 Nodes, No Negative Cycles) ---
export const generateFloydWarshallGraph = (width: number, height: number): Graph => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const labels = ["1", "2", "3", "4", "5", "6"];

  // Clean 6-node hexagonal layout leaving generous room for top legend & bottom toast
  const layout = [
    { x: 0.14, y: 0.43 }, // Node 1 - Middle Left
    { x: 0.36, y: 0.18 }, // Node 2 - Top Left-Center
    { x: 0.36, y: 0.67 }, // Node 3 - Bottom Left-Center
    { x: 0.64, y: 0.18 }, // Node 4 - Top Right-Center
    { x: 0.64, y: 0.67 }, // Node 5 - Bottom Right-Center
    { x: 0.86, y: 0.43 }, // Node 6 - Middle Right
  ];

  for (let i = 0; i < 6; i++) {
    nodes.push({
      id: labels[i],
      label: labels[i],
      x: layout[i].x * width,
      y: layout[i].y * height,
    });
  }

  // Planar candidate pairs (choose 1 of the 2 center diagonals randomly so edges never cross)
  const useDiag25 = Math.random() < 0.5;
  const undirectedPairs: [string, string][] = [
    ["1", "2"],
    ["1", "3"],
    ["2", "3"],
    ["2", "4"],
    ["3", "5"],
    ["4", "5"],
    ["4", "6"],
    ["5", "6"],
    useDiag25 ? ["2", "5"] : ["3", "4"],
  ];

  const allCandidates: [string, string][] = [];
  for (const [a, b] of undirectedPairs) {
    allCandidates.push([a, b], [b, a]);
  }

  const hasEdge = (u: string, v: string) => edges.some(e => e.source === u && e.target === v);
  const addEdge = (u: string, v: string) => {
    if (!hasEdge(u, v)) {
      edges.push({
        source: u,
        target: v,
        weight: Math.floor(Math.random() * 9) + 1,
      });
    }
  };

  // Ensure every node has at least 1 outgoing edge and 1 incoming edge
  for (const node of nodes) {
    const outCandidates = allCandidates.filter(([u]) => u === node.id);
    if (!edges.some(e => e.source === node.id) && outCandidates.length > 0) {
      const [u, v] = outCandidates[Math.floor(Math.random() * outCandidates.length)];
      addEdge(u, v);
    }
    const inCandidates = allCandidates.filter(([, v]) => v === node.id);
    if (!edges.some(e => e.target === node.id) && inCandidates.length > 0) {
      const [u, v] = inCandidates[Math.floor(Math.random() * inCandidates.length)];
      addEdge(u, v);
    }
  }

  // Add random directed edges up to 10-12 edges
  const targetEdgeCount = 10 + Math.floor(Math.random() * 3); // 10, 11, or 12
  const shuffledCandidates = [...allCandidates].sort(() => Math.random() - 0.5);
  for (const [u, v] of shuffledCandidates) {
    if (edges.length >= targetEdgeCount) break;
    addEdge(u, v);
  }

  // Assign 2 negative edge weights without creating any negative cycle
  let validNegativeConfig = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    edges.forEach(e => {
      e.weight = Math.floor(Math.random() * 9) + 1;
    });

    const negIndices = new Set<number>();
    while (negIndices.size < 2 && negIndices.size < edges.length) {
      negIndices.add(Math.floor(Math.random() * edges.length));
    }

    negIndices.forEach(idx => {
      edges[idx].weight = -1 * (Math.floor(Math.random() * 4) + 1); // -1 to -4
    });

    if (!hasNegativeCycle(nodes, edges)) {
      validNegativeConfig = true;
      break;
    }
  }

  // Deterministic safe fallback: negate up to 2 edges one by one only if no negative cycle is introduced
  if (!validNegativeConfig) {
    edges.forEach(e => {
      e.weight = Math.floor(Math.random() * 8) + 2;
    });
    let negCount = 0;
    for (const e of edges) {
      if (negCount >= 2) break;
      const orig = e.weight;
      e.weight = -1 * (Math.floor(Math.random() * 2) + 1);
      if (hasNegativeCycle(nodes, edges)) {
        e.weight = orig;
      } else {
        negCount++;
      }
    }
  }

  // Final safety guarantee: strictly no negative cycles
  if (hasNegativeCycle(nodes, edges)) {
    edges.forEach(e => {
      if (e.weight < 0) e.weight = Math.abs(e.weight);
    });
  }

  return {
    nodes,
    edges,
    isDirected: true,
    hasUniqueWeights: false,
  };
};

// --- FLOYD-WARSHALL SOLVER ---
export const calculateFloydWarshallSteps = (graph: Graph): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  const sortedNodes = [...graph.nodes].sort((a, b) => {
    const aNum = parseInt(a.id, 10);
    const bNum = parseInt(b.id, 10);
    if (!isNaN(aNum) && !isNaN(bNum)) return aNum - bNum;
    return a.id.localeCompare(b.id);
  });

  const nodeOrder = sortedNodes.map(n => n.id);
  const n = nodeOrder.length;
  const indexOf = new Map<string, number>();
  nodeOrder.forEach((id, idx) => indexOf.set(id, idx));

  const superscripts = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
  const sup = (num: number) => num.toString().split('').map(d => superscripts[parseInt(d, 10)] ?? d).join('');
  const fmt = (val: number) => (val === Infinity ? '∞' : `${val}`);
  const cloneMatrix = (m: (number | null)[][]) => m.map(row => [...row]);

  let stepCounter = 0;
  const pushStep = (
    line: number | number[],
    description: string,
    fw: NonNullable<AlgorithmStep['floydWarshall']>,
    currentNodeId: string | null = null,
    currentNeighborId: string | null = null
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description,
      distances: {},
      parents: {},
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: {},
      mstEdges: [],
      queue: [],
      stack: [],
      processedSet: [],
      currentNodeId,
      currentNeighborId,
      activeEdge: null,
      floydWarshall: fw,
    });
  };

  // Line 1: Initialize d^0
  const d0: number[][] = Array.from({ length: n }, (_, u) =>
    Array.from({ length: n }, (_, v) => (u === v ? 0 : Infinity))
  );
  const initialPaths: string[][][] = Array.from({ length: n }, (_, u) =>
    Array.from({ length: n }, (_, v) => (u === v ? [nodeOrder[u]] : []))
  );

  for (const e of graph.edges) {
    const uIdx = indexOf.get(e.source);
    const vIdx = indexOf.get(e.target);
    if (uIdx !== undefined && vIdx !== undefined && e.weight < d0[uIdx][vIdx]) {
      d0[uIdx][vIdx] = e.weight;
      initialPaths[uIdx][vIdx] = [e.source, e.target];
    }
  }

  const nullMatrix = (): (number | null)[][] => Array.from({ length: n }, () => Array(n).fill(null));

  pushStep(
    1,
    `Initialize d⁰ (0 if u = v, c(u,v) if edge, else ∞)`,
    {
      nodeOrder,
      iteration: 0,
      prevMatrix: nullMatrix(),
      currMatrix: cloneMatrix(d0),
      improvedCells: [],
      forbiddenNodes: [...nodeOrder],
    }
  );

  let prevDist: number[][] = d0;
  let prevPaths: string[][][] = initialPaths;
  let lastPrevDist: number[][] = d0;

  // Line 2: for i <- 1, ..., n do
  for (let iIdx = 0; iIdx < n; iIdx++) {
    const i = iIdx + 1;
    const iNode = nodeOrder[iIdx];
    const forbiddenNodes = nodeOrder.slice(iIdx + 1);
    const currDist: (number | null)[][] = nullMatrix();
    const currPaths: string[][][] = Array.from({ length: n }, () =>
      Array.from({ length: n }, () => [])
    );
    const improvedCells: string[] = [];

    pushStep(
      2,
      forbiddenNodes.length > 0
        ? `Iteration i = ${i}: node ${iNode} allowed (forbidden: ${forbiddenNodes.join(',')})`
        : `Iteration i = ${i}: node ${iNode} allowed (all nodes allowed)`,
      {
        nodeOrder,
        iteration: i,
        iNode,
        prevMatrix: cloneMatrix(prevDist),
        currMatrix: cloneMatrix(currDist),
        improvedCells: [],
        forbiddenNodes: [...forbiddenNodes],
      },
      iNode
    );

    // Line 3 & 4: for u <- 1..n do, for v <- 1..n do
    for (let uIdx = 0; uIdx < n; uIdx++) {
      const uNode = nodeOrder[uIdx];
      for (let vIdx = 0; vIdx < n; vIdx++) {
        const vNode = nodeOrder[vIdx];

        const withoutIVal = prevDist[uIdx][vIdx];
        const uToIVal = prevDist[uIdx][iIdx];
        const iToVVal = prevDist[iIdx][vIdx];
        const withIVal = (uToIVal === Infinity || iToVVal === Infinity) ? Infinity : uToIVal + iToVVal;

        const useI = withIVal < withoutIVal;
        const chosenCase: 'with_i' | 'without_i' = useI ? 'with_i' : 'without_i';
        const newVal = useI ? withIVal : withoutIVal;

        currDist[uIdx][vIdx] = newVal;

        if (useI) {
          improvedCells.push(`${uNode}-${vNode}`);
          currPaths[uIdx][vIdx] = [...prevPaths[uIdx][iIdx], ...prevPaths[iIdx][vIdx].slice(1)];
        } else {
          currPaths[uIdx][vIdx] = [...prevPaths[uIdx][vIdx]];
        }

        const chosenPath = currPaths[uIdx][vIdx].length >= 2 ? [...currPaths[uIdx][vIdx]] : [];
        const desc = useI
          ? `d${sup(i)}[${uNode},${vNode}] ← ${fmt(newVal)} (using i=${iNode}: ${fmt(uToIVal)} + ${fmt(iToVVal)} < ${fmt(withoutIVal)})`
          : `d${sup(i)}[${uNode},${vNode}] ← ${fmt(newVal)} (not using i=${iNode}: ${fmt(withoutIVal)} ≤ ${fmt(withIVal)})`;

        pushStep(
          5,
          desc,
          {
            nodeOrder,
            iteration: i,
            u: uNode,
            v: vNode,
            iNode,
            prevMatrix: cloneMatrix(prevDist),
            currMatrix: cloneMatrix(currDist),
            improvedCells: [...improvedCells],
            chosenCase,
            withoutIVal,
            uToIVal,
            iToVVal,
            withIVal,
            forbiddenNodes: [...forbiddenNodes],
            chosenPath,
          },
          uNode,
          vNode
        );
      }
    }

    lastPrevDist = prevDist;
    prevDist = currDist as number[][];
    prevPaths = currPaths;
  }

  // Line 6: return d
  pushStep(
    6,
    `Algorithm Complete: Return d${sup(n)} (All-Pairs Shortest Paths).`,
    {
      nodeOrder,
      iteration: n,
      prevMatrix: cloneMatrix(lastPrevDist),
      currMatrix: cloneMatrix(prevDist),
      improvedCells: [],
      forbiddenNodes: [],
    }
  );

  return steps;
};

// --- JOHNSON GRAPH GENERATOR (Always Directed, 6 Nodes + Node z on Left, No Negative Cycles) ---
export const generateJohnsonGraph = (width: number, height: number): Graph => {
  const mainLayout = [
    { id: "1", x: 0.31, y: 0.275 },  // Top-Left
    { id: "2", x: 0.595, y: 0.275 }, // Top-Middle
    { id: "3", x: 0.88, y: 0.275 },  // Top-Right
    { id: "4", x: 0.31, y: 0.555 },  // Bottom-Left
    { id: "5", x: 0.595, y: 0.555 }, // Bottom-Middle
    { id: "6", x: 0.88, y: 0.555 },  // Bottom-Right
  ];

  const mainNodes: Node[] = mainLayout.map(p => ({
    id: p.id,
    label: p.id,
    x: p.x * width,
    y: p.y * height,
  }));

  const mainEdges: Edge[] = [];

  // Planar candidate pairs among 1..6 (choose 1 diagonal per 2x2 cell so main edges never cross)
  const leftDiag: [string, string] = Math.random() < 0.5 ? ["1", "5"] : ["2", "4"];
  const rightDiag: [string, string] = Math.random() < 0.5 ? ["2", "6"] : ["3", "5"];
  const undirectedPairs: [string, string][] = [
    ["1", "2"],
    ["2", "3"],
    ["4", "5"],
    ["5", "6"],
    ["1", "4"],
    ["2", "5"],
    ["3", "6"],
    leftDiag,
    rightDiag,
  ];

  const allCandidates: [string, string][] = [];
  for (const [a, b] of undirectedPairs) {
    allCandidates.push([a, b], [b, a]);
  }

  const hasEdge = (u: string, v: string) => mainEdges.some(e => e.source === u && e.target === v);
  const addEdge = (u: string, v: string) => {
    if (!hasEdge(u, v)) {
      mainEdges.push({
        source: u,
        target: v,
        weight: Math.floor(Math.random() * 9) + 1,
      });
    }
  };

  // Ensure every main node has at least 1 outgoing and 1 incoming edge
  for (const node of mainNodes) {
    const outCandidates = allCandidates.filter(([u]) => u === node.id);
    if (!mainEdges.some(e => e.source === node.id) && outCandidates.length > 0) {
      const [u, v] = outCandidates[Math.floor(Math.random() * outCandidates.length)];
      addEdge(u, v);
    }
    const inCandidates = allCandidates.filter(([, v]) => v === node.id);
    if (!mainEdges.some(e => e.target === node.id) && inCandidates.length > 0) {
      const [u, v] = inCandidates[Math.floor(Math.random() * inCandidates.length)];
      addEdge(u, v);
    }
  }

  // Add random edges up to 10-12 edges among nodes 1..6
  const targetEdgeCount = 10 + Math.floor(Math.random() * 3); // 10, 11, or 12
  const shuffledCandidates = [...allCandidates].sort(() => Math.random() - 0.5);
  for (const [u, v] of shuffledCandidates) {
    if (mainEdges.length >= targetEdgeCount) break;
    addEdge(u, v);
  }

  // Assign 2-3 negative edge weights without creating any negative cycle
  let validNegativeConfig = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    mainEdges.forEach(e => {
      e.weight = Math.floor(Math.random() * 9) + 1;
    });

    const desiredNeg = Math.min(3, mainEdges.length);
    const negIndices = new Set<number>();
    while (negIndices.size < desiredNeg) {
      negIndices.add(Math.floor(Math.random() * mainEdges.length));
    }

    negIndices.forEach(idx => {
      mainEdges[idx].weight = -1 * (Math.floor(Math.random() * 4) + 1); // -1 to -4
    });

    if (!hasNegativeCycle(mainNodes, mainEdges)) {
      validNegativeConfig = true;
      break;
    }
  }

  if (!validNegativeConfig) {
    mainEdges.forEach(e => {
      e.weight = Math.floor(Math.random() * 8) + 2;
    });
    let negCount = 0;
    for (const e of mainEdges) {
      if (negCount >= 2) break;
      const orig = e.weight;
      e.weight = -1 * (Math.floor(Math.random() * 2) + 1);
      if (hasNegativeCycle(mainNodes, mainEdges)) {
        e.weight = orig;
      } else {
        negCount++;
      }
    }
  }

  // Final safety guarantee: strictly no negative cycles
  if (hasNegativeCycle(mainNodes, mainEdges)) {
    mainEdges.forEach(e => {
      if (e.weight < 0) e.weight = Math.abs(e.weight);
    });
  }

  // Add node z on the left side with directed 0-weight edges to all 6 nodes
  const zNode: Node = {
    id: "z",
    label: "z",
    x: 0.09 * width,
    y: 0.415 * height,
  };

  const zEdges: Edge[] = mainNodes.map(n => ({
    source: "z",
    target: n.id,
    weight: 0,
  }));

  return {
    nodes: [...mainNodes, zNode],
    edges: [...mainEdges, ...zEdges],
    isDirected: true,
    hasUniqueWeights: false,
  };
};

// --- JOHNSON SOLVER ---
export const calculateJohnsonSteps = (graph: Graph): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];

  const mainNodes = [...graph.nodes]
    .filter(n => n.id !== 'z')
    .sort((a, b) => {
      const aNum = parseInt(a.id, 10);
      const bNum = parseInt(b.id, 10);
      if (!isNaN(aNum) && !isNaN(bNum)) return aNum - bNum;
      return a.id.localeCompare(b.id);
    });

  const nodeOrder = mainNodes.map(n => n.id);
  const n = nodeOrder.length;
  const indexOf = new Map<string, number>();
  nodeOrder.forEach((id, idx) => indexOf.set(id, idx));

  const mainEdges = [...graph.edges]
    .filter(e => e.source !== 'z' && e.target !== 'z')
    .sort((a, b) => {
      const aS = parseInt(a.source, 10);
      const bS = parseInt(b.source, 10);
      if (!isNaN(aS) && !isNaN(bS) && aS !== bS) return aS - bS;
      if (a.source !== b.source) return a.source.localeCompare(b.source);
      const aT = parseInt(a.target, 10);
      const bT = parseInt(b.target, 10);
      if (!isNaN(aT) && !isNaN(bT)) return aT - bT;
      return a.target.localeCompare(b.target);
    });

  const zEdges = graph.edges.filter(e => e.source === 'z');
  const allEdges = [...zEdges, ...mainEdges];

  const nullMatrix = (): (number | null)[][] => Array.from({ length: n }, () => Array(n).fill(null));
  const cloneMatrix = (m: (number | null)[][]) => m.map(row => [...row]);

  let stepCounter = 0;
  const pushStep = (
    line: number | number[],
    description: string,
    johnson: NonNullable<AlgorithmStep['johnson']>,
    extra?: {
      distances?: Record<string, number>;
      parents?: Record<string, string | null>;
      currentNodeId?: string | null;
      currentNeighborId?: string | null;
      activeEdge?: { source: string; target: string } | null;
    }
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description,
      distances: extra?.distances ?? {},
      parents: extra?.parents ?? {},
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: {},
      mstEdges: [],
      queue: [],
      stack: [],
      processedSet: [],
      currentNodeId: extra?.currentNodeId ?? null,
      currentNeighborId: extra?.currentNeighborId ?? null,
      activeEdge: extra?.activeEdge ?? null,
      johnson,
    });
  };

  // Step 0 (Line 1): Add new node z (without its edges yet)
  pushStep(
    1,
    `Add new node z (purple) on the left`,
    {
      nodeOrder,
      phase: 'ADD_Z_NODE',
      useReweightedGraph: false,
      distanceMatrix: nullMatrix(),
    },
    { currentNodeId: 'z' }
  );

  // Step 1 (Line 2): Add directed 0-weight edges (z, v) to all v in V
  pushStep(
    2,
    `Add directed 0-weight edges (z, v) from z to all v ∈ V`,
    {
      nodeOrder,
      phase: 'ADD_Z_EDGES',
      useReweightedGraph: false,
      distanceMatrix: nullMatrix(),
    },
    { currentNodeId: 'z' }
  );

  // Step 2 (Line 3): Run Bellman-Ford from z in one step
  const heights: Record<string, number> = { z: 0 };
  const bfParents: Record<string, string | null> = { z: null };
  nodeOrder.forEach(id => {
    heights[id] = Infinity;
    bfParents[id] = null;
  });

  // Relax |V_all| - 1 = n times (order: z-edges first, then mainEdges)
  for (let iter = 0; iter < n + 1; iter++) {
    let updated = false;
    for (const e of allEdges) {
      if (heights[e.source] !== Infinity && heights[e.source] + e.weight < heights[e.target]) {
        heights[e.target] = heights[e.source] + e.weight;
        bfParents[e.target] = e.source;
        updated = true;
      }
    }
    if (!updated) break;
  }

  pushStep(
    3,
    `Bellman-Ford from z: computed shortest path tree & heights h(v)`,
    {
      nodeOrder,
      phase: 'BELLMAN_FORD',
      heights: { ...heights },
      bfParents: { ...bfParents },
      useReweightedGraph: false,
      distanceMatrix: nullMatrix(),
    },
    {
      distances: { ...heights },
      parents: { ...bfParents },
      currentNodeId: 'z',
    }
  );

  // Steps 2..m+1 (Line 4): Reweight edges one by one: c'(u, v) = c(u, v) + h(u) - h(v)
  const reweightedEdges: Record<string, number> = {};
  const fmtSigned = (num: number) => (num < 0 ? `(${num})` : `${num}`);

  for (const e of mainEdges) {
    const hU = heights[e.source];
    const hV = heights[e.target];
    const newWeight = e.weight + hU - hV;
    reweightedEdges[`${e.source}-${e.target}`] = newWeight;

    pushStep(
      5,
      `c'(${e.source},${e.target}) ← ${e.weight} + ${fmtSigned(hU)} − ${fmtSigned(hV)} = ${newWeight}`,
      {
        nodeOrder,
        phase: 'REWEIGHT',
        heights: { ...heights },
        bfParents: { ...bfParents },
        reweightedEdges: { ...reweightedEdges },
        activeReweightEdge: {
          source: e.source,
          target: e.target,
          origWeight: e.weight,
          hU,
          hV,
          newWeight,
        },
        useReweightedGraph: true,
        distanceMatrix: nullMatrix(),
      },
      {
        currentNodeId: e.source,
        currentNeighborId: e.target,
        activeEdge: { source: e.source, target: e.target },
      }
    );
  }

  // Build adjacency list using non-negative reweighted costs c'
  const adj: Record<string, { target: string; weight: number }[]> = {};
  nodeOrder.forEach(id => {
    adj[id] = [];
  });
  for (const e of mainEdges) {
    const w = reweightedEdges[`${e.source}-${e.target}`];
    adj[e.source].push({ target: e.target, weight: w });
  }

  // Dijkstra steps (Line 6): One step per node u in V, writing one row of d'
  const dPrimeMatrix: (number | null)[][] = nullMatrix();

  for (let uIdx = 0; uIdx < n; uIdx++) {
    const source = nodeOrder[uIdx];
    const dist: Record<string, number> = {};
    const parent: Record<string, string | null> = {};
    const visited = new Set<string>();

    nodeOrder.forEach(id => {
      dist[id] = id === source ? 0 : Infinity;
      parent[id] = null;
    });

    while (visited.size < n) {
      let bestNode: string | null = null;
      let bestDist = Infinity;
      for (const id of nodeOrder) {
        if (!visited.has(id) && dist[id] < bestDist) {
          bestDist = dist[id];
          bestNode = id;
        }
      }
      if (bestNode === null) break;
      visited.add(bestNode);

      for (const { target, weight } of adj[bestNode]) {
        if (dist[bestNode] + weight < dist[target]) {
          dist[target] = dist[bestNode] + weight;
          parent[target] = bestNode;
        }
      }
    }

    for (let vIdx = 0; vIdx < n; vIdx++) {
      dPrimeMatrix[uIdx][vIdx] = dist[nodeOrder[vIdx]];
    }

    pushStep(
      7,
      `Dijkstra(G, c', ${source}): computed row ${source} of d'`,
      {
        nodeOrder,
        phase: 'DIJKSTRA',
        heights: { ...heights },
        bfParents: { ...bfParents },
        reweightedEdges: { ...reweightedEdges },
        activeSource: source,
        dijkstraParents: { ...parent },
        dijkstraDistances: { ...dist },
        useReweightedGraph: true,
        distanceMatrix: cloneMatrix(dPrimeMatrix),
      },
      {
        distances: { ...dist },
        parents: { ...parent },
        currentNodeId: source,
      }
    );
  }

  // Transform all distances back using original cost function (Line 8)
  const finalMatrix: number[][] = Array.from({ length: n }, (_, uIdx) => {
    const u = nodeOrder[uIdx];
    return Array.from({ length: n }, (_, vIdx) => {
      const v = nodeOrder[vIdx];
      const dp = dPrimeMatrix[uIdx][vIdx]!;
      return dp === Infinity ? Infinity : dp - heights[u] + heights[v];
    });
  });

  pushStep(
    9,
    `Transform all distances: d[u, v] ← d'[u, v] − h(u) + h(v)`,
    {
      nodeOrder,
      phase: 'TRANSFORM',
      heights: { ...heights },
      bfParents: { ...bfParents },
      reweightedEdges: { ...reweightedEdges },
      useReweightedGraph: false,
      prevDistanceMatrix: cloneMatrix(dPrimeMatrix),
      distanceMatrix: cloneMatrix(finalMatrix),
    }
  );

  // Final step (Line 10): return d
  pushStep(
    10,
    `Algorithm Complete: Return d (All-Pairs Shortest Paths).`,
    {
      nodeOrder,
      phase: 'DONE',
      heights: { ...heights },
      bfParents: { ...bfParents },
      reweightedEdges: { ...reweightedEdges },
      useReweightedGraph: false,
      distanceMatrix: cloneMatrix(finalMatrix),
    }
  );

  return steps;
};

// --- PRIM SOLVER (HIGH-LEVEL) ---
export const calculatePrimSteps = (graph: Graph, startNodeId: string): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  const mstEdges: { source: string, target: string }[] = []; // Set F
  const S: string[] = []; // Set S
  const distances: Record<string, number> = {}; // Min edge weight to S
  const parents: Record<string, string | null> = {};
  const bestEdgeToS: Record<string, { u: string, weight: number, edge: Edge }> = {};
  const queue: PriorityQueueItem[] = []; // Maintained silently as a binary min-heap for the PQ panel

  graph.nodes.forEach(n => {
    distances[n.id] = Infinity;
    parents[n.id] = null;
  });

  let stepCounter = 0;
  const pushStep = (
    line: number,
    desc: string,
    u: string | null = null,
    v: string | null = null,
    edge: { source: string, target: string } | null = null,
    heapHighlights?: AlgorithmStep['heapHighlights']
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: { ...distances },
      parents: { ...parents },
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: {},
      mstEdges: [...mstEdges],
      queue: queue.map(i => ({ ...i })),
      stack: [],
      processedSet: [...S],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: edge,
      heapHighlights: heapHighlights ? { nodeIds: [...heapHighlights.nodeIds], type: heapHighlights.type } : undefined
    });
  };

  // Silent binary min-heap helpers (deterministic tie-breaking by nodeId)
  const isHigherPriority = (a: PriorityQueueItem, b: PriorityQueueItem) => {
    if (a.distance !== b.distance) return a.distance < b.distance;
    return a.nodeId.localeCompare(b.nodeId) < 0;
  };

  const silentBubbleUp = (startIdx: number) => {
    let idx = startIdx;
    while (idx > 0) {
      const parentIdx = Math.floor((idx - 1) / 2);
      if (isHigherPriority(queue[idx], queue[parentIdx])) {
        const tmp = queue[idx];
        queue[idx] = queue[parentIdx];
        queue[parentIdx] = tmp;
        idx = parentIdx;
      } else {
        break;
      }
    }
  };

  const silentSiftDown = (startIdx: number) => {
    let idx = startIdx;
    while (true) {
      const leftIdx = 2 * idx + 1;
      const rightIdx = 2 * idx + 2;
      if (leftIdx >= queue.length) break;

      let smallestIdx = leftIdx;
      if (rightIdx < queue.length && isHigherPriority(queue[rightIdx], queue[leftIdx])) {
        smallestIdx = rightIdx;
      }

      if (isHigherPriority(queue[smallestIdx], queue[idx])) {
        const tmp = queue[idx];
        queue[idx] = queue[smallestIdx];
        queue[smallestIdx] = tmp;
        idx = smallestIdx;
      } else {
        break;
      }
    }
  };

  const heapUpsert = (nodeId: string, weight: number) => {
    const existingIdx = queue.findIndex(item => item.nodeId === nodeId);
    if (existingIdx >= 0) {
      queue[existingIdx].distance = weight;
      silentBubbleUp(existingIdx);
    } else {
      queue.push({ nodeId, distance: weight });
      silentBubbleUp(queue.length - 1);
    }
  };

  const heapExtractMin = () => {
    if (queue.length === 0) return null;
    const minItem = queue[0];
    if (queue.length === 1) {
      queue.pop();
    } else {
      queue[0] = queue.pop()!;
      silentSiftDown(0);
    }
    return minItem;
  };

  // Helper: relax all incident edges from a newly added vertex in S
  const relaxFrontierFrom = (nodeId: string) => {
    const neighbors: { id: string, weight: number, edge: Edge }[] = [];
    graph.edges.forEach(e => {
      if (e.source === nodeId && !S.includes(e.target)) {
        neighbors.push({ id: e.target, weight: e.weight, edge: e });
      } else if (graph.isDirected === false && e.target === nodeId && !S.includes(e.source)) {
        neighbors.push({ id: e.source, weight: e.weight, edge: e });
      }
    });
    neighbors.sort((a, b) => a.id.localeCompare(b.id));

    for (const { id: vId, weight, edge } of neighbors) {
      if (weight < distances[vId]) {
        distances[vId] = weight;
        bestEdgeToS[vId] = { u: nodeId, weight, edge };
        heapUpsert(vId, weight);
      }
    }
  };

  pushStep(1, "F ← Ø");

  S.push(startNodeId);
  distances[startNodeId] = 0;
  relaxFrontierFrom(startNodeId);
  pushStep(2, `S ← {${startNodeId}}`, startNodeId);

  // Need to connect (N-1) nodes to the tree
  while (S.length < graph.nodes.length) {
    pushStep(3, `F has ${mstEdges.length} edges (needs ${graph.nodes.length - 1}). S has ${S.length} nodes.`);

    if (queue.length === 0) {
      pushStep(3, "No more reachable edges to unvisited nodes.", null, null);
      break; // Graph might be disconnected
    }

    const minItem = queue[0];
    const v_sel = minItem.nodeId;
    const { u: u_sel, weight: minWeight, edge: minEdge } = bestEdgeToS[v_sel];

    pushStep(4, `Found min edge {${u_sel}, ${v_sel}} with weight ${minWeight}`, u_sel, v_sel, minEdge, {
      nodeIds: [v_sel],
      type: 'extract'
    });

    mstEdges.push({ source: u_sel, target: v_sel });
    parents[v_sel] = u_sel;
    pushStep(5, `F ← F ∪ {{${u_sel}, ${v_sel}}}`, u_sel, v_sel, minEdge);

    heapExtractMin();
    S.push(v_sel);
    relaxFrontierFrom(v_sel);
    pushStep(6, `S ← S ∪ {${v_sel}}`, u_sel, v_sel, minEdge);
  }

  pushStep(3, "F is a spanning tree (or max reachable). Done.");
  return steps;
};

// --- PRIM SOLVER (DETAILED - STEP-BY-STEP MIN-HEAP) ---
export const calculatePrimDetailedSteps = (graph: Graph, startNodeId: string): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];

  const distances: Record<string, number> = {};
  const parents: Record<string, string | null> = {};
  const visited: Record<string, boolean> = {};
  const queue: PriorityQueueItem[] = []; // Binary Min-Heap array
  const processedSet: string[] = []; // Set S
  const mstEdges: { source: string, target: string }[] = []; // Set F

  let stepCounter = 0;
  const pushStep = (
    line: number | number[],
    desc: string,
    u: string | null = null,
    v: string | null = null,
    edge: { source: string, target: string } | null = null,
    heapHighlights?: AlgorithmStep['heapHighlights']
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: { ...distances },
      parents: { ...parents },
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: {},
      mstEdges: [...mstEdges],
      queue: queue.map(i => ({ ...i })),
      stack: [],
      processedSet: [...processedSet],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: edge,
      heapHighlights: heapHighlights ? { nodeIds: [...heapHighlights.nodeIds], type: heapHighlights.type } : undefined
    });
  };

  // Bubble-up helper for ENQUEUE and DECREASE-KEY (multi-step animation)
  const bubbleUp = (
    startIdx: number,
    line: number,
    u: string | null,
    v: string | null,
    edge: { source: string, target: string } | null
  ) => {
    let idx = startIdx;
    if (idx === 0) {
      pushStep(
        line,
        `Min-Heap: ${queue[0].nodeId} (${queue[0].distance}) is at root, heap property holds`,
        u,
        v,
        edge,
        { nodeIds: [queue[0].nodeId], type: 'settled' }
      );
      return;
    }

    while (idx > 0) {
      const parentIdx = Math.floor((idx - 1) / 2);
      const currentItem = queue[idx];
      const parentItem = queue[parentIdx];

      if (currentItem.distance < parentItem.distance) {
        pushStep(
          line,
          `Min-Heap Bubble-Up: Compare ${currentItem.nodeId} (${currentItem.distance}) < parent ${parentItem.nodeId} (${parentItem.distance})`,
          u,
          v,
          edge,
          { nodeIds: [currentItem.nodeId, parentItem.nodeId], type: 'compare' }
        );

        queue[idx] = parentItem;
        queue[parentIdx] = currentItem;

        pushStep(
          line,
          `Min-Heap Bubble-Up: Swap ${currentItem.nodeId} (${currentItem.distance}) with parent ${parentItem.nodeId} (${parentItem.distance})`,
          u,
          v,
          edge,
          { nodeIds: [currentItem.nodeId, parentItem.nodeId], type: 'swap' }
        );

        idx = parentIdx;
      } else {
        pushStep(
          line,
          `Min-Heap Bubble-Up: ${currentItem.nodeId} (${currentItem.distance}) ≥ parent ${parentItem.nodeId} (${parentItem.distance}), heap property holds`,
          u,
          v,
          edge,
          { nodeIds: [currentItem.nodeId, parentItem.nodeId], type: 'settled' }
        );
        break;
      }
    }
  };

  // Sift-down helper for EXTRACT-MIN (multi-step animation)
  const siftDown = (startIdx: number, line: number, extractedNodeId: string) => {
    let idx = startIdx;
    while (true) {
      const leftIdx = 2 * idx + 1;
      const rightIdx = 2 * idx + 2;
      if (leftIdx >= queue.length) break;

      let smallestIdx = leftIdx;
      if (rightIdx < queue.length && queue[rightIdx].distance < queue[leftIdx].distance) {
        smallestIdx = rightIdx;
      }

      const currentItem = queue[idx];
      const childItem = queue[smallestIdx];

      if (childItem.distance < currentItem.distance) {
        pushStep(
          line,
          `Min-Heap Sift-Down: Compare ${currentItem.nodeId} (${currentItem.distance}) > child ${childItem.nodeId} (${childItem.distance})`,
          extractedNodeId,
          null,
          null,
          { nodeIds: [currentItem.nodeId, childItem.nodeId], type: 'compare' }
        );

        queue[idx] = childItem;
        queue[smallestIdx] = currentItem;

        pushStep(
          line,
          `Min-Heap Sift-Down: Swap ${currentItem.nodeId} (${currentItem.distance}) with child ${childItem.nodeId} (${childItem.distance})`,
          extractedNodeId,
          null,
          null,
          { nodeIds: [currentItem.nodeId, childItem.nodeId], type: 'swap' }
        );

        idx = smallestIdx;
      } else {
        pushStep(
          line,
          `Min-Heap Sift-Down: ${currentItem.nodeId} (${currentItem.distance}) ≤ child ${childItem.nodeId} (${childItem.distance}), heap property holds`,
          extractedNodeId,
          null,
          null,
          { nodeIds: [currentItem.nodeId, childItem.nodeId], type: 'settled' }
        );
        break;
      }
    }
  };

  graph.nodes.forEach(n => {
    if (n.id !== startNodeId) {
      distances[n.id] = Infinity;
      parents[n.id] = null;
      visited[n.id] = false;
    }
  });
  pushStep([1, 2], "Initialize all v ≠ s: d[v] = ∞, visited[v] = false");

  distances[startNodeId] = 0;
  parents[startNodeId] = null;
  visited[startNodeId] = true;
  pushStep(3, `Initialize start node ${startNodeId}: d[${startNodeId}] = 0, visited[${startNodeId}] = true`, startNodeId);

  pushStep(4, "Initialize empty Min-Heap Q ← Ø", startNodeId);

  queue.push({ nodeId: startNodeId, distance: 0 });
  pushStep(5, `Enqueue start node ${startNodeId} (key: 0) into Min-Heap Q`, startNodeId, null, null, {
    nodeIds: [startNodeId],
    type: 'insert'
  });

  while (queue.length > 0) {
    pushStep(6, "Check if Q is not empty");

    const minItem = queue[0];
    let u: PriorityQueueItem;

    if (queue.length === 1) {
      pushStep(7, `Extract-Min: Identify minimum at root ${minItem.nodeId} (Key: ${minItem.distance})`, minItem.nodeId, null, null, {
        nodeIds: [minItem.nodeId],
        type: 'extract'
      });
      u = queue.pop()!;
      processedSet.push(u.nodeId);
      if (parents[u.nodeId]) {
        mstEdges.push({ source: parents[u.nodeId]!, target: u.nodeId });
      }
      pushStep(
        7,
        parents[u.nodeId]
          ? `Extract-Min: Remove ${u.nodeId} (Key: ${u.distance}) and add edge {${parents[u.nodeId]}, ${u.nodeId}} to MST`
          : `Extract-Min: Remove ${u.nodeId} (Key: ${u.distance}) from Min-Heap`,
        u.nodeId
      );
    } else {
      pushStep(7, `Extract-Min: Identify minimum at root ${minItem.nodeId} (Key: ${minItem.distance})`, minItem.nodeId, null, null, {
        nodeIds: [minItem.nodeId],
        type: 'extract'
      });
      const lastItem = queue.pop()!;
      u = minItem;
      queue[0] = lastItem;
      processedSet.push(u.nodeId);
      if (parents[u.nodeId]) {
        mstEdges.push({ source: parents[u.nodeId]!, target: u.nodeId });
      }
      pushStep(
        7,
        parents[u.nodeId]
          ? `Extract-Min: Remove ${u.nodeId} (add {${parents[u.nodeId]}, ${u.nodeId}} to MST), move last leaf ${lastItem.nodeId} (${lastItem.distance}) to root`
          : `Extract-Min: Remove ${u.nodeId} (Key: ${u.distance}), move last leaf ${lastItem.nodeId} (${lastItem.distance}) to root`,
        u.nodeId,
        null,
        null,
        { nodeIds: [lastItem.nodeId], type: 'swap' }
      );
      siftDown(0, 7, u.nodeId);
    }

    // Undirected incident edges {u, v}
    const neighbors: { id: string, weight: number, edge: Edge }[] = [];
    graph.edges.forEach(e => {
      if (e.source === u.nodeId) {
        neighbors.push({ id: e.target, weight: e.weight, edge: e });
      } else if (e.target === u.nodeId) {
        neighbors.push({ id: e.source, weight: e.weight, edge: e });
      }
    });
    neighbors.sort((a, b) => a.id.localeCompare(b.id));

    for (const { id: vId, weight, edge } of neighbors) {
      pushStep(8, `Inspect neighbor ${vId} of ${u.nodeId} (Weight: ${weight})`, u.nodeId, vId, edge);

      if (!visited[vId]) {
        pushStep(9, `visited[${vId}] = false (${vId} has not been visited yet)`, u.nodeId, vId, edge);

        distances[vId] = weight;
        parents[vId] = u.nodeId;
        pushStep(10, `Set d[${vId}] = w({${u.nodeId}, ${vId}}) = ${weight}`, u.nodeId, vId, edge);

        visited[vId] = true;
        pushStep(11, `Mark ${vId} as visited: visited[${vId}] = true`, u.nodeId, vId, edge);

        queue.push({ nodeId: vId, distance: weight });
        pushStep(12, `Enqueue(${vId}, ${weight}, Q): Insert ${vId} at end of Min-Heap`, u.nodeId, vId, edge, {
          nodeIds: [vId],
          type: 'insert'
        });
        if (queue.length > 1) {
          bubbleUp(queue.length - 1, 12, u.nodeId, vId, edge);
        }
      } else {
        const qIdx = queue.findIndex(item => item.nodeId === vId);
        if (qIdx < 0) {
          pushStep(13, `visited[${vId}] = true, ${vId} ∉ Q (already in MST), skip`, u.nodeId, vId, edge);
        } else {
          const currentKey = distances[vId];
          pushStep(13, `${vId} ∈ Q: Check if w({${u.nodeId}, ${vId}}) (${weight}) < d[${vId}] (${currentKey})`, u.nodeId, vId, edge);

          if (weight < currentKey) {
            const oldKey = distances[vId];
            distances[vId] = weight;
            parents[vId] = u.nodeId;
            pushStep(14, `Found lighter edge! Update d[${vId}] = ${weight}`, u.nodeId, vId, edge);

            queue[qIdx].distance = weight;
            pushStep(
              15,
              `Decrease-Key(${vId}, ${weight}, Q): Update key of ${vId} from ${oldKey} to ${weight}`,
              u.nodeId,
              vId,
              edge,
              { nodeIds: [vId], type: 'update' }
            );
            bubbleUp(qIdx, 15, u.nodeId, vId, edge);
          }
        }
      }
    }
  }

  pushStep(6, "Queue is empty. Spanning Tree Complete.");
  return steps;
};

// --- PRIM SOLVER (DETAILED - EDGE-BASED MIN-HEAP) ---
export const calculatePrimEdgeBasedSteps = (graph: Graph, startNodeId: string): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];

  const distances: Record<string, number> = {};
  const parents: Record<string, string | null> = {};
  const visited: Record<string, boolean> = {};
  const queue: PriorityQueueItem[] = []; // Binary Min-Heap of edges
  const processedSet: string[] = []; // Set S
  const mstEdges: { source: string, target: string }[] = []; // Set F

  let stepCounter = 0;
  const pushStep = (
    line: number | number[],
    desc: string,
    u: string | null = null,
    v: string | null = null,
    edge: { source: string, target: string } | null = null,
    heapHighlights?: AlgorithmStep['heapHighlights']
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: { ...distances },
      parents: { ...parents },
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: {},
      mstEdges: [...mstEdges],
      queue: queue.map(i => ({ ...i, edge: i.edge ? { ...i.edge } : undefined })),
      stack: [],
      processedSet: [...processedSet],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: edge,
      heapHighlights: heapHighlights ? { nodeIds: [...heapHighlights.nodeIds], type: heapHighlights.type } : undefined
    });
  };

  const itemName = (item: PriorityQueueItem) => item.label || item.nodeId;

  // Bubble-up helper for ENQUEUE (multi-step animation)
  const bubbleUp = (
    startIdx: number,
    line: number,
    u: string | null,
    v: string | null,
    edge: { source: string, target: string } | null
  ) => {
    let idx = startIdx;
    if (idx === 0) {
      pushStep(
        line,
        `Min-Heap: ${itemName(queue[0])} (${queue[0].distance}) is at root, heap property holds`,
        u,
        v,
        edge,
        { nodeIds: [queue[0].nodeId], type: 'settled' }
      );
      return;
    }

    while (idx > 0) {
      const parentIdx = Math.floor((idx - 1) / 2);
      const currentItem = queue[idx];
      const parentItem = queue[parentIdx];

      if (currentItem.distance < parentItem.distance) {
        pushStep(
          line,
          `Min-Heap Bubble-Up: Compare ${itemName(currentItem)} (${currentItem.distance}) < parent ${itemName(parentItem)} (${parentItem.distance})`,
          u,
          v,
          edge,
          { nodeIds: [currentItem.nodeId, parentItem.nodeId], type: 'compare' }
        );

        queue[idx] = parentItem;
        queue[parentIdx] = currentItem;

        pushStep(
          line,
          `Min-Heap Bubble-Up: Swap ${itemName(currentItem)} (${currentItem.distance}) with parent ${itemName(parentItem)} (${parentItem.distance})`,
          u,
          v,
          edge,
          { nodeIds: [currentItem.nodeId, parentItem.nodeId], type: 'swap' }
        );

        idx = parentIdx;
      } else {
        pushStep(
          line,
          `Min-Heap Bubble-Up: ${itemName(currentItem)} (${currentItem.distance}) ≥ parent ${itemName(parentItem)} (${parentItem.distance}), heap property holds`,
          u,
          v,
          edge,
          { nodeIds: [currentItem.nodeId, parentItem.nodeId], type: 'settled' }
        );
        break;
      }
    }
  };

  // Sift-down helper for EXTRACT-MIN (multi-step animation)
  const siftDown = (
    startIdx: number,
    line: number,
    u: string | null,
    v: string | null,
    edge: { source: string, target: string } | null
  ) => {
    let idx = startIdx;
    while (true) {
      const leftIdx = 2 * idx + 1;
      const rightIdx = 2 * idx + 2;
      if (leftIdx >= queue.length) break;

      let smallestIdx = leftIdx;
      if (rightIdx < queue.length && queue[rightIdx].distance < queue[leftIdx].distance) {
        smallestIdx = rightIdx;
      }

      const currentItem = queue[idx];
      const childItem = queue[smallestIdx];

      if (childItem.distance < currentItem.distance) {
        pushStep(
          line,
          `Min-Heap Sift-Down: Compare ${itemName(currentItem)} (${currentItem.distance}) > child ${itemName(childItem)} (${childItem.distance})`,
          u,
          v,
          edge,
          { nodeIds: [currentItem.nodeId, childItem.nodeId], type: 'compare' }
        );

        queue[idx] = childItem;
        queue[smallestIdx] = currentItem;

        pushStep(
          line,
          `Min-Heap Sift-Down: Swap ${itemName(currentItem)} (${currentItem.distance}) with child ${itemName(childItem)} (${childItem.distance})`,
          u,
          v,
          edge,
          { nodeIds: [currentItem.nodeId, childItem.nodeId], type: 'swap' }
        );

        idx = smallestIdx;
      } else {
        pushStep(
          line,
          `Min-Heap Sift-Down: ${itemName(currentItem)} (${currentItem.distance}) ≤ child ${itemName(childItem)} (${childItem.distance}), heap property holds`,
          u,
          v,
          edge,
          { nodeIds: [currentItem.nodeId, childItem.nodeId], type: 'settled' }
        );
        break;
      }
    }
  };

  const getIncidentNeighbors = (nodeId: string) => {
    const neighbors: { id: string, weight: number, edge: Edge }[] = [];
    graph.edges.forEach(e => {
      if (e.source === nodeId) {
        neighbors.push({ id: e.target, weight: e.weight, edge: e });
      } else if (e.target === nodeId) {
        neighbors.push({ id: e.source, weight: e.weight, edge: e });
      }
    });
    neighbors.sort((a, b) => a.id.localeCompare(b.id));
    return neighbors;
  };

  // Lines 1 & 2: for each v ∈ V\{s} do visited[v] ← false
  graph.nodes.forEach(n => {
    distances[n.id] = Infinity;
    parents[n.id] = null;
    if (n.id !== startNodeId) {
      visited[n.id] = false;
    }
  });
  pushStep([1, 2], `Initialize all v ≠ ${startNodeId}: visited[v] = false`);

  // Line 3: visited[s] ← true; F ← Ø
  visited[startNodeId] = true;
  distances[startNodeId] = 0;
  processedSet.push(startNodeId);
  pushStep(3, `Initialize start node ${startNodeId}: visited[${startNodeId}] = true, F ← Ø`, startNodeId);

  // Line 4: Q ← Ø
  pushStep(4, "Initialize empty Min-Heap Q ← Ø", startNodeId);

  // Lines 5 & 6: for each {s, v} ∈ E do ENQUEUE({s, v}, w({s, v}), Q)
  const startNeighbors = getIncidentNeighbors(startNodeId);
  for (const { id: vId, weight, edge } of startNeighbors) {
    pushStep(5, `Inspect edge {${startNodeId}, ${vId}} (Weight: ${weight})`, startNodeId, vId, edge);

    const edgeKey = `${startNodeId}-${vId}`;
    const edgeLabel = `{${startNodeId},${vId}}`;
    queue.push({ nodeId: edgeKey, label: edgeLabel, distance: weight, edge: { source: startNodeId, target: vId } });
    pushStep(
      6,
      `Enqueue(${edgeLabel}, ${weight}, Q): Insert edge at end of Min-Heap`,
      startNodeId,
      vId,
      edge,
      { nodeIds: [edgeKey], type: 'insert' }
    );
    if (queue.length > 1) {
      bubbleUp(queue.length - 1, 6, startNodeId, vId, edge);
    }
  }

  // Line 7: while Q ≠ Ø do
  while (queue.length > 0) {
    pushStep(7, "Check if Q is not empty");

    // Line 8: {u, v} ← EXTRACT-MIN(Q)
    const minItem = queue[0];
    const uId = minItem.edge!.source;
    const vId = minItem.edge!.target;
    const extractedEdge = { source: uId, target: vId };
    const edgeLabel = itemName(minItem);

    if (queue.length === 1) {
      pushStep(
        8,
        `Extract-Min: Identify minimum edge ${edgeLabel} (Weight: ${minItem.distance}) at root`,
        uId,
        vId,
        extractedEdge,
        { nodeIds: [minItem.nodeId], type: 'extract' }
      );
      queue.pop();
      pushStep(8, `Extract-Min: Remove edge ${edgeLabel} (Weight: ${minItem.distance}) from Min-Heap`, uId, vId, extractedEdge);
    } else {
      pushStep(
        8,
        `Extract-Min: Identify minimum edge ${edgeLabel} (Weight: ${minItem.distance}) at root`,
        uId,
        vId,
        extractedEdge,
        { nodeIds: [minItem.nodeId], type: 'extract' }
      );
      const lastItem = queue.pop()!;
      queue[0] = lastItem;
      pushStep(
        8,
        `Extract-Min: Remove ${edgeLabel}, move last leaf ${itemName(lastItem)} (${lastItem.distance}) to root`,
        uId,
        vId,
        extractedEdge,
        { nodeIds: [lastItem.nodeId], type: 'swap' }
      );
      siftDown(0, 8, uId, vId, extractedEdge);
    }

    // Line 9: if visited[v] = false then
    if (!visited[vId]) {
      pushStep(9, `visited[${vId}] = false (${vId} not yet in MST)`, uId, vId, extractedEdge);

      // Line 10: F ← F ∪ {{u, v}}
      mstEdges.push({ source: uId, target: vId });
      parents[vId] = uId;
      distances[vId] = minItem.distance;
      pushStep(10, `Add edge {${uId}, ${vId}} to F`, uId, vId, extractedEdge);

      // Line 11: visited[v] ← true
      visited[vId] = true;
      processedSet.push(vId);
      pushStep(11, `Mark ${vId} as visited: visited[${vId}] = true`, vId, null, extractedEdge);

      // Lines 12-14: for each {v, x} ∈ E do if visited[x] = false then ENQUEUE({v, x}, w({v, x}), Q)
      const neighbors = getIncidentNeighbors(vId);
      for (const { id: xId, weight, edge } of neighbors) {
        pushStep(12, `Inspect edge {${vId}, ${xId}} (Weight: ${weight})`, vId, xId, edge);

        if (!visited[xId]) {
          pushStep(13, `visited[${xId}] = false (${xId} not yet in MST)`, vId, xId, edge);

          const nextKey = `${vId}-${xId}`;
          const nextLabel = `{${vId},${xId}}`;
          queue.push({ nodeId: nextKey, label: nextLabel, distance: weight, edge: { source: vId, target: xId } });
          pushStep(
            14,
            `Enqueue(${nextLabel}, ${weight}, Q): Insert edge at end of Min-Heap`,
            vId,
            xId,
            edge,
            { nodeIds: [nextKey], type: 'insert' }
          );
          if (queue.length > 1) {
            bubbleUp(queue.length - 1, 14, vId, xId, edge);
          }
        } else {
          pushStep(13, `visited[${xId}] = true (${xId} already in MST), skip`, vId, xId, edge);
        }
      }
    } else {
      pushStep(9, `visited[${vId}] = true (${vId} already in MST, skip stale edge {${uId}, ${vId}})`, uId, vId, extractedEdge);
    }
  }

  pushStep(7, "Queue is empty. Spanning Tree Complete.");
  return steps;
};

// --- KRUSKAL SOLVER ---
// --- KRUSKAL SOLVER ---
class UnionFind {
  parent: Record<string, string> = {};
  constructor(nodes: Node[]) {
    nodes.forEach(n => this.parent[n.id] = n.id);
  }
  find(i: string): string {
    if (this.parent[i] === i) return i;
    return this.find(this.parent[i]);
  }
  union(i: string, j: string) {
    const rootI = this.find(i);
    const rootJ = this.find(j);
    if (rootI !== rootJ) {
      // Simple union by setting parent (can optimize with rank, but not needed for small N)
      // Deterministic: set smaller char as parent
      if (rootI < rootJ) this.parent[rootJ] = rootI;
      else this.parent[rootI] = rootJ;
    }
  }
}

// --- KRUSKAL SOLVER (HIGH-LEVEL) ---
export const calculateKruskalSteps = (graph: Graph): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  const mstEdges: { source: string, target: string }[] = []; // Set F
  const uf = new UnionFind(graph.nodes);

  let stepCounter = 0;
  const pushStep = (line: number | number[], desc: string, u: string | null = null, v: string | null = null, edge: { source: string, target: string } | null = null) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {},
      parents: { ...uf.parent },
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: {},
      mstEdges: [...mstEdges],
      queue: [],
      stack: [],
      processedSet: [],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: edge
    });
  };

  // Line 1: Sort edges ascending by weight
  const sortedEdges = [...graph.edges].sort((a, b) => {
    if (a.weight !== b.weight) return a.weight - b.weight;
    if (a.source !== b.source) return a.source.localeCompare(b.source);
    return a.target.localeCompare(b.target);
  });
  pushStep(1, `Sort ${sortedEdges.length} edges ascending by weight`);

  // Line 2: F ← ∅
  pushStep(2, "Initialize F ← ∅");

  // Line 3: for i ← 1, ..., m do
  for (let i = 0; i < sortedEdges.length; i++) {
    const edge = sortedEdges[i];
    const u = edge.source;
    const v = edge.target;

    pushStep([3, 4], `e_${i + 1} = {${u}, ${v}} (Weight: ${edge.weight})`, u, v, edge);

    if (uf.find(u) !== uf.find(v)) {
      pushStep(5, `${u} and ${v} are in different connected components (ZHK) of (V, F)`, u, v, edge);

      mstEdges.push({ source: u, target: v });
      uf.union(u, v);
      pushStep(6, `Add edge {${u}, ${v}} to F`, u, v, edge);
    } else {
      pushStep(5, `${u} and ${v} are already in the same connected component (ZHK) → cycle, skip`, u, v, edge);
    }
  }

  pushStep(7, "return F (MST completed)");
  return steps;
};

// --- KRUSKAL SOLVER (DETAILED - UNION-FIND WITH TREES) ---
export const calculateKruskalTreeSteps = (graph: Graph): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  const mstEdges: { source: string, target: string }[] = []; // Set F
  const parent: Record<string, string> = {};
  const depth: Record<string, number> = {};

  let stepCounter = 0;
  const pushStep = (
    line: number | number[],
    desc: string,
    u: string | null = null,
    v: string | null = null,
    edge: { source: string, target: string } | null = null,
    ufHighlight?: AlgorithmStep['unionFindHighlight']
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {},
      parents: { ...parent },
      unionFindDepths: { ...depth },
      unionFindHighlight: ufHighlight
        ? {
            nodes: ufHighlight.nodes ? [...ufHighlight.nodes] : undefined,
            sets: ufHighlight.sets ? [...ufHighlight.sets] : undefined,
            pendingUnion: ufHighlight.pendingUnion ? { ...ufHighlight.pendingUnion } : undefined,
            type: ufHighlight.type,
          }
        : undefined,
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: {},
      mstEdges: [...mstEdges],
      queue: [],
      stack: [],
      processedSet: [],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: edge
    });
  };

  // Line 1: Sort edges ascending by weight
  const sortedEdges = [...graph.edges].sort((a, b) => {
    if (a.weight !== b.weight) return a.weight - b.weight;
    if (a.source !== b.source) return a.source.localeCompare(b.source);
    return a.target.localeCompare(b.target);
  });
  pushStep(1, `Sort ${sortedEdges.length} edges ascending by weight`);

  // Line 2 & 11-12: F ← ∅; INIT(V)
  pushStep(2, "Initialize F ← ∅ and call INIT(V)");
  const sortedNodes = [...graph.nodes].sort((a, b) => a.id.localeCompare(b.id));
  sortedNodes.forEach(n => {
    parent[n.id] = n.id;
    depth[n.id] = 0;
  });
  pushStep([11, 12], "INIT(V): For each v ∈ V, set parent[v] ← v and depth[v] ← 0");

  // Helper: FIND(x) walking parent pointers step-by-step
  const findWithSteps = (startX: string, u: string, v: string, edge: Edge, label: string): string => {
    let curr = startX;
    const path = [curr];
    pushStep(14, `FIND(${startX}): Start at ${curr}`, u, v, edge, { nodes: [...path], type: 'find' });

    while (parent[curr] !== curr) {
      const next = parent[curr];
      path.push(next);
      pushStep(15, `FIND(${startX}): Follow parent pointer ${curr} → ${next}`, u, v, edge, { nodes: [...path], type: 'find' });
      curr = next;
    }

    pushStep(16, `FIND(${startX}): Reached root ${label} = ${curr}`, u, v, edge, { nodes: [...path], type: 'find' });
    return curr;
  };

  // Main Loop
  for (let i = 0; i < sortedEdges.length; i++) {
    const edge = sortedEdges[i];
    const u = edge.source;
    const v = edge.target;

    pushStep([3, 4], `Inspect e_${i + 1} = {${u}, ${v}} (Weight: ${edge.weight})`, u, v, edge);

    pushStep(5, `Find roots of ${u} and ${v}: r₁ ← FIND(${u}), r₂ ← FIND(${v})`, u, v, edge, { nodes: [u, v], type: 'find' });
    const r1 = findWithSteps(u, u, v, edge, 'r₁');
    const r2 = findWithSteps(v, u, v, edge, 'r₂');

    if (r1 !== r2) {
      pushStep(6, `r₁ (${r1}) ≠ r₂ (${r2}) → different trees, add edge`, u, v, edge, { nodes: [r1, r2], type: 'different' });

      mstEdges.push({ source: u, target: v });
      pushStep(7, `F ← F ∪ {{${u}, ${v}}}`, u, v, edge, { nodes: [r1, r2], type: 'different' });

      pushStep(8, `Call UNION(${r1}, ${r2})`, u, v, edge, { nodes: [r1, r2], type: 'compare' });

      // UNION(r1, r2) with Union-by-Depth/Rank (Lemma 12.14)
      let childRoot = r1;
      let parentRoot = r2;
      if (depth[childRoot] > depth[parentRoot]) {
        pushStep(
          19,
          `UNION: depth[${childRoot}] (${depth[childRoot]}) > depth[${parentRoot}] (${depth[parentRoot]}) → swap r₁, r₂`,
          u,
          v,
          edge,
          { nodes: [childRoot, parentRoot], type: 'compare' }
        );
        [childRoot, parentRoot] = [parentRoot, childRoot];
      } else {
        pushStep(
          19,
          `UNION: depth[${childRoot}] (${depth[childRoot]}) ≤ depth[${parentRoot}] (${depth[parentRoot]}) → no swap needed`,
          u,
          v,
          edge,
          { nodes: [childRoot, parentRoot], type: 'compare' }
        );
      }

      parent[childRoot] = parentRoot;
      pushStep(20, `UNION: Set parent[${childRoot}] ← ${parentRoot}`, u, v, edge, { nodes: [childRoot, parentRoot], type: 'union' });

      if (depth[childRoot] === depth[parentRoot]) {
        depth[parentRoot] = depth[parentRoot] + 1;
        pushStep(
          21,
          `UNION: depth[${childRoot}] = depth[${parentRoot}] → update depth[${parentRoot}] ← ${depth[parentRoot]}`,
          u,
          v,
          edge,
          { nodes: [parentRoot], type: 'union' }
        );
      } else {
        pushStep(
          21,
          `UNION: depth[${childRoot}] (${depth[childRoot]}) < depth[${parentRoot}] (${depth[parentRoot]}) → depth[${parentRoot}] stays ${depth[parentRoot]}`,
          u,
          v,
          edge,
          { nodes: [parentRoot], type: 'union' }
        );
      }
    } else {
      pushStep(6, `r₁ == r₂ (${r1}) → same tree (cycle), skip`, u, v, edge, { nodes: [r1], type: 'same' });
    }
  }

  pushStep(9, "return F (MST completed)");
  return steps;
};

// --- KRUSKAL SOLVER (DETAILED - UNION-FIND WITH ARRAY S[·] & DOUBLY LINKED LISTS) ---
export const calculateKruskalArrayListsSteps = (graph: Graph): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  const mstEdges: { source: string, target: string }[] = []; // Set F
  const arrayS: Record<string, string> = {}; // S[v] -> "S1", "S2", ...
  const lists: Record<string, string[]> = {}; // L[S_k] -> ["A", "E", ...]
  const parents: Record<string, string> = {}; // Canonical root for compatibility

  const formatSetName = (s: string) => {
    const num = s.replace('S', '');
    const subscripts: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
    return 'S' + num.split('').map(ch => subscripts[ch] || ch).join('');
  };

  let stepCounter = 0;
  const pushStep = (
    line: number | number[],
    desc: string,
    u: string | null = null,
    v: string | null = null,
    edge: { source: string, target: string } | null = null,
    ufHighlight?: AlgorithmStep['unionFindHighlight']
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {},
      parents: { ...parents },
      unionFindArrayS: { ...arrayS },
      unionFindMembers: JSON.parse(JSON.stringify(lists)),
      unionFindHighlight: ufHighlight
        ? {
            nodes: ufHighlight.nodes ? [...ufHighlight.nodes] : undefined,
            sets: ufHighlight.sets ? [...ufHighlight.sets] : undefined,
            type: ufHighlight.type,
          }
        : undefined,
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: {},
      mstEdges: [...mstEdges],
      queue: [],
      stack: [],
      processedSet: [],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: edge
    });
  };

  // Line 1: Sort edges ascending by weight
  const sortedEdges = [...graph.edges].sort((a, b) => {
    if (a.weight !== b.weight) return a.weight - b.weight;
    if (a.source !== b.source) return a.source.localeCompare(b.source);
    return a.target.localeCompare(b.target);
  });
  pushStep(1, `Sort ${sortedEdges.length} edges ascending by weight`);

  // Line 2 & 11-12: F ← ∅; INIT(V)
  pushStep(2, "Initialize F ← ∅ and call INIT(V)");
  const sortedNodes = [...graph.nodes].sort((a, b) => a.id.localeCompare(b.id));
  sortedNodes.forEach((n, idx) => {
    const setId = `S${idx + 1}`;
    arrayS[n.id] = setId;
    lists[setId] = [n.id];
    parents[n.id] = n.id;
  });
  pushStep([11, 12], "INIT(V): Set S[vₖ] ← Sₖ and doubly linked list L[Sₖ] ← [vₖ] for all k = 1..n");

  // Main Loop
  for (let i = 0; i < sortedEdges.length; i++) {
    const edge = sortedEdges[i];
    const u = edge.source;
    const v = edge.target;

    pushStep([3, 4], `Inspect e_${i + 1} = {${u}, ${v}} (Weight: ${edge.weight})`, u, v, edge);

    // Line 5 & 14-15: S1 ← FIND(u); S2 ← FIND(v)
    const s1 = arrayS[u];
    const s2 = arrayS[v];
    const s1Fmt = formatSetName(s1);
    const s2Fmt = formatSetName(s2);

    pushStep([5, 15], `FIND(${u}) = S[${u}] = ${s1Fmt},  FIND(${v}) = S[${v}] = ${s2Fmt}`, u, v, edge, {
      nodes: [u, v],
      sets: s1 === s2 ? [s1] : [s1, s2],
      type: 'find'
    });

    if (s1 !== s2) {
      pushStep(6, `${s1Fmt} ≠ ${s2Fmt} → different sets, add edge`, u, v, edge, {
        nodes: [u, v],
        sets: [s1, s2],
        type: 'different'
      });

      mstEdges.push({ source: u, target: v });
      pushStep(7, `F ← F ∪ {{${u}, ${v}}}`, u, v, edge, {
        nodes: [u, v],
        sets: [s1, s2],
        type: 'different'
      });

      pushStep(8, `Call UNION(${s1Fmt}, ${s2Fmt})`, u, v, edge, {
        sets: [s1, s2],
        type: 'compare'
      });

      // Line 18: if |L[S1]| > |L[S2]| then swap S1, S2
      let smallSet = s1;
      let largeSet = s2;
      if (lists[smallSet].length > lists[largeSet].length) {
        pushStep(
          18,
          `UNION: |L[${formatSetName(smallSet)}]| (${lists[smallSet].length}) > |L[${formatSetName(largeSet)}]| (${lists[largeSet].length}) → swap so smaller list is updated`,
          u,
          v,
          edge,
          { sets: [smallSet, largeSet], type: 'compare' }
        );
        [smallSet, largeSet] = [largeSet, smallSet];
      } else {
        pushStep(
          18,
          `UNION: |L[${formatSetName(smallSet)}]| (${lists[smallSet].length}) ≤ |L[${formatSetName(largeSet)}]| (${lists[largeSet].length}) → merge ${formatSetName(smallSet)} into ${formatSetName(largeSet)}`,
          u,
          v,
          edge,
          { sets: [smallSet, largeSet], type: 'compare' }
        );
      }

      const smallFmt = formatSetName(smallSet);
      const largeFmt = formatSetName(largeSet);
      const targetRep = lists[largeSet][0];

      // Line 19: for each x ∈ L[S1] do S[x] ← S2
      const movingNodes = [...lists[smallSet]];
      for (const x of movingNodes) {
        arrayS[x] = largeSet;
        parents[x] = targetRep;
        pushStep(
          19,
          `UNION: Update array S[${x}] ← ${largeFmt}`,
          u,
          v,
          edge,
          { nodes: [x], sets: [smallSet, largeSet], type: 'update' }
        );
      }

      // Line 20: Append L[S1] to the end of L[S2] in O(1)
      lists[largeSet] = [...lists[largeSet], ...movingNodes];
      delete lists[smallSet];
      pushStep(
        20,
        `UNION: Append list L[${smallFmt}] to end of L[${largeFmt}] (O(1) via tail pointer)`,
        u,
        v,
        edge,
        { nodes: movingNodes, sets: [largeSet], type: 'union' }
      );
    } else {
      pushStep(6, `${s1Fmt} == ${s2Fmt} → same set (cycle), skip`, u, v, edge, {
        nodes: [u, v],
        sets: [s1],
        type: 'same'
      });
    }
  }

  pushStep(9, "return F (MST completed)");
  return steps;
};

// --- TARJAN SOLVER (Articulation Points) ---
export const calculateTarjanSteps = (graph: Graph, startNodeId: string): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  const visited: string[] = [];
  const parents: Record<string, string | null> = {};
  const discoveryTimes: Record<string, number> = {};
  const lowLinks: Record<string, number> = {};

  const articulationPoints: Set<string> = new Set();
  const foundBridges: { source: string, target: string }[] = [];
  const edgeClassifications: Record<string, EdgeType> = {}; // Reuse EdgeType for BACK edges (optional visualization)

  let time = 0;
  let stepCounter = 0;

  // Helper to push steps
  const pushStep = (
    line: number,
    desc: string,
    u: string | null = null,
    v: string | null = null,
    edge: { source: string, target: string } | null = null
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {}, // Not used
      parents: { ...parents },
      discoveryTimes: { ...discoveryTimes },
      finishTimes: {}, // Not used
      edgeClassifications: { ...edgeClassifications },
      mstEdges: [],
      queue: [],
      stack: [],
      processedSet: [...visited],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: edge,
      lowLinks: { ...lowLinks },
      articulationPoints: Array.from(articulationPoints),
      bridges: [...foundBridges]
    });
  };

  // Init
  graph.nodes.forEach(n => {
    parents[n.id] = null;
    // lowLinks and discoveryTimes technically undefined initially
  });

  const dfsAP = (u: string, p: string | null) => {
    let children = 0;
    time++;
    discoveryTimes[u] = time;
    lowLinks[u] = time;
    visited.push(u);

    pushStep(2, `dfs[${u}] = low[${u}] = ${time}`, u);
    pushStep(3, `time++ (time is now ${time + 1})`, u);

    // Get neighbors sorted
    const neighbors: { id: string, edge: Edge }[] = [];
    graph.edges.forEach(e => {
      if (e.source === u) neighbors.push({ id: e.target, edge: e });
      else if (e.target === u) neighbors.push({ id: e.source, edge: e });
    });
    neighbors.sort((a, b) => a.id.localeCompare(b.id));

    pushStep(4, `Examine neighbors of ${u}`, u);
    for (const { id: v } of neighbors) {
      pushStep(4, `Check neighbor ${v}`, u, v, { source: u, target: v });

      if (v === p) {
        pushStep(5, `Neighbor ${v} is parent. Continue.`, u, v, { source: u, target: v });
        continue;
      }

      if (visited.includes(v)) {
        pushStep(6, `${v} is already visited (Back Edge)`, u, v, { source: u, target: v });

        const currentLow = lowLinks[u];
        const discV = discoveryTimes[v];

        if (discV < currentLow) {
          lowLinks[u] = discV;
          pushStep(7, `Update low[${u}] = min(${currentLow}, dfs[${v}]:${discV}) = ${discV}`, u, v, { source: u, target: v });
        } else {
          pushStep(7, `low[${u}]:${currentLow} <= dfs[${v}]:${discV}. No change.`, u, v, { source: u, target: v });
        }

        // Visualize back edge?
        edgeClassifications[`${u}-${v}`] = EdgeType.BACK;
      } else {
        pushStep(8, `${v} is not visited. Recurse.`, u, v, { source: u, target: v });
        children++;
        parents[v] = u;

        pushStep(9, `Call TARJAN(${v}, ${u})`, u, v, { source: u, target: v });
        dfsAP(v, u);
        pushStep(9, `Returned to ${u} from ${v}`, u, v, { source: u, target: v });

        // Update Low
        const currentLow = lowLinks[u];
        const childLow = lowLinks[v];

        // Silent AP/Bridge Detection for Visualization
        if (lowLinks[v] > discoveryTimes[u]) {
          foundBridges.push({ source: u, target: v });
        }
        if (p !== null && lowLinks[v] >= discoveryTimes[u]) {
          articulationPoints.add(u);
        }

        if (childLow < currentLow) {
          lowLinks[u] = childLow;
          pushStep(10, `Update low[${u}] = min(${currentLow}, low[${v}]:${childLow}) = ${childLow}`, u, v, { source: u, target: v });
        } else {
          pushStep(10, `low[${u}]:${currentLow} <= low[${v}]:${childLow}. No change.`, u, v, { source: u, target: v });
        }
      }
    }

    // Root check (Silent)
    if (p === null && children > 1) {
      articulationPoints.add(u);
    }
  };

  pushStep(1, "Start TARJAN on start node");
  // Assuming graph is connected or we just run on start component
  dfsAP(startNodeId, null);

  pushStep(1, "Algorithm Complete. Articulation Points found: " + Array.from(articulationPoints).join(", "));
  return steps;
};

// --- FIXED GRAPH GENERATOR FOR TARJAN ---
export const generateTarjanGraph = (width: number, height: number): Graph => {
  const nodes: Node[] = [];



  // Layout: 12 nodes, fixed placement.
  // Structure:
  // Ring A-B-C-D (Left)
  // connection D-E
  // Ring E-F-G-H (Middle)
  // connection H-I
  // Triangle I-J-K (Right)
  // L hanging off K

  // Refined Layout coordinates - Spaced evenly to fill canvas
  const layout = [
    // Left Group (Cluster 1)
    { id: 'A', x: 0.10, y: 0.20 },
    { id: 'B', x: 0.10, y: 0.80 },
    { id: 'C', x: 0.25, y: 0.60 },
    { id: 'D', x: 0.35, y: 0.30 }, // Bridge source

    // Middle Group (Cluster 2)
    { id: 'E', x: 0.45, y: 0.50 }, // Bridge dest from D
    { id: 'F', x: 0.50, y: 0.20 },
    { id: 'G', x: 0.50, y: 0.72 },
    { id: 'H', x: 0.60, y: 0.45 }, // Bridge source to I

    // Right Group (Cluster 3)
    { id: 'I', x: 0.70, y: 0.50 }, // Bridge dest from H
    { id: 'J', x: 0.80, y: 0.23 },
    { id: 'K', x: 0.80, y: 0.73 },
    { id: 'L', x: 0.90, y: 0.50 }  // Leaf
  ];

  layout.forEach(pos => {
    nodes.push({
      id: pos.id,
      label: pos.id,
      x: pos.x * width,
      y: pos.y * height
    });
  });

  // --- Randomized Edge Generation ---

  // Define all physically "reasonable" edges that adhere to constraints
  const allowedEdges = [
    // Cluster 1 (Left) Allowed
    ['A', 'B'], ['B', 'C'], ['C', 'D'], ['C', 'E'], ['D', 'A'], ['A', 'C'],
    // Bridge Left-Mid (Strict to keep D as AP)
    ['D', 'E'],
    // Cluster 2 (Mid) Allowed
    ['E', 'F'], ['E', 'G'], ['E', 'H'],
    ['F', 'H'], ['G', 'H'], ['F', 'J'],
    // Bridge Mid-Right (Strict to keep H-I link)
    ['H', 'I'],
    // Cluster 3 (Right) Allowed
    ['I', 'J'], ['I', 'K'],
    ['J', 'L'], ['K', 'L'],
    ['I', 'L'], ['G', 'K'], ['B', 'G']// Extra chord
  ];

  let bestEdges: Edge[] = [];
  let connected = false;
  let attempt = 0;

  // Helper BFS for connectivity
  const checkConnected = (testEdges: Edge[]) => {
    if (testEdges.length < nodes.length - 1) return false; // Optimization
    const adj: Record<string, string[]> = {};
    nodes.forEach(n => adj[n.id] = []);
    testEdges.forEach(e => {
      adj[e.source].push(e.target);
      adj[e.target].push(e.source);
    });

    const q = [nodes[0].id];
    const visited = new Set<string>([nodes[0].id]);
    let head = 0;
    while (head < q.length) {
      const u = q[head++];
      for (const v of adj[u]) {
        if (!visited.has(v)) {
          visited.add(v);
          q.push(v);
        }
      }
    }
    return visited.size === nodes.length;
  };

  while (!connected && attempt < 100) {
    attempt++;
    const currentEdges: Edge[] = [];

    // Randomly select from allowed edges
    // Use higher probability to ensure connectivity is likely
    allowedEdges.forEach(pair => {
      if (Math.random() > 0.35) { // 65% chance to keep edge
        currentEdges.push({ source: pair[0], target: pair[1], weight: 1 });
      }
    });

    if (checkConnected(currentEdges)) {
      bestEdges = currentEdges;
      connected = true;
    }
  }

  // Fallback: Use all allowed edges if random generation fails
  if (!connected) {
    bestEdges = [];
    allowedEdges.forEach(pair => {
      bestEdges.push({ source: pair[0], target: pair[1], weight: 1 });
    });
  }

  return {
    nodes,
    edges: bestEdges,
    isDirected: false,
    hasUniqueWeights: false
  };
};

// --- EULERIAN GRAPH GENERATOR ---
// --- EULERIAN GRAPH GENERATOR ---
export const generateEulerianGraph = (width: number, height: number): Graph => {
  // 1. Start with Tarjan's layout (User Request)
  const baseNodes = generateTarjanGraph(width, height).nodes;
  let validGraph: Graph | null = null;

  // Strategy:
  // 1. Create a Restricted Graph using Allowed Edges
  // 2. Goal: Exactly 2 nodes with Degree 4, rest Degree 2 (4-path construction).
  // 3. Fallback: Hamiltonian Cycle (Degree 2 for all).

  // RESTRICTED ALLOWED EDGES
  const ALLOWED_EDGES_LIST = [
    "AB", "AC", "AD", "AF", "BC", "BG", "CE", "CD", "DF", "DE", "DH",
    "EF", "EH", "EG", "EK", "FJ", "FH", "FL", "GH", "GI", "GK", "GL", "HJ", "IJ",
    "IL", "IK", "JL", "JK", "KL"
  ];

  // Helper to check if edge is allowed
  const isEdgeAllowed = (u: string, v: string) => {
    const k1 = u + v;
    const k2 = v + u;
    return ALLOWED_EDGES_LIST.includes(k1) || ALLOWED_EDGES_LIST.includes(k2);
  };

  let outerAttempts = 0;

  while (!validGraph && outerAttempts < 30) {
    outerAttempts++;
    let attempts = 0;
    let candidateGraph: Graph | null = null;

    while (!candidateGraph && attempts < 100) {
      attempts++;

      // 1. Pick two "Hub" nodes u, v
      const p1Index = Math.floor(Math.random() * baseNodes.length);
      let p2Index = Math.floor(Math.random() * baseNodes.length);
      while (p1Index === p2Index) p2Index = Math.floor(Math.random() * baseNodes.length);

      const u = baseNodes[p1Index];
      const v = baseNodes[p2Index];

      // 2. Identify remaining 10 internal nodes
      const internalNodes = baseNodes.filter(n => n.id !== u.id && n.id !== v.id);

      // Shuffle internals for randomness
      for (let i = internalNodes.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [internalNodes[i], internalNodes[j]] = [internalNodes[j], internalNodes[i]];
      }

      // 3. Partition into 3 or 4 buckets depending on direct edge viability
      const canDirect = isEdgeAllowed(u.id, v.id);
      const paths: Node[][] = [];

      // Randomize Strategy: Prefer direct edge if possible to mix it up, but sometimes force 4 internal
      if (canDirect && Math.random() > 0.3) {
        // Case A: 1 Direct Path, 3 Internal Paths
        paths.push([]); // Empty bucket signifies Direct Edge

        // Split 10 nodes into 3 buckets
        // Random cuts
        const i = Math.floor(Math.random() * (internalNodes.length - 2)) + 1;
        const j = Math.floor(Math.random() * (internalNodes.length - 1 - i)) + i + 1;

        paths.push(internalNodes.slice(0, i));
        paths.push(internalNodes.slice(i, j));
        paths.push(internalNodes.slice(j));
      } else {
        // Case B: 4 Internal Paths
        const i = Math.floor(Math.random() * (internalNodes.length - 3)) + 1;
        const j = Math.floor(Math.random() * (internalNodes.length - 2 - i)) + i + 1;
        const k = Math.floor(Math.random() * (internalNodes.length - 1 - j)) + j + 1;

        paths.push(internalNodes.slice(0, i));
        paths.push(internalNodes.slice(i, j));
        paths.push(internalNodes.slice(j, k));
        paths.push(internalNodes.slice(k));
      }

      // 4. Try to form valid paths using ONLY allowed edges
      let validTopology = true;
      const tempEdges: Edge[] = [];
      const usedPairs = new Set<string>();

      const findValidPath = (start: string, end: string, nodes: Node[]): Node[] | null => {
        if (nodes.length === 0) {
          return isEdgeAllowed(start, end) ? [] : null;
        }

        // Try each node as next step
        for (let i = 0; i < nodes.length; i++) {
          const next = nodes[i];
          if (isEdgeAllowed(start, next.id)) {
            const remaining = [...nodes];
            remaining.splice(i, 1);
            const subPath = findValidPath(next.id, end, remaining);
            if (subPath) return [next, ...subPath];
          }
        }
        return null; // No path found
      };

      for (const pathNodes of paths) {
        if (pathNodes.length === 0) {
          // Direct
          const key = u.id < v.id ? `${u.id}-${v.id}` : `${v.id}-${u.id}`;
          if (usedPairs.has(key)) { validTopology = false; break; }
          tempEdges.push({ source: u.id, target: v.id, weight: 1 });
          usedPairs.add(key);
          continue;
        }

        // Find path u -> [nodes] -> v
        const validSeq = findValidPath(u.id, v.id, pathNodes);

        if (!validSeq) {
          validTopology = false;
          break;
        }

        // Add edges
        let prev = u;
        for (const curr of validSeq) {
          const key = prev.id < curr.id ? `${prev.id}-${curr.id}` : `${curr.id}-${prev.id}`;
          if (usedPairs.has(key)) { validTopology = false; break; }
          tempEdges.push({ source: prev.id, target: curr.id, weight: 1 });
          usedPairs.add(key);
          prev = curr;
        }
        // Final link to v
        const last = validSeq[validSeq.length - 1]; // Guaranteed non-empty here
        const key = last.id < v.id ? `${last.id}-${v.id}` : `${v.id}-${last.id}`;
        if (usedPairs.has(key)) { validTopology = false; break; }
        tempEdges.push({ source: last.id, target: v.id, weight: 1 });
        usedPairs.add(key);
      }

      if (validTopology) {
        candidateGraph = {
          nodes: baseNodes,
          edges: tempEdges,
          isDirected: false,
          hasUniqueWeights: false
        };
      }
    }

    // Fallback: If 4-path construction failed
    if (!candidateGraph) {
      // Try to find a simple Hamiltonian Cycle
      let fallbackAttempts = 0;
      while (!candidateGraph && fallbackAttempts < 200) {
        fallbackAttempts++;
        const nodes = [...baseNodes];
        // Shuffle
        for (let i = nodes.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [nodes[i], nodes[j]] = [nodes[j], nodes[i]];
        }

        const cycleEdges: Edge[] = [];
        let isCycle = true;

        // Try to connect i -> i+1
        for (let i = 0; i < nodes.length; i++) {
          const u = nodes[i];
          const v = nodes[(i + 1) % nodes.length]; // Wrap around for cycle
          if (isEdgeAllowed(u.id, v.id)) {
            cycleEdges.push({ source: u.id, target: v.id, weight: 1 });
          } else {
            isCycle = false;
            break;
          }
        }

        if (isCycle) {
          candidateGraph = {
            nodes: baseNodes,
            edges: cycleEdges,
            isDirected: false,
            hasUniqueWeights: false
          };
        }
      }
    }

    // Check Constraint: NO DEGREE 1 NODES
    if (candidateGraph) {
      const degrees: Record<string, number> = {};
      baseNodes.forEach(n => degrees[n.id] = 0);
      candidateGraph.edges.forEach(e => {
        degrees[e.source] = (degrees[e.source] || 0) + 1;
        degrees[e.target] = (degrees[e.target] || 0) + 1;
      });

      const hasDegreeOne = Object.values(degrees).some(d => d === 1);

      // Connectivity Check (BFS)
      const adj: Record<string, string[]> = {};
      baseNodes.forEach(n => adj[n.id] = []);
      candidateGraph.edges.forEach(e => {
        adj[e.source].push(e.target);
        adj[e.target].push(e.source);
      });

      const startNode = baseNodes.find(n => (degrees[n.id] || 0) > 0);
      let connectedCount = 0;

      if (startNode) {
        const q = [startNode.id];
        const visited = new Set([startNode.id]);
        let head = 0;
        while (head < q.length) {
          const curr = q[head++];
          for (const nbr of adj[curr]) {
            if (!visited.has(nbr)) {
              visited.add(nbr);
              q.push(nbr);
            }
          }
        }
        connectedCount = visited.size;
      }

      const activeNodes = Object.values(degrees).filter(d => d > 0).length;

      if (!hasDegreeOne && connectedCount === activeNodes && activeNodes >= 3) {
        validGraph = candidateGraph;
      } else {
        validGraph = null;
      }
    }
  }

  return validGraph || generateTarjanGraph(width, height);
};

// --- EULER SOLVER ---
export const calculateEulerSteps = (graph: Graph, startNodeId: string): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];

  // Working Copy of Edges (to track removal)
  // We need to handle undirected edges. We'll store them as string keys "min-max"
  const availableEdges = new Set<string>();
  const edgeObjMap: Record<string, Edge> = {}; // To retrieve the actual edge object for highlighting

  // Track direction of traversal for arrows: "source-target" string
  const traversedDirectionalEdges = new Set<string>();

  const getEdgeKey = (u: string, v: string) => u < v ? `${u}-${v}` : `${v}-${u}`;

  graph.edges.forEach(e => {
    const key = getEdgeKey(e.source, e.target);
    availableEdges.add(key);
    edgeObjMap[key] = e;
  });

  let stepCounter = 0;
  const pushStep = (
    line: number,
    desc: string,
    tour: string[],
    subTour: string[] | null = null,
    u: string | null = null, // Current Node focused
    v: string | null = null, // Neighbor focused
    activeEdgeKey: string | null = null
  ) => {

    // Convert traversed set to classifications
    const classifications: Record<string, EdgeType> = {};
    traversedDirectionalEdges.forEach(k => {
      classifications[k] = EdgeType.TREE; // Value doesn't matter, just truthy
    });

    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {},
      parents: {},
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: classifications,
      mstEdges: [],
      queue: [],
      stack: [],
      processedSet: [],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: activeEdgeKey ? edgeObjMap[activeEdgeKey] : null,

      eulerTour: [...tour],
      eulerSubTour: subTour ? [...subTour] : undefined,
    });
  };

  // Helper to sync removed edges to step state (implicitly handled by the logic below? 
  // No, the step object is a snapshot. We need to pass the state.)
  // Actually the visualizer needs to know which edges are "removed".
  // Let's use `edgeClassifications` with a special type "BACK" (or a new type) to mean "Removed/Traversed".
  // Since we can't change enum easily without updating everything, let's use `EdgeType.TREE` for "In Tour" and `EdgeType.CROSS` for removed?
  // Use `processedSet` for something?
  // Let's stick to: The step contains the Tour. The GraphCanvas should probably render the Tour specially.
  // But wait, the GraphCanvas renders `graph.edges`. Steps usually highlight things.
  // If we want edges to "disappear", we might need a custom renderer or just highlight them as "Used".
  // Let's decide: "Used" edges will be highlighted in the Tour color. "Available" edges are neutral.

  // Actually, better: Pass `traversedEdgeKeys` in `edgeClassifications`?
  // Let's just track the tour in `eulerTour`. The Visualizer can draw the tour.
  // But we also need to know which edges are still available for traversal in the *Input Graph*.
  // `availableEdges` set tracks this in logic. We can pass `availableEdges` in a custom field? 
  // Or just rely on the fact that if an edge is in `eulerTour` or `eulerSubTour`, it is used.
  // But `eulerTour` is a list of nodes. Multigraphs issue? The graphUtils doesn't support multigraphs well.
  // Unique edges only. So `u-v` in tour means that edge is used.
  // Wait, if we traverse `u-v` then later `v-u`, is that allowed in simple graph? No, simple graph edges used once.

  // So: List of nodes in Tour implies edges.
  // We will assume that strictly sequential pairs in `eulerTour` represent the used edges.

  // Start Algorithm
  let W: string[] = [];

  // Line 1: W <- RANDOMTOUR(v_start)
  // We need to run RandomTour first time.
  pushStep(1, `Start Euler Tour from ${startNodeId}`, W, null, startNodeId);

  // Define RandomTour function capable of recording steps
  const randomTour = (uStart: string, isMain: boolean): string[] => {
    const W_temp: string[] = [uStart];
    let u = uStart;

    // Initial Step of RT
    pushStep(isMain ? 1 : 5, `Starting Random Tour from ${u}`, W, isMain ? null : W_temp, u);
    if (!isMain) pushStep(11, `W' initialized with {${u}}`, W, W_temp, u);

    while (true) {
      // Find neighbors in AVAILABLE edges
      const neighbors: string[] = [];
      graph.edges.forEach(e => {
        const key = getEdgeKey(e.source, e.target);
        if (availableEdges.has(key)) {
          if (e.source === u) neighbors.push(e.target);
          else if (e.target === u) neighbors.push(e.source);
        }
      });

      // Use consistent sorting for reproducibility (or user preference?)
      // Random as per pseudocode "beliebig", but we can just pick random.
      // Let's sort then random pick to be safe? Or just random.
      // Pseudocode says "Wähle ... beliebig".

      if (neighbors.length === 0) {
        pushStep(isMain ? 1 : 12, `Node ${u} has no unused edges. Tour stuck/done.`, isMain ? W_temp : W, isMain ? null : W_temp, u);
        break;
      }

      const v = neighbors[Math.floor(Math.random() * neighbors.length)];
      const key = getEdgeKey(u, v);

      pushStep(isMain ? 1 : 13, `Chose neighbor ${v} from ${neighbors.length} options`, isMain ? W_temp : W, isMain ? null : W_temp, u, v, key);

      availableEdges.delete(key);
      W_temp.push(v);

      pushStep(isMain ? 1 : 14, `Add ${v} to ${isMain ? "W" : "W'"}`, isMain ? W_temp : W, isMain ? null : W_temp, u, v, key);

      traversedDirectionalEdges.add(`${u}-${v}`); // Record specific direction for visualizer

      pushStep(isMain ? 1 : 15, `Remove edge {${u}, ${v}} from G`, isMain ? W_temp : W, isMain ? null : W_temp, u, v, key); // Highlight removal

      u = v;
      pushStep(isMain ? 1 : 16, `Advance to ${u}`, isMain ? W_temp : W, isMain ? null : W_temp, u);
    }

    pushStep(isMain ? 1 : 17, `Return tour of length ${W_temp.length - 1}`, isMain ? W_temp : W, isMain ? null : W_temp, u);
    return W_temp;
  };

  // Run initial Random Tour
  W = randomTour(startNodeId, true);
  pushStep(1, `Initial Tour W: ${W.join("->")}`, W);

  // Line 2: v_slow = start of W
  let vSlowIndex = 0;

  // Line 3: While v_slow not last
  while (vSlowIndex < W.length) { // Actually iterate all, but last one has no exit usually if even degree... wait.
    // In Eulerian path end might have degree 0 remaining.
    const vSlow = W[vSlowIndex];
    pushStep(2, `v_slow points to ${vSlow} (Index ${vSlowIndex})`, W, null, vSlow);
    pushStep(3, "Check if v_slow is not last node in W", W, null, vSlow);

    // More robust:
    const degreeCurrent = graph.edges.filter(e => {
      const key = getEdgeKey(e.source, e.target);
      return availableEdges.has(key) && (e.source === vSlow || e.target === vSlow);
    }).length;

    pushStep(4, `Check degree of ${vSlow} in remaining G: ${degreeCurrent}`, W, null, vSlow);

    if (degreeCurrent > 0) {
      // Line 5: W' = RandomTour(v_slow)
      pushStep(5, `Found unused edges at ${vSlow}! Starting sub-tour W'`, W, null, vSlow);
      const subTour = randomTour(vSlow, false);

      // Line 6: Merge
      // W = W[0...i] + W' (minus first char redundant? No tour is u->v->u. W' is u->...->u)
      // W' starts with vSlow. W has vSlow at vSlowIndex.
      // We replace W[vSlowIndex] with W'. 
      // W = [...pre, ...W', ...post]
      // But W' includes vSlow at start AND end.
      // W structure: A -> B -> C. vSlow=B. W'=B->D->B.
      // Result: A -> B -> D -> B -> C.
      // So we insert W'.slice(1) after vSlowIndex? Or insert W'.slice(0, -1) at vSlowIndex?
      // Let's splice.
      // Remove vSlow at vSlowIndex, insert components of W'.
      // Actually W' is [B, D, B].
      // We want A, B, D, B, C.
      // So we keep vSlowIndex as B (Start of W'), insert D, B (rest of W') after it.
      // W.splice(vSlowIndex + 1, 0, ...subTour.slice(1));

      pushStep(6, `Merge W' into W at index ${vSlowIndex}`, W, subTour, vSlow);
      W.splice(vSlowIndex + 1, 0, ...subTour.slice(1));
      pushStep(6, `New W: ${W.join("->")}`, W, null, vSlow);
    }

    // Line 7: Next node
    vSlowIndex++;
    if (vSlowIndex < W.length) {
      pushStep(7, `Advance v_slow to next node`, W, null, W[vSlowIndex]);
    }
  }

  pushStep(8, "Algorithm Complete. Eulerian Circuit Found.", W);
  return steps;
};

// --- EULER A&D SOLVER ---
export const calculateEulerADSteps = (graph: Graph, startNodeId: string): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];

  const availableEdges = new Set<string>();
  const edgeObjMap: Record<string, Edge> = {};
  const traversedDirectionalEdges = new Set<string>();

  const getEdgeKey = (u: string, v: string) => u < v ? `${u}-${v}` : `${v}-${u}`;

  graph.edges.forEach(e => {
    const key = getEdgeKey(e.source, e.target);
    availableEdges.add(key);
    edgeObjMap[key] = e;
  });

  let stepCounter = 0;
  let turtleNodeId: string | null = startNodeId;
  let turtleIndex: number = 0;
  let rabbitNodeId: string | null = null;

  const pushStep = (
    line: number,
    desc: string,
    tour: string[],
    subTour: string[] | null = null,
    u: string | null = null,
    v: string | null = null,
    activeEdgeKey: string | null = null
  ) => {
    const classifications: Record<string, EdgeType> = {};
    traversedDirectionalEdges.forEach(k => {
      classifications[k] = EdgeType.TREE;
    });

    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {},
      parents: {},
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: classifications,
      mstEdges: [],
      queue: [],
      stack: [],
      processedSet: [],
      currentNodeId: u,
      currentNeighborId: v,
      activeEdge: activeEdgeKey ? edgeObjMap[activeEdgeKey] : null,
      eulerTour: [...tour],
      eulerSubTour: subTour ? [...subTour] : undefined,
      eulerTurtleNodeId: turtleNodeId,
      eulerTurtleIndex: turtleIndex,
      eulerRabbitNodeId: rabbitNodeId,
    });
  };

  let W: string[] = [startNodeId];

  pushStep(1, `Start EULERZYKLUS(${startNodeId})`, W, null, startNodeId);
  rabbitNodeId = startNodeId;
  pushStep(2, `Call FINDEZYKLUS(${startNodeId}) to find initial cycle W`, W, null, startNodeId);

  const findeZyklus = (uStart: string, isMain: boolean): string[] => {
    const W_temp: string[] = [uStart];
    let u = uStart;
    let l = 0;
    rabbitNodeId = uStart;

    pushStep(9, `FINDEZYKLUS(${uStart})`, isMain ? W_temp : W, isMain ? null : W_temp, u);
    pushStep(10, `Initialize ℓ ← 0 (v₀ = ${uStart})`, isMain ? W_temp : W, isMain ? null : W_temp, u);

    while (true) {
      pushStep(11, `Repeat: check incident edges of v_${l} = ${u}`, isMain ? W_temp : W, isMain ? null : W_temp, u);

      const neighbors: string[] = [];
      graph.edges.forEach(e => {
        const key = getEdgeKey(e.source, e.target);
        if (availableEdges.has(key)) {
          if (e.source === u) neighbors.push(e.target);
          else if (e.target === u) neighbors.push(e.source);
        }
      });

      if (neighbors.length === 0) {
        pushStep(12, `No incident edge for v_${l} = ${u} in E`, isMain ? W_temp : W, isMain ? null : W_temp, u);
        pushStep(16, `Return cycle (${W_temp.join(", ")})`, isMain ? W_temp : W, isMain ? null : W_temp, u);
        break;
      }

      const v = neighbors[Math.floor(Math.random() * neighbors.length)];
      const key = getEdgeKey(u, v);

      pushStep(12, `Found incident edge e = {${u}, ${v}} in E`, isMain ? W_temp : W, isMain ? null : W_temp, u, v, key);

      W_temp.push(v);
      pushStep(13, `v_${l + 1} ← ${v} (Add ${v} to ${isMain ? "W" : "Z"})`, isMain ? W_temp : W, isMain ? null : W_temp, u, v, key);

      l = l + 1;
      rabbitNodeId = v;
      pushStep(14, `ℓ ← ${l}`, isMain ? W_temp : W, isMain ? null : W_temp, v, null, key);

      availableEdges.delete(key);
      traversedDirectionalEdges.add(`${u}-${v}`);
      pushStep(15, `Delete edge e = {${u}, ${v}} from E`, isMain ? W_temp : W, isMain ? null : W_temp, v);

      u = v;
    }

    return W_temp;
  };

  W = findeZyklus(startNodeId, true);
  rabbitNodeId = null;
  pushStep(2, `Initial cycle W: ${W.join("->")}`, W, null, startNodeId);

  let vIndex = 0;
  while (vIndex < W.length) {
    const v = W[vIndex];
    turtleNodeId = v;
    turtleIndex = vIndex;
    rabbitNodeId = null;
    pushStep(3, `Walk along W: visit node ${v} (Index ${vIndex})`, W, null, v);

    const degreeCurrent = graph.edges.filter(e => {
      const key = getEdgeKey(e.source, e.target);
      return availableEdges.has(key) && (e.source === v || e.target === v);
    }).length;

    pushStep(4, `Check deg(${v}) > 0 in remaining G: deg(${v}) = ${degreeCurrent}`, W, null, v);

    if (degreeCurrent > 0) {
      rabbitNodeId = v;
      pushStep(5, `deg(${v}) > 0! Call FINDEZYKLUS(${v}) for sub-tour Z`, W, null, v);
      const Z = findeZyklus(v, false);
      rabbitNodeId = null;

      pushStep(6, `Insert Z into W at current node ${v} (index ${vIndex})`, W, Z, v);
      W.splice(vIndex + 1, 0, ...Z.slice(1));
      pushStep(6, `New W: ${W.join("->")}`, W, null, v);
    }

    vIndex++;
  }

  rabbitNodeId = null;
  pushStep(7, "Algorithm Complete. Eulerian Circuit Found.", W);
  return steps;
};

// =============================================================================
// GREEDY MATCHING ALGORITHM
// =============================================================================

export const generateGreedyMatchingGraph = (width: number, height: number): Graph => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  // Use similar layout as Tarjan for consistency
  const layout = [
    { id: 'A', x: 0.10, y: 0.20 },
    { id: 'B', x: 0.10, y: 0.80 },
    { id: 'C', x: 0.25, y: 0.60 },
    { id: 'D', x: 0.35, y: 0.30 },
    { id: 'E', x: 0.45, y: 0.50 },
    { id: 'F', x: 0.50, y: 0.20 },
    { id: 'G', x: 0.50, y: 0.72 },
    { id: 'H', x: 0.60, y: 0.45 },
    { id: 'I', x: 0.70, y: 0.50 },
    { id: 'J', x: 0.80, y: 0.23 },
    { id: 'K', x: 0.80, y: 0.73 },
    { id: 'L', x: 0.90, y: 0.50 }
  ];

  layout.forEach(pos => {
    nodes.push({
      id: pos.id,
      label: pos.id,
      x: pos.x * width,
      y: pos.y * height
    });
  });

  // Generate a reasonable set of edges for matching
  // We want enough edges to make the matching interesting
  const potentialEdges = [
    ['A', 'B'], ['A', 'C'], ['A', 'D'],
    ['B', 'C'], ['B', 'G'],
    ['C', 'D'], ['C', 'E'],
    ['D', 'E'], ['D', 'F'],
    ['E', 'F'], ['E', 'G'], ['E', 'H'],
    ['F', 'H'], ['F', 'J'],
    ['G', 'H'], ['G', 'K'],
    ['H', 'I'],
    ['I', 'J'], ['I', 'K'], ['I', 'L'],
    ['J', 'L'],
    ['K', 'L']
  ];

  // Select a random subset for variety
  const numEdges = 12 + Math.floor(Math.random() * 4); // 12-15 edges
  const shuffled = [...potentialEdges].sort(() => Math.random() - 0.5);

  shuffled.slice(0, numEdges).forEach(([source, target]) => {
    edges.push({ source, target, weight: 1 });
  });

  return {
    nodes,
    edges,
    isDirected: false,
    hasUniqueWeights: false
  };
};

export const calculateGreedyMatchingSteps = (graph: Graph): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  let stepCounter = 0;

  // Working set of remaining edges
  const remainingEdges = new Set<string>();
  const matching: Edge[] = []; // M
  const removedNodes = new Set<string>(); // Track nodes that have been matched

  // Initialize edge set
  graph.edges.forEach(e => {
    const key = e.source < e.target ? `${e.source}-${e.target}` : `${e.target}-${e.source}`;
    remainingEdges.add(key);
  });

  const edgeObjMap: Record<string, Edge> = {};
  graph.edges.forEach(e => {
    const key = e.source < e.target ? `${e.source}-${e.target}` : `${e.target}-${e.source}`;
    edgeObjMap[key] = e;
  });

  const pushStep = (
    line: number,
    desc: string,
    currentEdge: Edge | null = null,
    highlightNodes: string[] = [],

  ) => {
    // Build edge classifications to mark removed edges
    const classifications: Record<string, EdgeType> = {};

    // Mark all removed edges as "CROSS" (repurposed as "removed")
    graph.edges.forEach(e => {
      const key = e.source < e.target ? `${e.source}-${e.target}` : `${e.target}-${e.source}`;
      const revKey = `${e.target}-${e.source}`;

      if (!remainingEdges.has(key)) {
        classifications[key] = EdgeType.CROSS;
        classifications[revKey] = EdgeType.CROSS;
      }
    });

    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {},
      parents: {},
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: classifications,
      mstEdges: [...matching], // Use mstEdges to show the matching
      queue: [],
      stack: [],
      processedSet: Array.from(removedNodes), // Track removed nodes
      currentNodeId: highlightNodes[0] || null,
      currentNeighborId: highlightNodes[1] || null,
      activeEdge: currentEdge,
    });
  };

  // Line 1: M ← ∅
  pushStep(1, "Initialize matching M ← ∅");

  // Line 2: while E ≠ ∅ do
  while (remainingEdges.size > 0) {
    pushStep(2, `Edge set E has ${remainingEdges.size} remaining edges`);

    // Line 3: wähle eine beliebige Kante e ∈ E
    const edgeKeys = Array.from(remainingEdges);
    const chosenKey = edgeKeys[Math.floor(Math.random() * edgeKeys.length)];
    const chosenEdge = edgeObjMap[chosenKey];

    pushStep(3, `Choose edge e = {${chosenEdge.source}, ${chosenEdge.target}}`, chosenEdge, [chosenEdge.source, chosenEdge.target]);

    // Line 4: M ← M ∪ {e}
    matching.push(chosenEdge);
    pushStep(4, `Add edge {${chosenEdge.source}, ${chosenEdge.target}} to matching M`, chosenEdge, [chosenEdge.source, chosenEdge.target]);

    // Line 5: lösche e und alle inzidenten Kanten in G
    const nodesToRemove = new Set([chosenEdge.source, chosenEdge.target]);
    const edgesToRemove: string[] = [];

    remainingEdges.forEach(key => {
      const edge = edgeObjMap[key];
      if (nodesToRemove.has(edge.source) || nodesToRemove.has(edge.target)) {
        edgesToRemove.push(key);
      }
    });

    edgesToRemove.forEach(key => remainingEdges.delete(key));

    // Mark nodes as removed
    removedNodes.add(chosenEdge.source);
    removedNodes.add(chosenEdge.target);

    pushStep(5, `Remove edge {${chosenEdge.source}, ${chosenEdge.target}} and ${edgesToRemove.length - 1} incident edges from G`, null, [chosenEdge.source, chosenEdge.target]);
  }

  // Final step - show everything
  pushStep(6, `Algorithm Complete. Greedy Matching found with ${matching.length} edges.`);

  return steps;
};

// =============================================================================
// HOPCROFT-KARP ALGORITHM (Maximum Matching in Bipartite Graphs)
// =============================================================================

export const generateHopcroftKarpGraph = (width: number, height: number): Graph => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  // Create nodes in a 5x3 grid layout
  // 8 nodes from A (partition 1) and 7 nodes from B (partition 2)
  // Total: 15 nodes arranged in 3 rows of 5 nodes each

  const totalNodes = 15;
  const totalA = 8;
  const totalB = 7;
  const rows = 3;
  const cols = 5;

  // Calculate spacing
  const horizontalSpacing = width / (cols + 1);
  const verticalSpacing = height / (rows + 1);

  // Create alternating pattern: A, B, A, B, A, B, ...
  // Since we have 8 A's and 7 B's, we'll distribute them evenly across the grid
  const pattern: ('A' | 'B')[] = [];
  let aCount = 0;
  let bCount = 0;

  // Distribute nodes alternating as evenly as possible
  for (let i = 0; i < totalNodes; i++) {
    if (aCount < totalA && (bCount >= totalB || i % 2 === 0)) {
      pattern.push('A');
      aCount++;
    } else {
      pattern.push('B');
      bCount++;
    }
  }

  // Reset counters for actual node creation
  aCount = 0;
  bCount = 0;

  // Create nodes in grid positions
  for (let i = 0; i < totalNodes; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;

    const x = (col + 1) * horizontalSpacing;
    const y = (row + 1) * verticalSpacing - 50;

    if (pattern[i] === 'A') {
      const id = `A${aCount}`;
      nodes.push({ id, label: id, x, y });
      aCount++;
    } else {
      const id = `B${bCount}`;
      nodes.push({ id, label: id, x, y });
      bCount++;
    }
  }

  // Determine potential edges based on Grid Adjacency to avoid crossing nodes
  // A node at (row, col) can only connect to immediate neighbors (row-1..row+1, col-1..col+1)
  const potentialEdgesSet = new Set<string>();

  nodes.forEach((node1, idx1) => {
    // Reverse engineer grid position from index
    // Note: 'nodes' array was pushed in order of grid iteration (row-major), so idx matches loop i
    const r1 = Math.floor(idx1 / cols);
    const c1 = idx1 % cols;
    const type1 = pattern[idx1];

    if (type1 === 'A') {
      // Look for B neighbors
      nodes.forEach((node2, idx2) => {
        // Optimization: indices are sorted, so we could limit range, but N=15 is small enough.
        if (idx1 === idx2) return;

        const type2 = pattern[idx2];
        if (type2 === 'B') {
          const r2 = Math.floor(idx2 / cols);
          const c2 = idx2 % cols;

          const dr = Math.abs(r1 - r2);
          const dc = Math.abs(c1 - c2);

          // User Rule:
          // 1. If in same line (dr == 0), only allow direct neighbor (dc == 1).
          // 2. If not in same line (dr > 0), allow ANY edge.

          const isSameRow = dr === 0;
          const isAllowed = isSameRow ? (dc === 1) : true;

          if (isAllowed) {
            potentialEdgesSet.add(`${node1.id}-${node2.id}`);
          }
        }
      });
    }
  });

  const potentialEdges = Array.from(potentialEdgesSet).map(s => s.split('-') as [string, string]);

  // Select random edges from VALID candidates
  // Since we restricted connectivity heavily, we should try to include many of them to ensure good matching exists.
  // 15 nodes ~ 20-25 internal borders. 
  // Let's aim for ~14-18 edges if possible, or 70% of potential.

  const numEdges = Math.min(potentialEdges.length, 14 + Math.floor(Math.random() * 5));
  const shuffled = potentialEdges.sort(() => Math.random() - 0.5);

  shuffled.slice(0, numEdges).forEach(([source, target]) => {
    edges.push({ source, target, weight: 1 });
  });

  return {
    nodes,
    edges,
    isDirected: false,
    hasUniqueWeights: false
  };
};

export const calculateHopcroftKarpSteps = (graph: Graph): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  let stepCounter = 0;

  // Identify partitions A and B (nodes starting with A vs B)
  const partitionA = graph.nodes.filter(n => n.id.startsWith('A')).map(n => n.id);
  const partitionB = graph.nodes.filter(n => n.id.startsWith('B')).map(n => n.id);

  // Initialize matching with an arbitrary edge
  let matching: Edge[] = [];
  const matchedNodes = new Set<string>();

  const pushStep = (
    line: number,
    desc: string,
    layers: Record<number, string[]> = {},
    currentEdge: Edge | null = null,
    highlightNodes: string[] = [],
    visited: Set<string> = new Set(),
    augmentingPaths: string[][] = [],
    currentAugmentingPath: string[] | undefined = undefined
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {},
      parents: {},
      discoveryTimes: {},
      finishTimes: {},
      edgeClassifications: {},
      mstEdges: [...matching],
      queue: [],
      stack: [],
      processedSet: Array.from(visited),
      currentNodeId: highlightNodes[0] || null,
      currentNeighborId: highlightNodes[1] || null,
      activeEdge: currentEdge,
      hopcroftLayers: JSON.parse(JSON.stringify(layers)),
      augmentingPathsSet: augmentingPaths.length > 0 ? [...augmentingPaths] : undefined,
      currentAugmentingPath: currentAugmentingPath ? [...currentAugmentingPath] : undefined
    });
  };

  // Helper: Get neighbors via matching edges
  const getMatchingNeighbors = (node: string): string[] => {
    const neighbors: string[] = [];
    for (const edge of matching) {
      if (edge.source === node) neighbors.push(edge.target);
      else if (edge.target === node) neighbors.push(edge.source);
    }
    return neighbors;
  };

  // Helper: Get neighbors via non-matching edges
  const getNonMatchingNeighbors = (node: string): string[] => {
    const neighbors: string[] = [];
    for (const edge of graph.edges) {
      const isMatching = matching.some(m =>
        (m.source === edge.source && m.target === edge.target) ||
        (m.source === edge.target && m.target === edge.source)
      );
      if (!isMatching) {
        if (edge.source === node) neighbors.push(edge.target);
        else if (edge.target === node) neighbors.push(edge.source);
      }
    }
    return neighbors;
  };

  // Helper: Find augmenting paths using BFS (returns set S of disjoint paths or null)
  const findAugmentingPaths = (): string[][] | null => {
    const visited = new Set<string>();
    const layers: Record<number, string[]> = {};
    const predecessors: Record<string, string[]> = {}; // Store ALL parents for backtracking DFS
    const nodeLevels: Record<string, number> = {};

    // Line 11: L0 := {unüberdeckte Knoten in A}
    layers[0] = partitionA.filter(node => !matchedNodes.has(node));
    pushStep(11, `L₀ := {${layers[0].join(', ')}}`, layers, null, [], new Set(layers[0]));

    // Line 12: Mark all nodes from L0 as visited
    layers[0].forEach(node => {
      visited.add(node);
      nodeLevels[node] = 0;
    });
    pushStep(12, `Markiere alle Knoten aus L₀ als besucht`, layers, null, [], visited);

    // Line 13: if L0 = ∅ then return ∅
    if (layers[0].length === 0) {
      pushStep(13, `L₀ = ∅, return ∅ (M ist maximal)`, layers, null, [], visited);
      return null;
    }

    // Line 14: for i = 1 to n do
    let foundAugmentingPath = false;
    const targetNodes: string[] = [];

    for (let i = 1; i <= graph.nodes.length && !foundAugmentingPath; i++) {
      layers[i] = [];

      pushStep(14, `Iteration i = ${i}`, layers, null, [], visited);

      // Line 15-18: Build layer i
      const isOdd = i % 2 === 1; // Odd levels (1, 3...) are E \ M edges

      const prevLayer = layers[i - 1];
      const nextLayerSet = new Set<string>(); // avoid duplicates in current layer

      if (isOdd) {
        // Line 16: Li := {unbesuchte Nachbarn von Li-1 via E \ M}
        pushStep(15, `i = ${i} ist ungerade`, layers, null, [], visited);

        for (const node of prevLayer) {
          const neighbors = getNonMatchingNeighbors(node);
          for (const neighbor of neighbors) {
            // Add if neighbor is not visited OR if it's in the current layer (multiple parents allowed)
            if (!visited.has(neighbor)) {
              if (!nextLayerSet.has(neighbor)) {
                layers[i].push(neighbor);
                nextLayerSet.add(neighbor);
                nodeLevels[neighbor] = i;
              }
              // Add predecessor if it is from the previous layer
              if (!predecessors[neighbor]) predecessors[neighbor] = [];
              predecessors[neighbor].push(node);
            } else if (nodeLevels[neighbor] === i) {
              // Already visited in THIS layer, so this is another valid parent
              if (!predecessors[neighbor]) predecessors[neighbor] = [];
              predecessors[neighbor].push(node);
            }
          }
        }
        const currentVisited = new Set([...visited, ...layers[i]]);
        pushStep(16, `L₁ := {unbesuchte Nachbarn von L₀ via E \\ M} = {${layers[i].join(', ')}}`, layers, null, [], currentVisited);
      } else {
        // Line 18: Li := {unbesuchte Nachbarn von Li-1 via M}
        pushStep(17, `i = ${i} ist gerade (else)`, layers, null, [], visited);

        for (const node of prevLayer) {
          const neighbors = getMatchingNeighbors(node);
          for (const neighbor of neighbors) {
            if (!visited.has(neighbor)) {
              if (!nextLayerSet.has(neighbor)) {
                layers[i].push(neighbor);
                nextLayerSet.add(neighbor);
                nodeLevels[neighbor] = i;
              }
              if (!predecessors[neighbor]) predecessors[neighbor] = [];
              predecessors[neighbor].push(node);
            } else if (nodeLevels[neighbor] === i) {
              if (!predecessors[neighbor]) predecessors[neighbor] = [];
              predecessors[neighbor].push(node);
            }
          }
        }
        const currentVisited = new Set([...visited, ...layers[i]]);
        pushStep(18, `L₂ := {unbesuchte Nachbarn von L₁ via M} = {${layers[i].join(', ')}}`, layers, null, [], currentVisited);
      }

      // Line 19: Mark all nodes from Li as visited (globally)
      // Note: we effectively did this via nodeLevels check, but officially update visited set now
      layers[i].forEach(n => visited.add(n));

      pushStep(19, `Markiere alle Knoten aus L₁ als besucht`, layers, null, [], visited);

      // Line 20: if Li contains uncovered nodes then
      if (isOdd) {
        for (const node of layers[i]) {
          if (partitionB.includes(node) && !matchedNodes.has(node)) {
            targetNodes.push(node);
            foundAugmentingPath = true;
          }
        }
        if (targetNodes.length > 0) {
          pushStep(20, `Lᵢ enthält ${targetNodes.length} unüberdeckte Knoten: {${targetNodes.join(', ')}}`, layers, null, targetNodes, visited);
        }
      }

      if (layers[i].length === 0) {
        pushStep(23, `Lᵢ = ∅, return ∅ (M ist bereits maximal)`, layers, null, [], visited);
        return null;
      }

      if (foundAugmentingPath) break;
    }

    if (!foundAugmentingPath || targetNodes.length === 0) {
      pushStep(28, `Kein augmentierender Pfad gefunden, return ∅`, layers, null, [], visited);
      return null;
    }

    // Line 21: S := ∅
    const pathSet: string[][] = [];
    pushStep(21, `S := ∅`, layers, null, [], visited, [...pathSet]);
    const usedNodes = new Set<string>();

    // Helper DFS for Backtracking
    const findDisjointPathDFS = (current: string, path: string[]): boolean => {
      if (usedNodes.has(current)) return false;

      // Base case: we reached L0
      if (nodeLevels[current] === 0) {
        path.unshift(current);
        return true;
      }

      const parents = predecessors[current] || [];
      for (const p of parents) {
        if (!usedNodes.has(p)) {
          // Try this parent
          if (findDisjointPathDFS(p, path)) {
            path.push(current); // Post-order add
            return true;
          }
        }
      }
      return false;
    };

    // Line 22-26: Find multiple vertex-disjoint paths
    pushStep(22, `for all unüberdeckte v ∈ Lᵢ do`, layers, null, targetNodes, visited, [...pathSet]);

    for (const targetNode of targetNodes) {
      // Line 23: Check if node not in used paths
      if (usedNodes.has(targetNode)) {
        continue;
      }

      pushStep(23, `Prüfe Knoten ${targetNode}: nicht in verwendeten Pfaden`, layers, null, [targetNode], visited, [...pathSet]);

      // Line 24: Find path P from L0 to v through backtracking (DFS)
      pushStep(24, `Finde Pfad P von L₀ nach ${targetNode} durch backtracking`, layers, null, [targetNode], visited, [...pathSet]);

      const potentialPath: string[] = [];
      const success = findDisjointPathDFS(targetNode, potentialPath);

      if (success) {
        // Correct path order is from recursive calls pushing 'current' after 'p'. 
        // L0 added at unshift. 
        // Order: L0 -> L1 -> ... -> Target.
        // wait... findDisjointPathDFS(targetNode):
        //   calls findDisjointPathDFS(parent)
        //     ...
        //       calls findDisjointPathDFS(L0_node) -> unshift(L0_node) -> return true
        //     path.push(parent) -> return true
        //   path.push(targetNode) -> return true
        // So path is [L0_node, parent, ..., targetNode].  Correct.

        // Line 25: S := S ∪ {P}
        pathSet.push(potentialPath);
        pushStep(25, `S := S ∪ {P}, Pfad: ${potentialPath.join(' → ')}`, layers, null, potentialPath, visited, [...pathSet]);

        // Line 26: Mark nodes in P as used
        potentialPath.forEach(node => usedNodes.add(node));
        pushStep(26, `Markiere Knoten in P als verwendet`, layers, null, potentialPath, visited, [...pathSet]);
      } else {
        pushStep(24, `Kein disjunkter Pfad gefunden (überschneidet sich mit bereits gefundenen Pfaden)`, layers, null, [targetNode], visited, [...pathSet]);
      }
    }

    // Line 27: return S
    pushStep(27, `return S mit |S| = ${pathSet.length} Pfaden`, layers, null, [], visited, [...pathSet]);
    return pathSet.length > 0 ? pathSet : null;
  };

  // Line 1: HOPCROFT-KARP(G = (A ⊎ B, E))
  pushStep(1, `HOPCROFT-KARP(G = (A ⊎ B, E)) mit |A| = ${partitionA.length}, |B| = ${partitionB.length}`, {});

  // Line 2: M := {e} für irgendeine Kante e ∈ E
  if (graph.edges.length > 0) {
    const firstEdge = graph.edges[0];
    matching.push(firstEdge);
    matchedNodes.add(firstEdge.source);
    matchedNodes.add(firstEdge.target);
    pushStep(2, `M := {${firstEdge.source}, ${firstEdge.target}}`, {}, firstEdge, [firstEdge.source, firstEdge.target]);
  } else {
    matching = [];
    pushStep(2, `M := ∅ (keine Kanten verfügbar)`, {});
  }

  // Main loop: while there are augmenting paths
  let iteration = 0;
  const maxIterations = 10; // Safety limit

  while (iteration < maxIterations) {
    iteration++;

    // Line 3: while es gibt noch augmentierende Pfade do
    pushStep(3, `Iteration ${iteration}: Prüfe auf augmentierende Pfade`, {});

    // Line 4: S := FIND-AUGMENTING-PATHS(G, M)
    pushStep(4, `Rufe FIND-AUGMENTING-PATHS(G, M) auf`, {});
    pushStep(10, `FIND-AUGMENTING-PATHS(G, M):`, {});

    const pathSet = findAugmentingPaths();

    // Line 5: if S = ∅ then return M
    if (!pathSet || pathSet.length === 0) {
      pushStep(5, `S = ∅, return M (Matching ist maximal)`, {});
      break;
    }

    pushStep(5, `S enthält ${pathSet.length} Pfad(e)`, {}, null, [], new Set(), pathSet);

    // Line 6-7: for all P ∈ S do: M := M ⊕ P
    pushStep(6, `for all P ∈ S do`, {}, null, [], new Set(), pathSet);

    // Augment along all paths in S
    for (let pathIdx = 0; pathIdx < pathSet.length; pathIdx++) {
      const path = pathSet[pathIdx];

      // Step 1: Show the path to be augmented
      pushStep(7, `Wähle Pfad P${pathIdx + 1}: ${path.join(' → ')}. Markiere zur Augmentierung.`,
        {}, null, path, new Set(), pathSet, path);

      const pathEdges: Edge[] = [];

      for (let i = 0; i < path.length - 1; i++) {
        const u = path[i];
        const v = path[i + 1];
        pathEdges.push({ source: u, target: v, weight: 1 });
      }

      // M ⊕ P: symmetric difference
      const newMatching: Edge[] = [];

      // Remove matching edges that are in the path
      for (const edge of matching) {
        const isInPath = pathEdges.some(pe =>
          (pe.source === edge.source && pe.target === edge.target) ||
          (pe.source === edge.target && pe.target === edge.source)
        );
        if (!isInPath) {
          newMatching.push(edge);
        }
      }

      // Add non-matching edges from the path
      for (const edge of pathEdges) {
        const isInMatching = matching.some(m =>
          (m.source === edge.source && m.target === edge.target) ||
          (m.source === edge.target && m.target === edge.source)
        );
        if (!isInMatching) {
          newMatching.push(edge);
        }
      }

      matching = newMatching;

      matchedNodes.clear();
      matching.forEach(e => {
        matchedNodes.add(e.source);
        matchedNodes.add(e.target);
      });

      // Step 2: Apply the augmentation (Show updated matching)
      pushStep(7, `Augmentiere entlang P${pathIdx + 1}: M := M ⊕ P. Neues |M| = ${matching.length}`,
        {}, null, path, new Set(), pathSet, path);
    }
  }

  // Line 8: return M
  pushStep(8, `return M (Maximales Matching mit ${matching.length} Kanten gefunden)`, {});

  return steps;
};

// =============================================================================
// GRAPH COLORING ALGORITHMS
// =============================================================================

export const generateColoringGraph = (width: number, height: number): Graph => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  // Create nodes in a 3x5 grid layout
  // 15 nodes arranged in 3 rows of 5 nodes each
  // Labeled A through O alphabetically

  const totalNodes = 15;
  const rows = 3;
  const cols = 5;
  const ids = "ABCDEFGHIJKLMNO".split(''); // 15 nodes A-O

  // Calculate spacing
  const horizontalSpacing = width / (cols + 1);
  const verticalSpacing = height / (rows + 1);

  // Create nodes in grid positions
  for (let i = 0; i < totalNodes; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;

    const x = (col + 1) * horizontalSpacing;
    const y = (row + 1) * verticalSpacing - 50;

    nodes.push({
      id: ids[i],
      label: ids[i],
      x,
      y
    });
  }

  // Generate edges - use a mix of adjacent and diagonal connections
  // for interesting coloring challenges
  const potentialEdges: [string, string][] = [];

  // Add horizontal adjacencies
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols - 1; col++) {
      const idx1 = row * cols + col;
      const idx2 = row * cols + col + 1;
      potentialEdges.push([ids[idx1], ids[idx2]]);
    }
  }

  // Add vertical adjacencies
  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < cols; col++) {
      const idx1 = row * cols + col;
      const idx2 = (row + 1) * cols + col;
      potentialEdges.push([ids[idx1], ids[idx2]]);
    }
  }

  // Add some diagonal connections for more interesting coloring
  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < cols - 1; col++) {
      const idx1 = row * cols + col;
      const idx2 = (row + 1) * cols + col + 1;
      const idx3 = row * cols + col + 1;
      const idx4 = (row + 1) * cols + col;

      // Add both diagonals with some probability
      if (Math.random() > 0.3) {
        potentialEdges.push([ids[idx1], ids[idx2]]);
      }
      if (Math.random() > 0.3) {
        potentialEdges.push([ids[idx3], ids[idx4]]);
      }
    }
  }

  // Select a subset of edges (not too dense, not too sparse)
  const numEdges = 18 + Math.floor(Math.random() * 6); // 18-23 edges
  const shuffled = [...potentialEdges].sort(() => Math.random() - 0.5);

  shuffled.slice(0, numEdges).forEach(([source, target]) => {
    edges.push({ source, target, weight: 1 });
  });

  return {
    nodes,
    edges,
    isDirected: false,
    hasUniqueWeights: false
  };
};

export const calculateGreedyColoringSteps = (graph: Graph): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  let stepCounter = 0;
  const nodeColors: Record<string, number> = {};

  // Sort nodes alphabetically for "Arbitrary Order"
  const nodes = [...graph.nodes].sort((a, b) => a.id.localeCompare(b.id));
  const nodeIds = nodes.map(n => n.id);

  const pushStep = (line: number, desc: string, u: string | null = null) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {}, parents: {}, discoveryTimes: {}, finishTimes: {}, edgeClassifications: {}, mstEdges: [], queue: [], stack: nodeIds, processedSet: [],
      currentNodeId: u, currentNeighborId: null, activeEdge: null,
      nodeColors: { ...nodeColors }
    });
  };

  // Line 1: Arbitrary Order
  pushStep(1, `Wähle Reihenfolge V = {${nodeIds.join(', ')}}`);

  // Line 2: c[v1] = 1
  const first = nodeIds[0];
  nodeColors[first] = 1;
  pushStep(2, `Setze Farbe c[${first}] ← 1`, first);

  // Line 3: Loop
  for (let i = 1; i < nodeIds.length; i++) {
    const v = nodeIds[i];
    pushStep(3, `Betrachte Knoten v_${i + 1} = ${v}`, v);

    // Line 4: Find min color
    const neighbors = graph.edges
      .filter(e => e.source === v || e.target === v)
      .map(e => e.source === v ? e.target : e.source);

    // Check colors of neighbors in {v1...vi-1}
    const usedColors = new Set<number>();
    const prevNodes = new Set(nodeIds.slice(0, i));

    for (const nbr of neighbors) {
      if (prevNodes.has(nbr) && nodeColors[nbr]) {
        usedColors.add(nodeColors[nbr]);
      }
    }

    let c = 1;
    while (usedColors.has(c)) {
      c++;
    }

    nodeColors[v] = c;
    pushStep(4, `Weise Farbe ${c} zu (Nachbarfarben: {${Array.from(usedColors).sort((a, b) => a - b).join(',')}})`, v);
  }

  return steps;
};

export const calculateSmallestLastColoringSteps = (graph: Graph): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  let stepCounter = 0;

  // Data structs for Algorithm
  const currentDegree: Record<string, number> = {};
  const activeNodes = new Set<string>();
  graph.nodes.forEach(n => {
    activeNodes.add(n.id);
    currentDegree[n.id] = 0;
  });

  graph.edges.forEach(e => {
    currentDegree[e.source]++;
    currentDegree[e.target]++;
  });

  const ordering: string[] = []; // This will store v_n, v_{n-1}, ..., v_1 in this order
  const nodeColors: Record<string, number> = {};
  const n = graph.nodes.length;

  const pushStep = (line: number, desc: string, u: string | null = null, removedNodes: string[] = [], minNode?: string) => {
    // Display the ordering in forward order (v_1, v_2, ..., v_n) for the UI
    const displayOrder = [...ordering].reverse();
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {}, parents: {}, discoveryTimes: {}, finishTimes: {}, edgeClassifications: {}, mstEdges: [], queue: [], stack: displayOrder,
      processedSet: removedNodes, // Use processedSet to track hidden nodes for this algo
      currentNodeId: u, currentNeighborId: null, activeEdge: null,
      nodeColors: { ...nodeColors },
      minDegreeNode: minNode // Explicitly pass the minNode
    });
  };

  // Phase 1: Determine ordering (lines 1-3)
  // We select vertices from v_n down to v_1 (in reverse order)
  for (let i = n; i >= 1; i--) {
    if (i === n) {
      pushStep(1, `Beginne Schleife: i = ${i} bis 1`, null, [...ordering]);
    }

    // Find min degree in CURRENT graph (active nodes)
    let minDeg = Infinity;
    let minNode: string | null = null;

    // Sort for deterministic tie-breaking (Alphabetic)
    const candidates = Array.from(activeNodes).sort();

    for (const node of candidates) {
      // Calculate degree in induced subgraph
      let d = 0;
      graph.edges.forEach(e => {
        if ((e.source === node && activeNodes.has(e.target)) ||
          (e.target === node && activeNodes.has(e.source))) {
          d++;
        }
      });

      if (d < minDeg) {
        minDeg = d;
        minNode = node;
      }
    }

    if (minNode) {
      pushStep(2, `v${i} ← ${minNode} (Minimalgrad ${minDeg} im Restgraphen)`, minNode, [...ordering], minNode);

      activeNodes.delete(minNode);
      ordering.push(minNode); // Store v_i (this builds v_n, v_{n-1}, ..., v_1)
      pushStep(3, `Entferne v${i} = ${minNode} und inzidente Kanten`, minNode, [...ordering]);
    }
  }

  // Phase 2: Coloring (lines 4-6)
  const coloringOrder = [...ordering].reverse(); // Now in order v_1, v_2, ..., v_n

  // Line 4: c[v_1] = 1
  const v1 = coloringOrder[0];
  nodeColors[v1] = 1;
  // Phase 2: Show all nodes (empty removedNodes list)
  pushStep(4, `Setze c[v₁] = c[${v1}] ← 1`, v1, []);

  // Lines 5-6: Greedy coloring for i = 2 to n
  for (let i = 1; i < coloringOrder.length; i++) {
    const v = coloringOrder[i];

    if (i === 1) {
      pushStep(5, `Beginne Färbung: i = 2 bis ${n}`, v, []);
    }

    const neighbors = graph.edges
      .filter(e => e.source === v || e.target === v)
      .map(e => e.source === v ? e.target : e.source);

    const usedColors = new Set<number>();

    // Check colors of previously colored neighbors (v_1, ..., v_{i-1})
    const prevNodes = new Set(coloringOrder.slice(0, i));

    for (const nbr of neighbors) {
      if (prevNodes.has(nbr) && nodeColors[nbr]) {
        usedColors.add(nodeColors[nbr]);
      }
    }

    let c = 1;
    while (usedColors.has(c)) {
      c++;
    }

    nodeColors[v] = c;
    const usedColorsStr = usedColors.size > 0 ? `{${Array.from(usedColors).sort((a, b) => a - b).join(',')}}` : '∅';
    pushStep(6, `c[v${i + 1}] = c[${v}] ← ${c} (Nachbarfarben: ${usedColorsStr})`, v, []);
  }

  return steps;
};

// =============================================================================
// FORD-FULKERSON ALGORITHM
// =============================================================================

export const generateFordFulkersonGraph = (width: number, height: number): Graph => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  const xStart = 50;
  const xEnd = width - 50;
  const gridXStart = 150;
  const gridXEnd = width - 150;
  const gridWidth = gridXEnd - gridXStart;
  const colSpacing = gridWidth / 2;
  const yStart = 70; // Adjusted start down
  const yEnd = height - 120; // Adjusted end up strongly to leave room for legend
  const ySpacing = (yEnd - yStart) / 2;

  nodes.push({ id: 's', label: 's', x: xStart, y: (yStart + yEnd) / 2 });
  nodes.push({ id: 't', label: 't', x: xEnd, y: (yStart + yEnd) / 2 });

  const gridLabels = [['a', 'b', 'c'], ['d', 'e', 'f'], ['g', 'h', 'i']];

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const id = gridLabels[r][c];
      const x = gridXStart + c * colSpacing;
      const y = yStart + r * ySpacing;
      nodes.push({ id, label: id, x, y });
    }
  }

  const addEdge = (u: string, v: string, capMin: number, capMax: number) => {
    edges.push({
      source: u,
      target: v,
      weight: 1,
      capacity: Math.floor(Math.random() * (capMax - capMin + 1)) + capMin,
      flow: 0
    });
  };

  addEdge('s', 'a', 5, 15);
  addEdge('s', 'd', 5, 15);
  addEdge('s', 'g', 5, 15);

  addEdge('c', 't', 5, 15);
  addEdge('f', 't', 5, 15);
  addEdge('i', 't', 5, 15);

  const addInternalEdge = (u: string, v: string, capMin: number, capMax: number) => {
    const r = Math.random();
    if (r < 0.05) return; // 5% Omit
    if (r < 0.20) addEdge(v, u, capMin, capMax); // 15% Reverse
    else addEdge(u, v, capMin, capMax); // 80% Normal
  };

  addInternalEdge('a', 'b', 3, 10); addInternalEdge('b', 'c', 3, 10);
  addInternalEdge('d', 'e', 3, 10); addInternalEdge('e', 'f', 3, 10);
  addInternalEdge('g', 'h', 3, 10); addInternalEdge('h', 'i', 3, 10);

  addInternalEdge('a', 'd', 2, 8); addInternalEdge('d', 'g', 2, 8);
  addInternalEdge('e', 'b', 2, 8); addInternalEdge('e', 'h', 2, 8);
  addInternalEdge('c', 'f', 2, 8); addInternalEdge('f', 'i', 2, 8);

  // Cross edges
  addInternalEdge('d', 'b', 2, 6);
  addInternalEdge('e', 'c', 2, 6);
  addInternalEdge('h', 'f', 2, 6);

  return { nodes, edges, isDirected: true, hasUniqueWeights: false };
};

export const calculateFordFulkersonSteps = (graph: Graph): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  let stepCounter = 0;

  // Working state - use explicit flow tracking
  // We recreate the edge list to track mutable flow
  interface FlowEdge { source: string, target: string, capacity: number, flow: number }
  const edges: FlowEdge[] = graph.edges.map(e => ({
    source: e.source,
    target: e.target,
    capacity: e.capacity || 0,
    flow: 0
  }));

  interface ResidualEdge { source: string, target: string, capacity: number, flow: number, isBackward: boolean }

  const calculateTotalFlow = () => {
    // Total flow is the sum of flow on edges leaving source 's' minus flow entering 's'
    // For Ford-Fulkerson simple graphs, just summing flow out of 's' is usually sufficient unless there are incoming edges to 's'
    return edges
      .filter(e => e.source === 's')
      .reduce((sum, e) => sum + e.flow, 0);
  };

  const pushStep = (line: number, desc: string, residualEdges: ResidualEdge[] = [], path: string[] = [], bottleneck: number = 0, u: string | null = null, minCutSetS?: string[]) => {
    const edgeFlows: Record<string, number> = {};
    edges.forEach(e => {
      edgeFlows[`${e.source}-${e.target}`] = e.flow;
    });

    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {}, parents: {}, discoveryTimes: {}, finishTimes: {}, edgeClassifications: {}, mstEdges: [], queue: [], stack: [], processedSet: [],
      currentNodeId: u, currentNeighborId: null, activeEdge: null,
      residualEdges: residualEdges,
      path: path.length > 0 ? path : undefined,
      bottleneck: bottleneck,
      edgeFlows: edgeFlows,
      totalFlow: calculateTotalFlow(),
      minCutSetS: minCutSetS
    });
  };

  const buildResidualGraph = () => {
    const resEdges: { source: string, target: string, capacity: number, flow: number, isBackward: boolean }[] = [];
    edges.forEach(e => {
      const remaining = e.capacity - e.flow;
      if (remaining > 0) {
        resEdges.push({ source: e.source, target: e.target, capacity: remaining, flow: 0, isBackward: false });
      }
      if (e.flow > 0) {
        resEdges.push({ source: e.target, target: e.source, capacity: e.flow, flow: 0, isBackward: true });
      }
    });
    return resEdges;
  };

  pushStep(1, "Initialize f(u, v) = 0 for all edges", buildResidualGraph());

  while (true) {
    const resEdges = buildResidualGraph();

    // BFS on Residual Graph
    const adj: Record<string, { target: string, cap: number }[]> = {};
    graph.nodes.forEach(n => adj[n.id] = []);
    resEdges.forEach(e => {
      if (adj[e.source]) adj[e.source].push({ target: e.target, cap: e.capacity });
    });

    const q = ['s'];
    const parent: Record<string, string> = { 's': 's' };
    const visited = new Set(['s']);
    let targetFound = false;
    let head = 0;

    while (head < q.length) {
      const u = q[head++];
      if (u === 't') {
        targetFound = true;
        break;
      }
      for (const edge of adj[u]) {
        if (!visited.has(edge.target)) {
          visited.add(edge.target);
          parent[edge.target] = u;
          q.push(edge.target);
        }
      }
      if (targetFound) break;
    }

    if (!targetFound) {
      // Calculate S, T cut
      // S is already the 'visited' set from our failed BFS
      const setS = Array.from(visited);
      const allNodes = graph.nodes.map(n => n.id);
      const setT = allNodes.filter(id => !visited.has(id));

      const cutCapacity = edges
        .filter(e => visited.has(e.source) && !visited.has(e.target))
        .reduce((sum, e) => sum + e.capacity, 0);

      pushStep(9, `Max flow reached. S = {${setS.join(', ')}}, T = {${setT.join(', ')}}. Cut Capacity = ${cutCapacity}. val(f) = ${cutCapacity}`, resEdges, [], 0, null, setS);
      break;
    }

    const path: string[] = [];
    let p = 't';
    while (p !== 's') {
      path.push(p);
      p = parent[p];
    }
    path.push('s');
    path.reverse();

    pushStep(2, `Found s-t path P: ${path.join(' → ')}`, resEdges, path);

    let minCap = Infinity;
    for (let i = 0; i < path.length - 1; i++) {
      const u = path[i];
      const v = path[i + 1];
      const edge = resEdges.find(e => e.source === u && e.target === v);
      if (edge) minCap = Math.min(minCap, edge.capacity);
    }

    pushStep(3, `Bottleneck capacity ε = ${minCap}`, resEdges, path, minCap);

    for (let i = 0; i < path.length - 1; i++) {
      const u = path[i];
      const v = path[i + 1];

      const forwardEdge = edges.find(e => e.source === u && e.target === v);
      const backwardEdge = edges.find(e => e.source === v && e.target === u);

      if (forwardEdge) {
        forwardEdge.flow += minCap;
        pushStep(6, `Augment forward edge (${u}, ${v}) by ε=${minCap}. New Flow: ${forwardEdge.flow}/${forwardEdge.capacity}`, buildResidualGraph(), path.slice(i + 1), minCap, u);
      } else if (backwardEdge) {
        backwardEdge.flow -= minCap;
        pushStep(8, `Augment backward edge (${u}, ${v}) by reducing flow on (${v}, ${u}) by ε=${minCap}. New Flow: ${backwardEdge.flow}/${backwardEdge.capacity}`, buildResidualGraph(), path.slice(i + 1), minCap, u);
      }
    }

    // Final check for this iteration
    pushStep(2, `Updated Flow. Check for new path.`, buildResidualGraph());
  }

  return steps;
};

// --- LONG PATH (COLOR CODING) ---
export const generateLongPathGraph = (width: number, height: number): Graph => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const letters = "ABCDEFGHIJKL"; // 12 nodes

  // 3x4 Grid Layout with noise
  const cols = 4;
  const rows = 3;
  const cellW = width / cols;
  const cellH = height / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      // Center in cell + random jitter
      const cx = (c + 0.5) * cellW;
      const cy = (r + 0.5) * (cellH - 20);

      nodes.push({
        id: letters[idx],
        label: letters[idx],
        x: cx + (Math.random() - 0.5) * 40,
        y: cy + (Math.random() - 0.5) * 40
      });
    }
  }

  // Generate Edges (Grid Adjacency + Diagonals that don't cross)
  // Horizontal
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - 1; c++) {
      if (Math.random() > 0.4) {
        const u = letters[r * cols + c];
        const v = letters[r * cols + c + 1];
        edges.push({ source: u, target: v, weight: 1 });
      }
    }
  }
  // Vertical
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      if (Math.random() > 0.4) {
        const u = letters[r * cols + c];
        const v = letters[(r + 1) * cols + c];
        edges.push({ source: u, target: v, weight: 1 });
      }
    }
  }

  // A few specific non-crossing diagonals for variety
  // (0,0)-(1,1) if valid
  if (Math.random() > 0.5) edges.push({ source: letters[0], target: letters[5], weight: 1 });
  if (Math.random() > 0.5) edges.push({ source: letters[2], target: letters[7], weight: 1 });

  return { nodes, edges, isDirected: false, hasUniqueWeights: false };
};

export const calculateLongPathSteps = (graph: Graph): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  let stepCounter = 0;

  // Helper to serialize color set for display
  const setToString = (s: Set<number>) => `{${Array.from(s).sort((a, b) => a - b).join(',')}}`;

  // Helper for subscripts
  const toSubscript = (num: number) => {
    const subs = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
    return num.toString().split('').map(d => subs[parseInt(d)] || d).join('');
  };

  const pushStep = (
    line: number | number[],
    desc: string,
    iter: number,
    len: number,
    prevDPState: Record<string, { colors: Set<number>, path: string[] }[]> | null,
    currDPState: Record<string, { colors: Set<number>, path: string[] }[]>,
    colors: Record<string, number>,
    highlightNode?: string,
    foundPath?: string[],
    contributingInfo?: Record<string, string[]>, // Map nodeId -> list of contributing sets (as strings)
    highlightNeighbor?: string,
    extendedPaths?: string[][] // New: List of paths being visualized
  ) => {
    // Convert complex DP state to simple string arrays for display in Step object
    const displayDP: Record<string, string[]> = {};
    Object.keys(currDPState).forEach(nodeId => {
      displayDP[nodeId] = currDPState[nodeId].map(item => setToString(item.colors));
    });

    // Previous DP (P_{i-1})
    const displayDPPrev: Record<string, string[]> = {};
    if (prevDPState) {
      Object.keys(prevDPState).forEach(nodeId => {
        displayDPPrev[nodeId] = prevDPState[nodeId].map(item => setToString(item.colors));
      });
    }

    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {}, parents: {}, discoveryTimes: {}, finishTimes: {},
      edgeClassifications: {}, mstEdges: [], queue: [], stack: [], processedSet: [],
      currentNodeId: highlightNode || null, currentNeighborId: highlightNeighbor || null, activeEdge: null,

      longPathIteration: iter,
      longPathLength: len,
      longPathDP: displayDP,
      longPathDPPrev: displayDPPrev,
      longPathContributingSets: contributingInfo,
      longPathExtendedPaths: extendedPaths,
      nodeColors: { ...colors },
      path: foundPath
    });
  };

  // Run 2 Iterations
  for (let iter = 1; iter <= 2; iter++) {
    // 1. Random Coloring
    const nodeColors: Record<string, number> = {};
    graph.nodes.forEach(n => {
      nodeColors[n.id] = Math.floor(Math.random() * 5) + 1; // 1-5
    });

    // 2. Initialize P_0
    // Internal DP State: nodeId -> List of { colors: Set, path: string[] }
    let currentDP: Record<string, { colors: Set<number>, path: string[] }[]> = {};

    graph.nodes.forEach(n => {
      currentDP[n.id] = [{
        colors: new Set([nodeColors[n.id]]),
        path: [n.id]
      }];
    });

    pushStep(1, `Iteration ${iter}: Start.`, iter, 0, null, {}, {});
    pushStep(2, `Randomly colored graph with 5 colors.`, iter, 0, null, {}, nodeColors);
    pushStep(3, `Initialize P₀(v) = {{γ(v)}} for all v`, iter, 0, null, currentDP, nodeColors);

    // 3. Loop Length i = 1 to 4
    for (let i = 1; i <= 4; i++) {
      // At start of i, currentDP is P_{i-1}. We initialize nextDP for P_i.
      pushStep(4, `Start calculating paths of length ${i} (i.e. ${i + 1} nodes)`, iter, i, currentDP, {}, nodeColors);

      const nextDP: Record<string, { colors: Set<number>, path: string[] }[]> = {};
      graph.nodes.forEach(n => nextDP[n.id] = []);

      // Compute P_i(v)
      for (const node of graph.nodes) {
        const v = node.id;
        const myColor = nodeColors[v];

        // Look at neighbors
        // For undirected graph, find all connected nodes
        const neighbors = graph.edges
          .filter(e => e.source === v || e.target === v)
          .map(e => e.source === v ? e.target : e.source);

        // Initialize empty if no neighbors
        if (neighbors.length === 0) {
          pushStep([7], `P${toSubscript(i)}(${v}) ← ∅ (No neighbors)`, iter, i, currentDP, nextDP, nodeColors, v);
        }


        const contributingSets: Record<string, string[]> = {};

        for (const x of neighbors) {
          // Check P_{i-1}(x)
          if (!currentDP[x]) continue;

          // Temporary tracker for THIS neighbor's specific contributions in this step
          const currentNeighborContributingSets: string[] = [];
          const currentNeighborExtendedPaths: string[][] = []; // Store paths

          for (const item of currentDP[x]) {
            // Check if myColor is already in the set
            if (!item.colors.has(myColor)) {

              const setStr = setToString(item.colors);

              // Mark globally for the accumulated step
              if (!contributingSets[x]) contributingSets[x] = [];
              contributingSets[x].push(setStr);

              // Mark locally for this specific step
              currentNeighborContributingSets.push(setStr);

              // Create new valid set
              const newColors = new Set(item.colors);
              newColors.add(myColor);

              const newPath = [...item.path, v]; // Extend path

              // New: Track path for visualization
              // We need to capture the *resulting* path so we can highlight it on the graph
              // item.path is the path in P_{i-1}(x). 
              // We just extended it to 'v'. So 'newPath' is the full path.
              if (currentNeighborContributingSets.includes(setStr)) {
                currentNeighborExtendedPaths.push(newPath);
              }

              // Avoid duplicates in nextDP
              const existing = nextDP[v].find(existing => {
                if (existing.colors.size !== newColors.size) return false;
                for (const c of newColors) if (!existing.colors.has(c)) return false;
                return true;
              });

              if (!existing) {
                nextDP[v].push({ colors: newColors, path: newPath });
              }
            }
          }

          // Push step for THIS neighbor
          // Highlight lines 7 (loop x), 8 (loop R), 9 (Update)
          if (currentNeighborContributingSets.length > 0) {
            // Pass ONLY this neighbor's contributions for highlighting specific arrows
            const stepContributing: Record<string, string[]> = { [x]: currentNeighborContributingSets };
            pushStep([7, 8, 9], `Checking neighbor ${x}: Found ${currentNeighborContributingSets.length} extendable sets.`, iter, i, currentDP, nextDP, nodeColors, v, undefined, stepContributing, x, currentNeighborExtendedPaths);
          } else {
            // Determine reason for failure
            const neighborSets = currentDP[x] || [];
            if (neighborSets.length === 0) {
              pushStep([7, 8], `Checking neighbor ${x}: No sets to extend (P${toSubscript(i - 1)}(${x}) is empty).`, iter, i, currentDP, nextDP, nodeColors, v, undefined, undefined, x);
            } else {
              pushStep([7, 8], `Checking neighbor ${x}: No extendable sets (all contain color {{color:${myColor}}}).`, iter, i, currentDP, nextDP, nodeColors, v, undefined, undefined, x);
            }
          }
        }

      }

      const prevDP = currentDP; // Keep reference to P_{i-1}
      currentDP = nextDP;
      pushStep(9, `Completed P${toSubscript(i)} for all nodes.`, iter, i, prevDP, currentDP, nodeColors);

      // Check for solution?
      if (i === 4) {
        for (const v in currentDP) {
          if (currentDP[v].length > 0) {
            const solution = currentDP[v][0]; // Take first solution
            pushStep(10, `Found path of length 4! ${solution.path.join('->')}`, iter, i, prevDP, currentDP, nodeColors, v, solution.path);
            return steps;
          }
        }
      }
    }
  }

  pushStep(1, "No path of length 4 found after 2 iterations.", 2, 4, {}, {}, {});
  return steps;
};

// --- HAMILTON PATH ---
export const generateHamiltonPathGraph = (width: number, height: number): Graph => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const labels = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

  // 3x3 Grid Layout
  const cols = 3;
  const rows = 3;
  const gridW = width * 0.7;
  const gridH = height * 0.5;
  const startX = (width - gridW) / 2;
  const startY = (height - gridH) / 2;
  const cellW = gridW / (cols - 1);
  const cellH = gridH / (rows - 1);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      nodes.push({
        id: labels[idx],
        label: labels[idx],
        x: startX + c * cellW,
        y: startY + r * cellH
      });
    }
  }

  // Define Maximal Planar Template (No crossings)
  // 1. Horizontal & Vertical Grid Edges
  // 2. Unidirectional Diagonals (Top-Left to Bottom-Right)
  const allowedNeighbors: Record<number, number[]> = {};
  for (let i = 0; i < 9; i++) allowedNeighbors[i] = [];

  const addAllowed = (u: number, v: number) => {
    if (!allowedNeighbors[u].includes(v)) {
      allowedNeighbors[u].push(v);
      allowedNeighbors[v].push(u);
    }
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = r * cols + c;

      // Right Neighbor
      if (c < cols - 1) addAllowed(u, u + 1);
      // Bottom Neighbor
      if (r < rows - 1) addAllowed(u, u + cols);
      // Bottom-Right Diagonal (Planar if consistent)
      if (r < rows - 1 && c < cols - 1) addAllowed(u, u + cols + 1);
    }
  }

  // Randomized DFS to find a Random Hamilton Path
  // Try multiple times if stuck (though on this small graph it's instant)
  let path: number[] = [];
  let found = false;

  // Helper: Shuffle array
  const shuffle = <T>(arr: T[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const findPath = (curr: number, visited: Set<number>, currentPath: number[]) => {
    if (found) return;

    visited.add(curr);
    currentPath.push(curr);

    if (currentPath.length === 9) {
      path = [...currentPath];
      found = true;
      return;
    }

    // Get neighbors and shuffle for randomness
    const candidates = [...allowedNeighbors[curr]];
    shuffle(candidates);

    for (const next of candidates) {
      if (!visited.has(next)) {
        findPath(next, visited, currentPath);
        if (found) return;
      }
    }

    // Backtrack
    visited.delete(curr);
    currentPath.pop();
  };

  let attempts = 0;
  while (!found && attempts < 100) {
    attempts++;
    const startNode = Math.floor(Math.random() * 9);
    findPath(startNode, new Set(), []);
  }

  // Fallback if DFS fails (unlikely on 3x3) -> distinct nodes in sequence
  if (!found) path = [0, 1, 2, 5, 4, 3, 6, 7, 8];

  // Convert Path to Edges
  const addedKeys = new Set<string>();
  const addEdgeToGraph = (uIdx: number, vIdx: number) => {
    const u = labels[uIdx];
    const v = labels[vIdx];
    const key = u < v ? `${u}-${v}` : `${v}-${u}`;
    if (!addedKeys.has(key)) {
      edges.push({ source: u, target: v, weight: 1 });
      addedKeys.add(key);
    }
  };

  for (let i = 0; i < path.length - 1; i++) {
    addEdgeToGraph(path[i], path[i + 1]);
  }

  // Add Random Noise Edges (Planar Only)
  // We want "fewer edges", so maybe ~12 total edges (Path is 8). Add 4 random.
  const targetExtra = 4;
  let extraCount = 0;
  attempts = 0;

  // Collect all possible allowed edges that are not in path
  const potentialExtras: [number, number][] = [];
  for (let u = 0; u < 9; u++) {
    for (const v of allowedNeighbors[u]) {
      if (u < v) { // Avoid duplicates
        const uId = labels[u];
        const vId = labels[v];
        const key = uId < vId ? `${uId}-${vId}` : `${vId}-${uId}`;
        if (!addedKeys.has(key)) {
          potentialExtras.push([u, v]);
        }
      }
    }
  }

  shuffle(potentialExtras);

  for (const [u, v] of potentialExtras) {
    if (extraCount >= targetExtra) break;
    addEdgeToGraph(u, v);
    extraCount++;
  }

  return { nodes, edges, isDirected: false, hasUniqueWeights: false };
};

export const calculateHamiltonPathSteps = (graph: Graph): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  let stepCounter = 0;

  const n = graph.nodes.length;
  // Sort nodeIds for deterministic order
  const nodeIds = graph.nodes.map(n => n.id).sort((a, b) => a.localeCompare(b));
  const idMap: Record<string, number> = {};
  nodeIds.forEach((id, i) => idMap[id] = i);

  const adj: Record<string, string[]> = {};
  nodeIds.forEach(id => adj[id] = []);
  graph.edges.forEach(e => {
    adj[e.source].push(e.target);
    adj[e.target].push(e.source);
  });
  // Sort adjacency lists
  Object.keys(adj).forEach(k => adj[k].sort((a, b) => a.localeCompare(b)));

  let dpPrev: Record<string, string[]> = {};
  let dpCurr: Record<string, string[]> = {};

  // Internal DP state: dp[mask][endNode] = boolean
  const dp: boolean[][] = Array(1 << n).fill(false).map(() => Array(n).fill(false));
  // Parent pointer for path reconstruction: parent[mask][endNode] = prevNodeIdx
  const parent: number[][] = Array(1 << n).fill(0).map(() => Array(n).fill(-1));

  const formatSet = (mask: number): string => {
    const subset: string[] = [];
    for (let i = 0; i < n; i++) {
      if ((mask >> i) & 1) subset.push(nodeIds[i]);
    }
    return `{${subset.join(',')}}`;
  };

  const reconstructPath = (endNodeIdx: number, mask: number): string[] => {
    const path: string[] = [];
    let curr = endNodeIdx;
    let currMask = mask;
    // Safety break to prevent infinite loops if logic errs
    let safe = 0;
    while (curr !== -1 && safe < n + 1) {
      path.push(nodeIds[curr]);
      const prev = parent[currMask][curr];
      if (prev === -1) break;

      currMask = currMask & ~(1 << curr);
      curr = prev;
      safe++;
    }
    return path.reverse();
  };

  const pushStep = (
    line: number,
    desc: string,
    s: number,
    currentDP: Record<string, string[]>,
    prevDP: Record<string, string[]>,
    highlightNode?: string,
    highlightNeighbor?: string,
    activeSets?: Record<string, string[]>,
    prevActiveSets?: Record<string, string[]>,
    currentPath?: string[]
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {}, parents: {}, discoveryTimes: {}, finishTimes: {}, edgeClassifications: {}, mstEdges: [], queue: [], stack: [], processedSet: [],
      currentNodeId: highlightNode || null, currentNeighborId: highlightNeighbor || null, activeEdge: null,
      hamiltonPathSubsetSize: s,
      hamiltonPathDP: JSON.parse(JSON.stringify(currentDP)),
      hamiltonPathDPPrev: JSON.parse(JSON.stringify(prevDP)),
      hamiltonPathActiveSets: activeSets,
      hamiltonPathPrevActiveSets: prevActiveSets,
      path: currentPath
    });
  };

  // Init
  nodeIds.forEach(id => {
    dpPrev[id] = [];
    dpCurr[id] = [];
  });

  const getSubsets = (size: number): number[] => {
    const masks: number[] = [];
    const combinations = (k: number, start: number, mask: number) => {
      if (k === 0) {
        masks.push(mask | 1);
        return;
      }
      for (let i = start; i < n; i++) {
        combinations(k - 1, i + 1, mask | (1 << i));
      }
    };
    combinations(size - 1, 1, 0);
    return masks;
  };

  // --- BASE CASE (s=2) ---
  const s2 = 2;
  pushStep(0, "for all S with |S| = 2", s2, dpPrev, dpPrev);

  const subsets2 = getSubsets(2);
  const dp2: Record<string, string[]> = {};
  nodeIds.forEach(id => dp2[id] = []);
  let foundBase = 0;

  for (const mask of subsets2) {
    let xIdx = -1;
    for (let i = 1; i < n; i++) {
      if ((mask >> i) & 1) {
        xIdx = i;
        break;
      }
    }
    if (xIdx !== -1) {
      const u = nodeIds[0]; // "1"
      const v = nodeIds[xIdx];
      if (adj[u].includes(v)) {
        dp[mask][xIdx] = true;
        // Predecessor of xIdx is node 0 ("1") in the mask {1, x}
        // When we backtrack: curr=x, mask={1,x} -> prev=0.
        // Then curr=0, mask={1}. parent[1][0] is -1. Stops.
        parent[mask][xIdx] = 0;

        dp2[v].push(formatSet(mask));
        foundBase++;
      }
    }
  }
  dpPrev = dp2;
  pushStep(1, `Computed P[S,x] for |S|=2. Found ${foundBase} base paths.`, s2, dpPrev, {});

  // --- MAIN LOOP (s=3 to n) ---
  for (let s = 3; s <= n; s++) {
    pushStep(2, `Iteration s = ${s}`, s, {}, dpPrev);
    dpCurr = {};
    nodeIds.forEach(id => dpCurr[id] = []);

    const subsets = getSubsets(s);

    // Loop through NODES first (as per user request "if we are at node x")
    // Skip node 0 (start node) as destination
    for (let xIdx = 1; xIdx < n; xIdx++) {
      const xId = nodeIds[xIdx];

      // Find all subsets of size s that contain xId
      const relevantMasks = subsets.filter(m => (m >> xIdx) & 1);

      const validExtensions: {
        mask: number,
        prevMask: number,
        neighbor: string,
        neighborIdx: number
      }[] = [];

      // Check for ANY valid extension first
      for (const mask of relevantMasks) {
        const prevMask = mask & ~(1 << xIdx);

        // Iterate Neighbors
        const neighbors = adj[xId];
        for (const nbrId of neighbors) {
          const nbrIdx = idMap[nbrId];
          if (nbrIdx === 0) continue; // x' != 1

          // Check if neighbor is in S\{x}
          if ((prevMask >> nbrIdx) & 1) {
            // Check if P[S\{x}, neighbors] is true
            if (dp[prevMask][nbrIdx]) {
              validExtensions.push({
                mask,
                prevMask,
                neighbor: nbrId,
                neighborIdx: nbrIdx
              });
              // Just finding one valid path for this Mask is enough to make P[S,x] true
              // But we might want to capture "reason" for all masks?
              // Usually one witness is enough per S.
              break;
            }
          }
        }
      }

      if (validExtensions.length === 0) {
        // Failure Step: No sets found for this node
        pushStep(5, `Node ${xId}: No subsets S (size ${s}) found where P[S, ${xId}] is true.`, s, dpCurr, dpPrev, xId);
      } else {
        // Success Steps: Show each one
        for (const item of validExtensions) {
          const setStr = formatSet(item.mask);
          const prevSetStr = formatSet(item.prevMask);
          const neighbor = item.neighbor;

          // Update DP and Parent
          dp[item.mask][xIdx] = true;
          parent[item.mask][xIdx] = item.neighborIdx;

          dpCurr[xId].push(setStr);

          // Reconstruct Path for visualization
          const reconstructedPath = reconstructPath(xIdx, item.mask);

          pushStep(
            5,
            `Node ${xId}: Found P[${setStr}, ${xId}] via neighbor ${neighbor} (from P[${prevSetStr}, ${neighbor}]).`,
            s,
            dpCurr,
            dpPrev,
            xId,
            neighbor,
            { [xId]: [setStr] }, // Current Set Purple
            { [neighbor]: [prevSetStr] }, // Prev Set Purple (row of neighbor)
            reconstructedPath
          );
        }
      }
    }

    dpPrev = JSON.parse(JSON.stringify(dpCurr));
  }

  // --- FINAL CHECK ---
  const sFinal = n;
  pushStep(6, `Final Check: s=${n}`, sFinal, dpPrev, {});

  const fullMask = (1 << n) - 1;
  const neighborsOf1 = adj[nodeIds[0]];

  for (const nbrId of neighborsOf1) {
    const nbrIdx = idMap[nbrId];
    if (dp[fullMask][nbrIdx]) {
      const fullPath = reconstructPath(nbrIdx, fullMask);
      // The path found ends at nbrId. But it is a Hamiltonian Cycle if connected to 1.
      // So the full cycle is fullPath + "1".
      // But step.path usually visualizes the path.
      // We can append start node to show the cycle.
      const cyclePath = [...fullPath, nodeIds[0]];

      pushStep(6, `P[[n], ${nbrId}] is True AND ${nbrId} ∈ N(1). Hamiltonian Cycle Found!`, sFinal, dpPrev, {}, nbrId, undefined, undefined, undefined, cyclePath);
      return steps;
    }
  }

  pushStep(7, "No Hamiltonian Cycle found.", sFinal, dpPrev, {});
  return steps;
};

// --- MINIMUM EDGE CUT (Karger's Algorithm) ---

export const generateMinEdgeCutGraph = (width: number, height: number): Graph => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const rows = 3;
  const cols = 4;
  // Use slightly smaller grid to leave margin
  const marginX = 80;
  const marginY = 80;
  const availWidth = width - 2 * marginX;
  const availHeight = height - 2 * marginY;
  const xSpacing = availWidth / (cols - 1);
  const ySpacing = availHeight / (rows - 1) - 30;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = `${r * cols + c}`;
      nodes.push({
        id,
        x: marginX + xSpacing * c,
        y: marginY + ySpacing * r,
        label: id
      });
    }
  }

  // Grid Edges
  const baseEdges: Edge[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = `${r * cols + c}`;
      // Right
      if (c < cols - 1) {
        const v = `${r * cols + c + 1}`;
        baseEdges.push({ source: u, target: v, weight: 1, id: `e-${u}-${v}-0` });
      }
      // Down
      if (r < rows - 1) {
        const v = `${(r + 1) * cols + c}`;
        baseEdges.push({ source: u, target: v, weight: 1, id: `e-${u}-${v}-0` });
      }
    }
  }

  // Add Multi-edges
  // Use up to 3 edges between same two nodes (so add 0, 1, or 2 duplicates)
  baseEdges.forEach(e => {
    edges.push(e);
    // Randomly decide to add duplicates
    // Bias towards adding some to make it interesting, but planar. 
    // Duplicating edges keeps planarity.
    const duplicates = Math.random() < 0.6 ? (Math.random() < 0.5 ? 1 : 2) : 0;
    for (let k = 0; k < duplicates; k++) {
      edges.push({ ...e, id: `e-${e.source}-${e.target}-${k + 1}` });
    }
  });

  return { nodes, edges, isDirected: false };
};

export const calculateMinEdgeCutSteps = (originalGraph: Graph): AlgorithmStep[] => {
  const steps: AlgorithmStep[] = [];
  let stepCounter = 0;
  let overallMinCut = Infinity;

  const pushStep = (
    line: number,
    desc: string,
    currentGraph: { nodes: Node[], edges: Edge[] },
    minCutIter: number,
    currentCutVal: number | undefined,
    activeEdge?: { source: string, target: string, id?: string },
    contractedA?: string,
    contractedB?: string,
    autoAdvance?: boolean
  ) => {
    steps.push({
      stepId: stepCounter++,
      lineNumber: line,
      description: desc,
      distances: {}, parents: {}, discoveryTimes: {}, finishTimes: {}, edgeClassifications: {}, mstEdges: [],
      queue: [], stack: [], processedSet: [],
      currentNodeId: contractedA || null, currentNeighborId: contractedB || null, activeEdge: activeEdge || null,
      autoAdvance: autoAdvance || false,
      minCutGraphState: JSON.parse(JSON.stringify(currentGraph)),
      minCutIteration: minCutIter,
      minCutVal: currentCutVal,
      overallMinCutVal: overallMinCut === Infinity ? undefined : overallMinCut,
      contractedNodeA: contractedA,
      contractedNodeB: contractedB
    });
  };


  pushStep(0, "Initialize min_cut = ∞", originalGraph, 0, undefined);

  // 3 Iterations
  for (let iter = 1; iter <= 3; iter++) {
    pushStep(1, `Iteration ${iter}: Start with original graph`, originalGraph, iter, undefined);

    // Correct Reset: Always start fresh from original graph
    // But we need a mutable working copy
    // Note: Node objects (x,y) will be modified during contraction animation.
    // So we must deep clone the original for the working set
    let currentNodes = originalGraph.nodes.map(n => ({ ...n }));
    let currentEdges = originalGraph.edges.map(e => ({ ...e }));

    pushStep(2, "G' ← G", { nodes: currentNodes, edges: currentEdges }, iter, undefined);

    while (currentNodes.length > 2) {
      // Pick random edge
      const edgeIdx = Math.floor(Math.random() * currentEdges.length);
      const edgeToContract = currentEdges[edgeIdx];
      const uId = edgeToContract.source;
      const vId = edgeToContract.target;

      // Highlight Edge
      // We need to pass the *current state*
      pushStep(
        4,
        `Pick random edge (${uId}, ${vId})`,
        { nodes: currentNodes, edges: currentEdges },
        iter,
        undefined,
        { source: uId, target: vId, id: edgeToContract.id }
      );

      // Phase 1: Animate Merge - Move BOTH nodes to midpoint
      // Edges will visually move with them. The edge (u,v) will shrink to a point (hiding self-loop).
      const uNode = currentNodes.find(n => n.id === uId)!;
      const vNode = currentNodes.find(n => n.id === vId)!;

      const midX = (uNode.x + vNode.x) / 2;
      const midY = (uNode.y + vNode.y) / 2;

      // Create a temporary state where nodes are moved but not yet merged structure-wise
      const moveStateNodes = currentNodes.map(n => {
        if (n.id === uId || n.id === vId) {
          return { ...n, x: midX, y: midY };
        }
        return n;
      });

      // We use the SAME edges for this visual step. 
      // Edges connected to u/v will automatically draw to the new node positions.
      pushStep(
        5,
        `Contracting (${uId}, ${vId})...`,
        { nodes: moveStateNodes, edges: currentEdges },
        iter,
        undefined,
        { source: uId, target: vId, id: edgeToContract.id }, // Keep active edge highlighted red as it shrinks
        uId, vId,
        true // Auto Advance to next step (The Merge)
      );

      // Phase 2: Logical Contraction (The Merge)
      // 1. Remove v
      // 2. Update u's label and position (explicitly set to mid)
      // 3. Remove self-loops

      const newNodes = currentNodes
        .filter(n => n.id !== vId)
        .map(n => {
          if (n.id === uId) {
            return { ...n, x: midX, y: midY, label: `${n.label},${vNode.label}` };
          }
          return n;
        });

      let newEdges = currentEdges.map(e => {
        let s = e.source;
        let t = e.target;
        if (s === vId) s = uId;
        if (t === vId) t = uId;
        return { ...e, source: s, target: t };
      });

      newEdges = newEdges.filter(e => e.source !== e.target);

      currentNodes = newNodes;
      currentEdges = newEdges;

      pushStep(
        5,
        `Contracted ${vId} into ${uId}.`,
        { nodes: currentNodes, edges: currentEdges },
        iter,
        undefined,
        undefined,
        uId // Only u stays highlighted
      );
    }

    // Count cut
    const cutSize = currentEdges.length;
    pushStep(6, `Only 2 nodes left. Cut size: ${cutSize}`, { nodes: currentNodes, edges: currentEdges }, iter, cutSize);

    if (cutSize < overallMinCut) {
      overallMinCut = cutSize;
      pushStep(7, `New Minimum Cut Found: ${overallMinCut}`, { nodes: currentNodes, edges: currentEdges }, iter, cutSize);
    } else {
      pushStep(7, `Min Cut remains ${overallMinCut}`, { nodes: currentNodes, edges: currentEdges }, iter, cutSize);
    }
  }

  pushStep(8, `Algorithm Finished. Overall Minimum Cut: ${overallMinCut}`, originalGraph, 3, overallMinCut);

  return steps;
};
