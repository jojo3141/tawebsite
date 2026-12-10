
import React from 'react';
import { Graph, AlgorithmStep, AlgorithmType, EdgeType, PrimMode, PrimPQType } from '@/types/graph';
import { motion } from 'framer-motion';
import { useAlgorithmsTheme } from '@/context/AlgorithmsThemeContext';

interface GraphCanvasProps {
  graph: Graph;
  currentStep: AlgorithmStep;
  width: number;
  height: number;
  algorithm: AlgorithmType;
  primMode?: PrimMode;
  primPQType?: PrimPQType;
}

const GraphCanvas: React.FC<GraphCanvasProps> = ({ graph: initialGraph, currentStep, width, height, algorithm, primMode, primPQType }) => {
  const { theme } = useAlgorithmsTheme();
  const isLight = theme === 'light';
  
  // For MINIMUM_EDGE_CUT and METRIC_TSP, use the step's graph state snapshot for animation
  const graph = React.useMemo(() => {
    if (algorithm === AlgorithmType.MINIMUM_EDGE_CUT && currentStep.minCutGraphState) {
      return { ...currentStep.minCutGraphState, isDirected: false } as Graph;
    }
    if ((algorithm === AlgorithmType.METRIC_TSP || algorithm === AlgorithmType.METRIC_TSP_15) && currentStep.metricTspGraphState) {
      return { ...currentStep.metricTspGraphState } as Graph;
    }
    return initialGraph;
  }, [algorithm, currentStep.minCutGraphState, currentStep.metricTspGraphState, initialGraph]);


  // Determine colors based on state
  const multiEdgeInfo = React.useMemo(() => {
    if (algorithm !== AlgorithmType.MINIMUM_EDGE_CUT) return null;
    const counts = new Map<string, number>();
    
    // First pass: count total edges between pairs
    graph.edges.forEach(e => {
        const key = [e.source, e.target].sort().join('-');
        counts.set(key, (counts.get(key) || 0) + 1);
    });
    
    // Second pass: assign index
    const info = new Map<number, { index: number, total: number }>();
    const currentCounts = new Map<string, number>();
    
    graph.edges.forEach((e, i) => {
        const key = [e.source, e.target].sort().join('-');
        const k = currentCounts.get(key) || 0;
        currentCounts.set(key, k + 1);
        const total = counts.get(key) || 1;
        info.set(i, { index: k, total });
    });
    
    return info;
  }, [graph, algorithm]);

  // SPECIAL RENDERER: FINDING DUPLICATES
  if (algorithm === AlgorithmType.FINDING_DUPLICATES_HASH) {
    const dataset = currentStep.findingDuplicatesDataset || [];
    const tuples = currentStep.findingDuplicatesTuples || [];
    const activeIndex = currentStep.findingDuplicatesActiveIndex ?? -1;
    const compareIndices = currentStep.findingDuplicatesCompareIndices;
    return (
      <div 
        className="w-full p-6 flex flex-col gap-8 overflow-y-auto"
        style={{ height }}
      >
        {/* Dataset View */}
        <div>
           <h3 className="text-sm font-bold text-slate-400 mb-3 uppercase tracking-wider">Dataset D</h3>
           <div className="flex gap-2 overflow-x-auto pb-2 pt-2 px-2">
              {dataset.map((s, i) => {
                 const isDuplicate = currentStep.lineNumber === 9 && Boolean(compareIndices && (currentStep.findingDuplicatesTuples?.[compareIndices[0]]?.originalIndex === i || currentStep.findingDuplicatesTuples?.[compareIndices[1]]?.originalIndex === i));
                 const isActive = activeIndex === i;
                 // Highlight if this specific index is involved in a comparison AND we are at the string comparison step
                 const isBeingCompared = !isDuplicate && Boolean(compareIndices && (currentStep.lineNumber === 7 || currentStep.lineNumber === 8) && (currentStep.findingDuplicatesTuples?.[compareIndices[0]]?.originalIndex === i || currentStep.findingDuplicatesTuples?.[compareIndices[1]]?.originalIndex === i));
                 
                 return (
                   <div 
                      key={i} 
                      className={`relative p-1 pt-3 rounded-md border flex flex-col items-center shadow-sm transition-all duration-300 min-w-[2.5rem] shrink-0
                        ${isDuplicate ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200' : 
                          isActive ? 'bg-indigo-500/30 border-indigo-400 text-indigo-100 scale-105' :
                          isBeingCompared ? 'bg-yellow-500/20 border-yellow-500 text-yellow-200' :
                          'bg-slate-800 border-slate-700 text-slate-300'}
                      `}
                   >
                      <span className="text-[9px] absolute top-0.5 left-1 text-slate-500 font-mono leading-none">{i}</span>
                      <span className="text-xs font-bold font-mono tracking-wider">{s}</span>
                   </div>
                 );
              })}
           </div>
        </div>

        {/* Tuples View (L) */}
        <div className="flex flex-col">
            <h3 className="text-sm font-bold text-slate-400 mb-3 uppercase tracking-wider flex justify-between">
                <span>List L: (Hash, Index)</span>
            </h3>
            
            {tuples.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-slate-600 italic">
                    List L is empty
                </div>
            ) : (
                <div className="flex flex-wrap gap-1 content-start">
                    {tuples.map((t, idx) => {
                        // Check if this tuple represents a found duplicate in the current step
                        const isConfirmedDuplicate = currentStep.lineNumber === 9 && Boolean(compareIndices && compareIndices.includes(idx));
                        // Check if this tuple is being compared
                        const isComparing = !isConfirmedDuplicate && Boolean(compareIndices && compareIndices.includes(idx));
                        const isActive = activeIndex === t.originalIndex; // Only true during creation phase really

                        return (
                            <motion.div 
                                layout
                                key={`${t.originalIndex}-${t.hash}`} // Key stability important for sort animation
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className={`
                                    flex items-center gap-0 px-1 py-1 rounded border font-mono text-xs min-w-[40px] justify-center transition-colors duration-300
                                    ${isComparing ? 'bg-yellow-500/20 border-yellow-500 text-yellow-100 ring-1 ring-yellow-500/50' : 
                                      isConfirmedDuplicate ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200' :
                                      isActive ? 'bg-indigo-500/30 border-indigo-400 text-white' : 
                                      'bg-slate-800 border-slate-700 text-slate-300'}
                                `}
                            >
                                <span className="text-slate-400">(</span>
                                <span className="font-bold text-sky-400">{t.hash}</span>
                                <span className="text-slate-400">,</span>
                                <span className="text-slate-400 ml-0.5">{t.originalIndex}</span>
                                <span className="text-slate-400">)</span>
                            </motion.div>
                        );
                    })}
                </div>
            )}
        </div>

        {/* Found Duplicates View */}
        <div>
            <h3 className="text-sm font-bold text-slate-400 mb-3 uppercase tracking-wider">
                Found Duplicates
            </h3>
            {(!currentStep.findingDuplicatesFoundPairs || currentStep.findingDuplicatesFoundPairs.length === 0) ? (
                <div className="text-slate-600 italic text-xs">
                    No duplicates found yet
                </div>
            ) : (
                <div className="flex flex-wrap gap-2">
                    {currentStep.findingDuplicatesFoundPairs.map(([idx1, idx2], i) => {
                        const s = dataset[idx1];
                        return (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                key={`${idx1}-${idx2}-${i}`}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-emerald-500/20 border border-emerald-500 text-emerald-200 font-mono text-xs font-bold shadow-sm"
                            >
                                <span>({idx1}, {idx2})</span>
                                <span className="text-slate-400 font-normal">&quot;{s}&quot;</span>
                            </motion.div>
                        );
                    })}
                </div>
            )}
        </div>
      </div>
    );
  }

  // SPECIAL RENDERER: BLOOM FILTER
  if (algorithm === AlgorithmType.BLOOM_FILTER) {
    const dataset = currentStep.findingDuplicatesDataset || [];
    const bitVector = currentStep.bloomFilterBitVector || new Array(16).fill(0);
    const potentialDuplicates = currentStep.bloomFilterPotentialDuplicates || [];
    const activeHashes = currentStep.bloomFilterActiveHashes || [];
    const currentIndex = currentStep.bloomFilterCurrentElementIndex ?? -1;
    const confirmedDuplicates = currentStep.processedSet || []; // IDs of real duplicates
    // We need to track false positives too, but processedSet only stores confirmed ones?
    // In my logic above, confirmedDuplicates are stored as indices in processedSet.
    // That works. For false positives, we might need to infer or check description?
    // Actually, let's just use the current step description or some state to know if we are verifying.
    // Or simpler: Color them based on verification status if verification has happened.
    // If we are at the end (L7+), we can deduce status.
    // Simplified: If currentStep.lineNumber >= 7, we can check.
    
    // For visualization consistency, let's just reuse the dataset display logic partially.
    
    return (
        <div 
          className="w-full p-6 flex flex-col gap-6 overflow-y-auto"
          style={{ height }}
        >
            {/* 1. Dataset D */}
            <div>
                <h3 className="text-sm font-bold text-slate-400 mb-2 uppercase tracking-wider">Dataset D</h3>
                <div className="flex gap-2 overflow-x-auto pb-2 pt-2 px-2">
                    {dataset.map((s, i) => {
                        const isActive = currentIndex === i;
                        // Use confirmedDuplicates (indices) to mark real ones green? Or maybe mark them as "Processed"?
                        // Let's mark the "Verified Real Duplicates" in the end.
                        // User Request: Highlight ALL occurrences of a duplicate in green, not just the second one.
                        // logic: Get the string values that are confirmed duplicates, then check if current s is one of them.
                        const confirmedDuplicateValues = confirmedDuplicates.map(idx => dataset[parseInt(idx)]);
                        const isConfirmedReal = confirmedDuplicateValues.includes(s);
                        
                        return (
                            <div 
                                key={i} 
                                className={`relative p-1 pt-3 rounded-md border flex flex-col items-center shadow-sm transition-all duration-300 min-w-[2.5rem] shrink-0
                                    ${isActive ? 'bg-indigo-500/30 border-indigo-400 text-indigo-100 scale-105 ring-2 ring-indigo-500/50' : 
                                      isConfirmedReal ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200' :
                                      'bg-slate-800 border-slate-700 text-slate-300'}
                                `}
                            >
                                <span className="text-[9px] absolute top-0.5 left-1 text-slate-500 font-mono leading-none">{i}</span>
                                <span className="text-xs font-bold font-mono tracking-wider">{s}</span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* 2. Bit Vector M */}
            <div>
                <h3 className="text-sm font-bold text-slate-400 mb-2 uppercase tracking-wider flex justify-between">
                    <span>Bit Vector M</span>
                </h3>
                <div className="flex gap-1 overflow-x-auto pb-2 pt-2 px-2">
                    {bitVector.map((bit, i) => {
                        const isActiveHash = activeHashes.includes(i);
                        // If it is 1, is it newly set?
                        // We can't easily tell "newly set" without prev step, but activeHash + bit=1 usually implies it.
                        
                         return (
                            <div 
                                key={i}
                                className={`
                                    relative w-7 h-9 flex items-center justify-center rounded border transition-all duration-300
                                    ${isActiveHash ? 'ring-2 ring-yellow-400 z-10 scale-110' : ''}
                                    ${bit === 1 
                                        ? (isActiveHash ? 'bg-yellow-500/40 border-yellow-400 text-yellow-100' : 'bg-blue-600/30 border-blue-500 text-blue-100') 
                                        : 'bg-slate-800 border-slate-700 text-slate-500'}
                                `}
                            >
                                <span className="text-[9px] absolute top-0.5 left-1 opacity-50 font-mono leading-none">{i}</span>
                                <span className="text-sm font-bold font-mono">{bit}</span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* 3. List L (Potential Duplicates) */}
             <div className="flex-1 flex flex-col">
                <h3 className="text-sm font-bold text-slate-400 mb-2 uppercase tracking-wider">
                    List L (Potential Duplicates)
                </h3>
                
                {potentialDuplicates.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-slate-600 italic border border-dashed border-slate-800 rounded-lg h-24">
                        List L is empty
                    </div>
                ) : (
                    <div className="flex flex-wrap gap-2 content-start">
                        {potentialDuplicates.map((s, idx) => {
                            // Determine status if in verification phase
                            // We need access to the original index of this potential duplicate to verify against processedSet.
                            // The string 's' is not unique enough if we have identical strings.
                            // We might need to store {string, originalIndex} in potentialDuplicates list too?
                            // In my hashUtils implementation, I pushed just the string `s`.
                            // Let's rely on the fact that we iterate consecutively.
                            // But for visualization, it's better to verify correctly.
                            // VISUAL TRICK: 
                            // If we are at Step 8 (verification), let's check the description?
                            // Or simpler: Just render them. The "Verified" boxes will appear in description.
                            // Actually, I can check if this specific string (at this L-index) is confirmed.
                            // But I don't have the original index mappings easily here without modifying state.
                            // Let's just render the strings simply for now.
                            
                            return (
                                <motion.div 
                                    layout
                                    key={`${idx}-${s}`}
                                    initial={{ opacity: 0, scale: 0.8 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className="flex items-center justify-center px-3 py-1.5 rounded border border-slate-600 bg-slate-800 text-slate-200 font-mono text-xs min-w-[3rem]"
                                >
                                    {s}
                                </motion.div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
  }
  const NODE_RADIUS = (algorithm === AlgorithmType.TARJAN || algorithm === AlgorithmType.EULER || algorithm === AlgorithmType.EULER_AD || algorithm === AlgorithmType.GREEDY_MATCHING || algorithm === AlgorithmType.HOPCROFT_KARP || algorithm === AlgorithmType.FORD_FULKERSON || algorithm === AlgorithmType.HAMILTON_PATH || algorithm === AlgorithmType.FINDING_DUPLICATES_FLOYD) ? 14 : 18;
  const showArrows = graph.isDirected !== false;
  const isMstAlgo = algorithm === AlgorithmType.PRIM || algorithm === AlgorithmType.KRUSKAL;
  const isNodeHighlightDisabled = algorithm === AlgorithmType.KRUSKAL;
  const isFordFulkerson = algorithm === AlgorithmType.FORD_FULKERSON;

  const getNodeRadius = (node: { id: string, label: string }) => {
    if (algorithm === AlgorithmType.MINIMUM_EDGE_CUT && node.label) {
         const count = node.label.split(',').length;
         return 18 + 4.25 * (count - 1);
    }
    if (algorithm === AlgorithmType.SMALLEST_ENCLOSING_DISK && currentStep.pointWeights) {
         return 4;
    }
    if (algorithm === AlgorithmType.JARVIS_WRAP || algorithm === AlgorithmType.LOCAL_REPAIR) {
         return 6;
    }
    if (algorithm === AlgorithmType.METRIC_TSP || algorithm === AlgorithmType.METRIC_TSP_15) {
         return 8;
    }
    return NODE_RADIUS;
  };



  const getNodeColor = (nodeId: string) => {
    const defaultNodeColor = isLight ? '#ffffff' : '#64748b';
    const visitedIdleColor = isLight ? '#f1f5f9' : '#cbd5e1';
    const greenColor = isLight ? '#16a34a' : '#22c55e';
    const redColor = isLight ? '#dc2626' : '#ef4444';
    const blueColor = isLight ? '#2563eb' : '#3b82f6';
    const purpleColor = isLight ? '#9333ea' : '#a855f7';
    const yellowColor = isLight ? '#f59e0b' : '#eab308';
    const cyanColor = isLight ? '#0891b2' : '#06b6d4';
    const orangeColor = isLight ? '#ea580c' : '#f97316';

    // KRUSKAL: Nodes never highlight
    if (isNodeHighlightDisabled) return defaultNodeColor;

    // FORD-FULKERSON
    if (isFordFulkerson) {
        if (nodeId === 's') return greenColor;
        if (nodeId === 't') return redColor;
        
        // Final Min-Cut Visualization
        if (currentStep.minCutSetS) {
            const isInS = currentStep.minCutSetS.includes(nodeId);
            return isInS ? greenColor : redColor;
        }

        // Highlight active nodes in path?
        if (currentStep.path && currentStep.path.includes(nodeId)) return blueColor;
        return defaultNodeColor;
    }

    // BELLMAN_FORD Override: Highlight v in Yellow and incoming neighbors u in Blue
    if (algorithm === AlgorithmType.BELLMAN_FORD) {
        if (currentStep.currentNodeId === nodeId) return yellowColor;
        if (currentStep.activeEdges?.some(e => e.source === nodeId || e.target === nodeId)) {
            return blueColor;
        }
        if (currentStep.activeEdge && (nodeId === currentStep.activeEdge.source || nodeId === currentStep.activeEdge.target)) {
            return blueColor;
        }
    }

    // FLOYD-WARSHALL: Always mark disallowed intermediate nodes (> i) slightly red
    if (algorithm === AlgorithmType.FLOYD_WARSHALL && currentStep.floydWarshall) {
        const fw = currentStep.floydWarshall;
        if (fw.forbiddenNodes.includes(nodeId)) {
            return isLight ? '#fecaca' : '#7f2c33';
        }
        if (fw.iNode === nodeId) {
            return yellowColor;
        }
        return defaultNodeColor;
    }

    // JOHNSON: Node z is always purple; highlight source during Dijkstra (do not highlight endpoints during reweighting)
    if (algorithm === AlgorithmType.JOHNSON && currentStep.johnson) {
        const j = currentStep.johnson;
        if (nodeId === 'z') return purpleColor;
        if (j.phase === 'DIJKSTRA') {
            if (nodeId === j.activeSource) return yellowColor;
            if (j.dijkstraDistances && j.dijkstraDistances[nodeId] !== undefined && j.dijkstraDistances[nodeId] !== Infinity) {
                return visitedIdleColor;
            }
        }
        return defaultNodeColor;
    }

    // TARJAN: Highlight Articulation Points in Red
    if (algorithm === AlgorithmType.TARJAN && currentStep.articulationPoints?.includes(nodeId)) {
        return redColor;
    }

    // MATCHING ALGORITHM: GREEDY
    if (algorithm === AlgorithmType.GREEDY_MATCHING) {
        const isMatched = currentStep.processedSet?.includes(nodeId);
        return isMatched ? purpleColor : defaultNodeColor;
    }

    // MATCHING ALGORITHM: HOPCROFT-KARP
    if (algorithm === AlgorithmType.HOPCROFT_KARP) {
        const isInLayer = currentStep.hopcroftLayers && Object.values(currentStep.hopcroftLayers).some(layer => layer.includes(nodeId));
        
        if (currentStep.processedSet?.includes(nodeId) || isInLayer) {
            return nodeId.startsWith('A') ? blueColor : orangeColor;
        }
        
        return defaultNodeColor;
    }

    // GRAPH COLORING ALGORITHMS
    if (algorithm === AlgorithmType.GREEDY_COLORING || algorithm === AlgorithmType.SMALLEST_LAST_COLORING) {
        if (currentStep.nodeColors && currentStep.nodeColors[nodeId]) {
            const colorIndex = currentStep.nodeColors[nodeId];
            const colors = isLight
              ? ['#dc2626', '#ea580c', '#d97706', '#16a34a', '#0891b2', '#2563eb']
              : ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6'];
            return colors[(colorIndex - 1) % colors.length];
        }
        return defaultNodeColor;
    }

    // LONG PATH ALGORITHM
    if (algorithm === AlgorithmType.LONG_PATH) {
        if (currentStep.nodeColors && currentStep.nodeColors[nodeId]) {
            const colors = isLight
              ? ['#dc2626', '#ea580c', '#d97706', '#16a34a', '#0891b2']
              : ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4'];
            return colors[currentStep.nodeColors[nodeId] - 1] || defaultNodeColor;
        }
        return defaultNodeColor;
    }
    
    // SMALLEST ENCLOSING DISK
    if (algorithm === AlgorithmType.SMALLEST_ENCLOSING_DISK) {
         if (currentStep.sedOutliers?.includes(nodeId)) return redColor;
         if (currentStep.sedSampleQ?.includes(nodeId)) return cyanColor;
         return defaultNodeColor;
    }

    if (algorithm === AlgorithmType.JARVIS_WRAP || algorithm === AlgorithmType.LOCAL_REPAIR) {
         if (currentStep.currentPoint === nodeId) return redColor;
         if (currentStep.nextPointCandidate === nodeId) return purpleColor;
         if (currentStep.checkingPoint === nodeId) return yellowColor;
         if (currentStep.hull?.includes(nodeId)) return greenColor;
         return defaultNodeColor;
    }

    // HAMILTON PATH
    if (algorithm === AlgorithmType.HAMILTON_PATH) {
        if (currentStep.currentNodeId === nodeId) return yellowColor;
        if (currentStep.currentNeighborId === nodeId) return blueColor;
        return defaultNodeColor;
    }

    // FLOYD CYCLE FINDING
    if (algorithm === AlgorithmType.FINDING_DUPLICATES_FLOYD && currentStep.findingDuplicatesFloyd) {
        const { igel, hase } = currentStep.findingDuplicatesFloyd;
        const nodeIdNum = parseInt(nodeId);
        if (hase === nodeIdNum && igel === nodeIdNum) return '#ffffff';
        if (hase === nodeIdNum) return '#ffffff';
        if (igel === nodeIdNum) return isLight ? '#78350f' : '#8B4513';
    }

    if (currentStep.currentNodeId === nodeId) return yellowColor;
    if (currentStep.currentNeighborId === nodeId) return blueColor;
    if (currentStep.processedSet.includes(nodeId)) return greenColor;
    if (currentStep.queue.some(q => q.nodeId === nodeId || q.edge?.target === nodeId)) return purpleColor;
    
    // Visited but idle (Has distance)
    if (currentStep.distances[nodeId] !== Infinity && currentStep.distances[nodeId] !== undefined) {
        if (algorithm !== AlgorithmType.BELLMAN_FORD && algorithm !== AlgorithmType.TARJAN) {
            return visitedIdleColor;
        }
    }
    // For Tarjan, visited nodes (have discovery time) show as visited
    if (algorithm === AlgorithmType.TARJAN && currentStep.discoveryTimes[nodeId]) {
         return visitedIdleColor; 
    }
    
    return defaultNodeColor;
  };

  const getEdgeColor = (source: string, target: string, edgeId?: string) => {
    let isActive = false;
    
    if (currentStep.activeEdge?.id) {
        isActive = (!!edgeId && currentStep.activeEdge.id === edgeId);
    } else if (currentStep.activeEdge) {
        isActive = currentStep.activeEdge.source === source && currentStep.activeEdge.target === target;
        if (!isActive && graph.isDirected === false) {
            isActive = currentStep.activeEdge.source === target && currentStep.activeEdge.target === source;
        }
    }
    if (!isActive && currentStep.activeEdges && currentStep.activeEdges.length > 0) {
        isActive = currentStep.activeEdges.some(e =>
            (e.source === source && e.target === target) ||
            (graph.isDirected === false && e.source === target && e.target === source)
        );
    }

    const defaultEdgeColor = isLight ? '#94a3b8' : '#64748b';
    const greenEdgeColor = isLight ? '#16a34a' : '#22c55e';
    const redEdgeColor = isLight ? '#dc2626' : '#ef4444';
    const purpleEdgeColor = isLight ? '#9333ea' : '#a855f7';
    const blueEdgeColor = isLight ? '#2563eb' : '#3b82f6';
    const cyanEdgeColor = isLight ? '#0891b2' : '#06b6d4';
    const orangeEdgeColor = isLight ? '#ea580c' : '#f97316';
    const amberEdgeColor = isLight ? '#d97706' : '#f59e0b';

    if (isActive && algorithm !== AlgorithmType.TARJAN && algorithm !== AlgorithmType.EULER && algorithm !== AlgorithmType.EULER_AD && algorithm !== AlgorithmType.GREEDY_MATCHING && algorithm !== AlgorithmType.HOPCROFT_KARP && algorithm !== AlgorithmType.FORD_FULKERSON && algorithm !== AlgorithmType.METRIC_TSP && algorithm !== AlgorithmType.METRIC_TSP_15 && algorithm !== AlgorithmType.JOHNSON) {
        if (algorithm === AlgorithmType.BELLMAN_FORD) return blueEdgeColor;
        return redEdgeColor;
    }

    // JOHNSON EDGE COLORS
    if (algorithm === AlgorithmType.JOHNSON && currentStep.johnson) {
        const j = currentStep.johnson;
        const isZEdge = source === 'z';
        if (j.phase === 'ADD_Z_NODE' || j.phase === 'ADD_Z_EDGES') {
            return isZEdge ? purpleEdgeColor : defaultEdgeColor;
        }
        if (j.phase === 'BELLMAN_FORD') {
            if (j.bfParents && j.bfParents[target] === source) {
                return greenEdgeColor;
            }
            return isZEdge ? purpleEdgeColor : defaultEdgeColor;
        }
        if (isZEdge) {
            return purpleEdgeColor;
        }
        if (j.phase === 'REWEIGHT') {
            if (j.activeReweightEdge && j.activeReweightEdge.source === source && j.activeReweightEdge.target === target) {
                return isLight ? '#0284c7' : '#38bdf8';
            }
            return defaultEdgeColor;
        }
        if (j.phase === 'DIJKSTRA') {
            if (j.dijkstraParents && j.dijkstraParents[target] === source) {
                return greenEdgeColor;
            }
            return defaultEdgeColor;
        }
        return defaultEdgeColor;
    }

    // FLOYD-WARSHALL CHOSEN PATH HIGHLIGHT
    if (algorithm === AlgorithmType.FLOYD_WARSHALL && currentStep.floydWarshall?.chosenPath) {
        const p = currentStep.floydWarshall.chosenPath;
        for (let idx = 0; idx < p.length - 1; idx++) {
            if (p[idx] === source && p[idx + 1] === target) {
                return currentStep.floydWarshall.chosenCase === 'with_i' ? greenEdgeColor : blueEdgeColor;
            }
        }
        return defaultEdgeColor;
    }

    // FORD-FULKERSON PATH HIGHLIGHT
    if (isFordFulkerson) {
         if (currentStep.minCutSetS) {
             const sourceInS = currentStep.minCutSetS.includes(source);
             const targetInS = currentStep.minCutSetS.includes(target);
             if (sourceInS && !targetInS) return purpleEdgeColor;
         }

         if (currentStep.path) {
             for (let i = 0; i < currentStep.path.length - 1; i++) {
                 if (currentStep.path[i] === source && currentStep.path[i+1] === target) return greenEdgeColor;
             }
         }
         return defaultEdgeColor;
    }

    // LONG PATH HIGHLIGHT
    if (algorithm === AlgorithmType.LONG_PATH) {
        if (currentStep.path) {
            for (let i = 0; i < currentStep.path.length - 1; i++) {
                 if ((currentStep.path[i] === source && currentStep.path[i+1] === target) ||
                     (currentStep.path[i] === target && currentStep.path[i+1] === source)) {
                     return purpleEdgeColor;
                 }
            }
        }
        if (currentStep.longPathExtendedPaths) {
             for (const path of currentStep.longPathExtendedPaths) {
                 for (let i = 0; i < path.length - 1; i++) {
                     if ((path[i] === source && path[i+1] === target) ||
                         (path[i] === target && path[i+1] === source)) {
                         return purpleEdgeColor;
                     }
                 }
             }
        }
    }

    // HAMILTON PATH HIGHLIGHT
    if (algorithm === AlgorithmType.HAMILTON_PATH && currentStep.path) {
         for (let i = 0; i < currentStep.path.length - 1; i++) {
             if (currentStep.path[i] === source && currentStep.path[i+1] === target) return purpleEdgeColor;
             if (graph.isDirected === false && currentStep.path[i] === target && currentStep.path[i+1] === source) return purpleEdgeColor;
         }
    }

    // METRIC TSP HIGHLIGHT
    if (algorithm === AlgorithmType.METRIC_TSP || algorithm === AlgorithmType.METRIC_TSP_15) {
        if (edgeId && edgeId.startsWith('tsp-')) {
            return isActive ? (isLight ? '#15803d' : '#4ade80') : greenEdgeColor;
        }
        if (edgeId && edgeId.startsWith('euler-')) {
            return isLight ? '#94a3b8' : '#64748b';
        }
    }

    // TARJAN BRIDGE HIGHLIGHT (Persistent)
    if (algorithm === AlgorithmType.TARJAN) {
       const isBridge = currentStep.bridges?.some(b => 
          (b.source === source && b.target === target) ||
          (b.source === target && b.target === source)
       );
       if (isBridge) return redEdgeColor;
    }
    
    // DFS / Tarjan Edge Classification (Final Step)
    const classification = currentStep.edgeClassifications?.[`${source}-${target}`];
    const reverseKey = `${target}-${source}`;
    const classificationRev = currentStep.edgeClassifications?.[reverseKey];
    const finalClass = classification || classificationRev;

    if (finalClass && algorithm !== AlgorithmType.GREEDY_MATCHING && algorithm !== AlgorithmType.HOPCROFT_KARP) {
        if (algorithm === AlgorithmType.TARJAN) {
            if (finalClass === EdgeType.TREE) return greenEdgeColor;
            return isLight ? '#94a3b8' : '#cbd5e1';
        }

        switch (finalClass) {
            case EdgeType.TREE: return greenEdgeColor;
            case EdgeType.BACK: return isLight ? '#db2777' : '#ec489980';
            case EdgeType.FORWARD: return isLight ? '#0284c7' : '#38bdf880';
            case EdgeType.CROSS: return isLight ? '#7c3aed' : '#a855f780';
        }
    }

    // Prim/Kruskal MST Edges (Set F)
    if (isMstAlgo) {
       const isInF = currentStep.mstEdges?.some(e => {
          if (graph.isDirected === false) {
              return (e.source === source && e.target === target) || (e.source === target && e.target === source);
          }
          return e.source === source && e.target === target;
       });
       if (isInF) return amberEdgeColor;
    }

    const isParent = !isMstAlgo && algorithm !== AlgorithmType.EULER && algorithm !== AlgorithmType.EULER_AD && (
        currentStep.parents[target] === source || 
        (graph.isDirected === false && currentStep.parents[source] === target)
    );

    if (isParent) return greenEdgeColor;

    // EULER TOUR
    if (algorithm === AlgorithmType.EULER || algorithm === AlgorithmType.EULER_AD) {
        if (algorithm === AlgorithmType.EULER_AD && isActive) {
            return currentStep.eulerSubTour ? cyanEdgeColor : orangeEdgeColor;
        }
        if (currentStep.eulerSubTour) {
            for (let i = 0; i < currentStep.eulerSubTour.length - 1; i++) {
                const u = currentStep.eulerSubTour[i];
                const v = currentStep.eulerSubTour[i+1];
                if ((u === source && v === target) || (u === target && v === source)) {
                    return cyanEdgeColor;
                }
            }
        }
        
        if (currentStep.eulerTour) {
             for (let i = 0; i < currentStep.eulerTour.length - 1; i++) {
                const u = currentStep.eulerTour[i];
                const v = currentStep.eulerTour[i+1];
                if ((u === source && v === target) || (u === target && v === source)) {
                    return orangeEdgeColor;
                }
            }
        }
    }

    // MATCHING ALGORITHMS
    if (algorithm === AlgorithmType.GREEDY_MATCHING || algorithm === AlgorithmType.HOPCROFT_KARP) {
        const isInMatching = currentStep.mstEdges?.some(e => {
            if ((e.source === source && e.target === target) || (e.source === target && e.target === source)) {
                return true;
            }
            return false;
        });
        
        if (isInMatching) {
            return purpleEdgeColor;
        }
    }

    // MINIMUM_EDGE_CUT
    if (algorithm === AlgorithmType.MINIMUM_EDGE_CUT) {
        if (currentStep.activeEdge) {
            if (currentStep.activeEdge.id) {
                if (edgeId && currentStep.activeEdge.id === edgeId) {
                    return redEdgeColor;
                }
            } else {
                if ((currentStep.activeEdge.source === source && currentStep.activeEdge.target === target) ||
                    (currentStep.activeEdge.source === target && currentStep.activeEdge.target === source)) {
                    return redEdgeColor;
                }
            }
        }
        if (graph.nodes.length <= 2) {
            return purpleEdgeColor;
        }
    }

    return defaultEdgeColor;
  };

  const getEdgeStrokeWidth = (source: string, target: string) => {
    // For MINIMUM_EDGE_CUT, always keep default stroke width
    if (algorithm === AlgorithmType.MINIMUM_EDGE_CUT) return 1.5;

    let isActive = currentStep.activeEdge?.source === source && currentStep.activeEdge?.target === target;
    // Bidirectional check for stroke width
    if (!isActive && graph.isDirected === false) {
        isActive = currentStep.activeEdge?.source === target && currentStep.activeEdge?.target === source;
    }
    if (!isActive && currentStep.activeEdges && currentStep.activeEdges.length > 0) {
        isActive = currentStep.activeEdges.some(e =>
            (e.source === source && e.target === target) ||
            (graph.isDirected === false && e.source === target && e.target === source)
        );
    }
    
    // Only consider parents for stroke width if NOT MST algo
    // Same bidirectional check for undirected graphs
    const isParent = !isMstAlgo && !isFordFulkerson && (
        currentStep.parents[target] === source || 
        (graph.isDirected === false && currentStep.parents[source] === target)
    );
    
    const isInF = isMstAlgo && currentStep.mstEdges?.some(e => {
        if (graph.isDirected === false) {
             return (e.source === source && e.target === target) || (e.source === target && e.target === source);
        }
        return e.source === source && e.target === target;
    });
    
    // Also bold if classified in DFS
    const isClassified = !!currentStep.edgeClassifications?.[`${source}-${target}`] || !!currentStep.edgeClassifications?.[`${target}-${source}`];
    
    // Euler Bold Logic
    let isEuler = false;
    if ((algorithm === AlgorithmType.EULER || algorithm === AlgorithmType.EULER_AD) && (currentStep.eulerTour || currentStep.eulerSubTour)) {
         // Check if edge is in either tour
         const checkTour = (tour: string[] | undefined) => {
             if (!tour) return false;
             for (let i = 0; i < tour.length - 1; i++) {
                const u = tour[i];
                const v = tour[i+1];
                if ((u === source && v === target) || (u === target && v === source)) return true;
             }
             return false;
         };
         isEuler = checkTour(currentStep.eulerTour) || checkTour(currentStep.eulerSubTour);
    }

    // Matching Algorithms Bold Logic
    let isInMatching = false;
    if (algorithm === AlgorithmType.GREEDY_MATCHING || algorithm === AlgorithmType.HOPCROFT_KARP) {
        isInMatching = currentStep.mstEdges?.some(e => {
            return (e.source === source && e.target === target) || (e.source === target && e.target === source);
        }) || false;
    }

    // Ford-Fulkerson Path Bold Logic
    let isFFPath = false;
    let isFFCutEdge = false;
    if (isFordFulkerson) {
        if (currentStep.path) {
             for (let i = 0; i < currentStep.path.length - 1; i++) {
                 if (currentStep.path[i] === source && currentStep.path[i+1] === target) isFFPath = true;
             }
        }
        if (currentStep.minCutSetS) {
             const sourceInS = currentStep.minCutSetS.includes(source);
             const targetInS = currentStep.minCutSetS.includes(target);
             if (sourceInS && !targetInS) isFFCutEdge = true;
        }
    }

    // Long Path Bold Logic
    let isLongPathEdge = false;
    if (algorithm === AlgorithmType.LONG_PATH) {
        if (currentStep.path) {
            for (let i = 0; i < currentStep.path.length - 1; i++) {
                 // Undirected check
                 if ((currentStep.path[i] === source && currentStep.path[i+1] === target) ||
                     (currentStep.path[i] === target && currentStep.path[i+1] === source)) {
                     isLongPathEdge = true;
                 }
            }
        }
        if (currentStep.longPathExtendedPaths) {
             for (const path of currentStep.longPathExtendedPaths) {
                 for (let i = 0; i < path.length - 1; i++) {
                     if ((path[i] === source && path[i+1] === target) ||
                         (path[i] === target && path[i+1] === source)) {
                         isLongPathEdge = true;
                     }
                 }
             }
        }
    }

    // Hamilton Path Bold Logic
    let isHamiltonPathEdge = false;
    if (algorithm === AlgorithmType.HAMILTON_PATH && currentStep.path) {
        for (let i = 0; i < currentStep.path.length - 1; i++) {
            if (currentStep.path[i] === source && currentStep.path[i+1] === target) isHamiltonPathEdge = true;
            if (graph.isDirected === false && currentStep.path[i] === target && currentStep.path[i+1] === source) isHamiltonPathEdge = true;
        }
    }


    // Floyd-Warshall Chosen Path Bold Logic
    let isFloydWarshallPath = false;
    if (algorithm === AlgorithmType.FLOYD_WARSHALL && currentStep.floydWarshall?.chosenPath) {
        const p = currentStep.floydWarshall.chosenPath;
        for (let idx = 0; idx < p.length - 1; idx++) {
            if (p[idx] === source && p[idx + 1] === target) {
                isFloydWarshallPath = true;
                break;
            }
        }
    }

    // Johnson Bold Logic
    let isJohnsonBold = false;
    if (algorithm === AlgorithmType.JOHNSON && currentStep.johnson) {
        const j = currentStep.johnson;
        if (j.phase === 'ADD_Z_EDGES' && source === 'z') {
            isJohnsonBold = true;
        } else if (j.phase === 'BELLMAN_FORD' && j.bfParents?.[target] === source) {
            isJohnsonBold = true;
        } else if (j.phase === 'REWEIGHT' && j.activeReweightEdge?.source === source && j.activeReweightEdge?.target === target) {
            isJohnsonBold = true;
        } else if (j.phase === 'DIJKSTRA' && j.dijkstraParents?.[target] === source) {
            isJohnsonBold = true;
        }
    }

    return isActive || isParent || isInF || isClassified || isEuler || isInMatching || isFFPath || isFFCutEdge || isLongPathEdge || isHamiltonPathEdge || isFloydWarshallPath || isJohnsonBold ? 3 : 1.5;
  };



  // SPECIAL RENDERER: FLOYD CYCLE FINDING (Array View Overlay)
  const renderFloydArray = () => {
      if (algorithm !== AlgorithmType.FINDING_DUPLICATES_FLOYD || !currentStep.findingDuplicatesFloyd) return null;
      
      const { array, igel, hase, i: valI, j: valJ } = currentStep.findingDuplicatesFloyd;
      
      return (
        <div className="absolute top-0 left-0 w-full p-4 z-10 pointer-events-none">
             <div className="bg-slate-900/80 backdrop-blur-sm p-3 rounded-xl inline-flex flex-col gap-2 pointer-events-auto shadow-xl">
                 <div className="flex gap-1">
                     {array.map((val, idx) => {
                         const index = idx + 1; // 1-based index
                         
                         const isIgel = igel === index;
                         const isHase = hase === index;
                         const isI = valI === index;
                         const isJ = valJ === index;
                         
                         return (
                             <div key={idx} className="flex flex-col items-center gap-1">
                                 <div className={`
                                    w-8 h-8 rounded-lg flex items-center justify-center font-bold font-mono text-sm border relative transition-colors duration-300
                                    ${(isIgel && isHase) ? 'bg-white border-[#8B4513] border-4 text-slate-900' :
                                      isHase ? 'bg-white border-slate-200 text-slate-900' :
                                      isIgel ? 'bg-[#8B4513] border-[#6b3410] text-white' : 
                                      'bg-slate-800 border-slate-600 text-slate-300'}
                                 `}>
                                     {val}
                                     <span className="absolute -top-3 text-[9px] text-slate-500 font-sans opacity-75">{index}</span>
                                     
                                     {/* Markers */}
                                     {/* Dots removed as requested */}
                                     <div className="absolute -bottom-4 flex gap-0.5">
                                         {isI && <span className="text-[9px] font-bold text-blue-400 leading-none">i</span>}
                                         {isJ && <span className="text-[9px] font-bold text-blue-400 leading-none">j</span>}
                                     </div>
                                 </div>
                             </div>
                         );
                     })}
                 </div>
             </div>
        </div>
      );
  };

  const showWeights = algorithm === AlgorithmType.DIJKSTRA || algorithm === AlgorithmType.BELLMAN_FORD || algorithm === AlgorithmType.FLOYD_WARSHALL || algorithm === AlgorithmType.JOHNSON || isMstAlgo || isFordFulkerson;

  return (
    <div className="relative w-full h-full">
      {renderFloydArray()}
      <svg width={width} height={height} className="overflow-visible block">
        {/* Augmenting Path Highlight (Hopcroft-Karp) - Drawn BELOW edges */}
        {currentStep.currentAugmentingPath && currentStep.currentAugmentingPath.length > 1 && (
            <g>
                {currentStep.currentAugmentingPath.map((nodeId, i) => {
                    if (i === currentStep.currentAugmentingPath!.length - 1) return null;
                    const nextId = currentStep.currentAugmentingPath![i + 1];
                    const start = graph.nodes.find(n => n.id === nodeId);
                    const end = graph.nodes.find(n => n.id === nextId);
                    
                    if (!start || !end) return null;

                    return (
                        <motion.line
                            key={`augment-path-${i}`}
                            x1={start.x}
                            y1={start.y}
                            x2={end.x}
                            y2={end.y}
                            stroke="#22c55e" // Green-500
                            strokeWidth={12}
                            strokeOpacity={0.6}
                            fill="none"
                            initial={{ pathLength: 0, opacity: 0 }}
                            animate={{ pathLength: 1, opacity: 0.6 }}
                            transition={{ duration: 0.4 }}
                        />
                    );
                })}
            </g>
        )}

        {/* Smallest Enclosing Disk - The Disk */}
        {algorithm === AlgorithmType.SMALLEST_ENCLOSING_DISK && currentStep.sedDisk && (
            <motion.circle
                cx={currentStep.sedDisk.x}
                cy={currentStep.sedDisk.y}
                r={currentStep.sedDisk.r}
                fill="rgba(14, 165, 233, 0.1)" // Sky-500 optimized opacity
                stroke="#0ea5e9" // Sky-500
                strokeWidth={2}
                initial={{ opacity: 0 }}
                animate={{ 
                    cx: currentStep.sedDisk.x, 
                    cy: currentStep.sedDisk.y, 
                    r: currentStep.sedDisk.r, 
                    opacity: 1 
                }}
                transition={{ duration: 0.5 }}
            />
        )}

        {/* Jarvis Wrap Lines - Drawn before nodes */}
        {(algorithm === AlgorithmType.JARVIS_WRAP || algorithm === AlgorithmType.LOCAL_REPAIR) && (
            <g>
                {/* Local Repair: Sorted Path Lines (Background) */}
                {algorithm === AlgorithmType.LOCAL_REPAIR && currentStep.localRepairSortedPath?.map((line, i) => {
                     const start = graph.nodes.find(n => n.id === line.from);
                     const end = graph.nodes.find(n => n.id === line.to);
                     if (!start || !end) return null;
                     return (
                         <motion.line
                             key={`sorted-line-${i}`}
                             initial={{ opacity: 0 }}
                             animate={{ opacity: 0.5 }}
                             x1={start.x} y1={start.y}
                             x2={end.x} y2={end.y}
                             stroke="#94a3b8" // Slate-400
                             strokeWidth={2}
                             strokeDasharray="6,4"
                         />
                     );
                })}

                {/* Hull Lines */}
                {currentStep.hullLines?.map((line, i) => {
                     const start = graph.nodes.find(n => n.id === line.from);
                     const end = graph.nodes.find(n => n.id === line.to);
                     if (!start || !end) return null;
                     return (
                         <motion.line
                             key={`hull-line-${i}`}
                             x1={start.x} y1={start.y}
                             x2={end.x} y2={end.y}
                             stroke="#22c55e" strokeWidth={3}
                             initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                         />
                     );
                })}
                {/* Scan Line (Current -> Candidate or Current -> Checking) */}
                {currentStep.scanLine && (
                     (() => {
                         const start = graph.nodes.find(n => n.id === currentStep.scanLine!.from);
                         const end = graph.nodes.find(n => n.id === currentStep.scanLine!.to);
                         if (!start || !end) return null;
                         return (
                             <motion.line
                                 x1={start.x} y1={start.y}
                                 x2={end.x} y2={end.y}
                                 stroke="#eab308" strokeWidth={2} strokeDasharray="5,5" // Dashed Yellow
                                 animate={{ x2: end.x, y2: end.y }}
                             />
                         );
                     })()
                )}
            </g>
        )}


        {/* Edges as Quadratic Bezier Curves */}
        <g>
          {graph.edges.map((edge, i) => {
            const start = graph.nodes.find(n => n.id === edge.source)!;
            const end = graph.nodes.find(n => n.id === edge.target)!;
            const color = getEdgeColor(edge.source, edge.target, edge.id);
            const strokeWidth = getEdgeStrokeWidth(edge.source, edge.target);
            
            // Check for reverse edge to increase curve curvature (only relevant for directed, or Metric TSP multigraphs)
            const hasReverse = (graph.isDirected !== false || algorithm === AlgorithmType.METRIC_TSP || algorithm === AlgorithmType.METRIC_TSP_15) && graph.edges.some(e => e.source === edge.target && e.target === edge.source);
            
            let pathD: string;
            let labelX: number, labelY: number;
            let arrowX: number, arrowY: number;
            let arrowAngle: number;

            if (edge.source === edge.target) {
                 // Self-Loop
                 const x = start.x;
                 const y = start.y;
                 const loopHeight = 50; 
                 const loopWidth = 40;
                 
                 const cp1x = x - loopWidth / 2;
                 const cp1y = y - loopHeight;
                 const cp2x = x + loopWidth / 2;
                 const cp2y = y - loopHeight;
                 
                 pathD = `M ${x} ${y} C ${cp1x} ${cp1y} ${cp2x} ${cp2y} ${x} ${y}`;
                 
                 // Label (Top)
                 labelX = 0.25 * x + 0.375 * (cp1x + cp2x); 
                 labelY = 0.25 * y + 0.375 * (cp1y + cp2y);

                 // Arrow (t=0.85, return path)
                 const t = 0.85; 
                 const mt = 1 - t;
                 const mt2 = mt * mt;
                 const t2 = t * t;
                 
                 // Cubic Bezier Value at t
                 arrowX = (mt * mt2 * x) + (3 * mt2 * t * cp1x) + (3 * mt * t2 * cp2x) + (t * t2 * x);
                 arrowY = (mt * mt2 * y) + (3 * mt2 * t * cp1y) + (3 * mt * t2 * cp2y) + (t * t2 * y);
                 
                 // Cubic Bezier Tangent at t
                 const tx = 3 * mt2 * (cp1x - x) + 6 * mt * t * (cp2x - cp1x) + 3 * t2 * (x - cp2x);
                 const ty = 3 * mt2 * (cp1y - y) + 6 * mt * t * (cp2y - cp1y) + 3 * t2 * (y - cp2y);
                 
                 arrowAngle = Math.atan2(ty, tx) * 180 / Math.PI;

            } else {
                // Bezier Control Point Logic (Standard Edge)
                // Midpoint
                const midX = (start.x + end.x) / 2;
                const midY = (start.y + end.y) / 2;
                
                // Perpendicular Vector (dy, -dx)
                const deltaX = end.x - start.x;
                const deltaY = end.y - start.y;
                const dist = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
                
                // Offset amount
                let offset = 0;
                if ((graph.isDirected !== false || algorithm === AlgorithmType.METRIC_TSP || algorithm === AlgorithmType.METRIC_TSP_15) && hasReverse) {
                    offset = 20; // Separates two directions
                }

                // Curved Edges (Random 50/50 but stable)
                if (algorithm === AlgorithmType.TARJAN || algorithm === AlgorithmType.GREEDY_MATCHING || algorithm === AlgorithmType.LONG_PATH || algorithm === AlgorithmType.EULER || algorithm === AlgorithmType.EULER_AD || algorithm === AlgorithmType.DFS || algorithm === AlgorithmType.BFS || algorithm === AlgorithmType.DIJKSTRA || algorithm === AlgorithmType.BELLMAN_FORD || algorithm === AlgorithmType.FLOYD_WARSHALL || algorithm === AlgorithmType.JOHNSON || algorithm === AlgorithmType.KRUSKAL || algorithm === AlgorithmType.PRIM) {
                    // Deterministic random based on edge IDs to strictly avoid jitter on re-render
                    // Simple hash of source + target
                    const sum = (edge.source + edge.target).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
                    offset = (sum % 2 === 0) ? 25 : -25;
                }

                // Custom outer-arc curves for Johnson's z-edges (z on the left) so they sweep cleanly around the graph without crossing normal edges
                if (algorithm === AlgorithmType.JOHNSON && edge.source === 'z') {
                    const zOffsets: Record<string, number> = {
                        '1': -16,
                        '2': -140,
                        '3': -225,
                        '4': 16,
                        '5': 140,
                        '6': 225,
                    };
                    offset = zOffsets[edge.target] ?? 0;
                }
                
                // MIN EDGE CUT MULTI-EDGE HANDLING
                if (algorithm === AlgorithmType.MINIMUM_EDGE_CUT && multiEdgeInfo) {
                    const info = multiEdgeInfo.get(i);
                    if (info && info.total > 1) {
                        // Spread curves
                        // If 2 edges: -20, +20
                        // If 3 edges: -30, 0, +30
                        const spacing = 40;
                        offset = (info.index - (info.total - 1) / 2) * spacing;

                        if (edge.source > edge.target) {
                            offset = -offset;
                        }
                    }
                }

                const perpX = -deltaY / (dist || 1); // Normalize
                const perpY = deltaX / (dist || 1);
                
                const cx = midX + perpX * offset;
                const cy = midY + perpY * offset;
                
                pathD = `M ${start.x} ${start.y} Q ${cx} ${cy} ${end.x} ${end.y}`;
                
                // Label Position (t=0.5 for Q Bezier)
                labelX = 0.25 * start.x + 0.5 * cx + 0.25 * end.x;
                labelY = 0.25 * start.y + 0.5 * cy + 0.25 * end.y;
                
                // For arrows: calculate angle at end? 
                const arrowVectorX = end.x - cx;
                const arrowVectorY = end.y - cy;
                arrowAngle = Math.atan2(arrowVectorY, arrowVectorX) * 180 / Math.PI;
                
                const arrDist = Math.sqrt(arrowVectorX * arrowVectorX + arrowVectorY * arrowVectorY);
                
                arrowX = end.x - (end.x - cx) / (arrDist || 1) * NODE_RADIUS;
                arrowY = end.y - (end.y - cy) / (arrDist || 1) * NODE_RADIUS;
                
                // Middle Arrow Logic for Directed Algorithms
                const isMidArrowAlgo = [AlgorithmType.DFS, AlgorithmType.BFS, AlgorithmType.DIJKSTRA, AlgorithmType.BELLMAN_FORD, AlgorithmType.FLOYD_WARSHALL, AlgorithmType.JOHNSON, AlgorithmType.TARJAN, AlgorithmType.EULER, AlgorithmType.EULER_AD, AlgorithmType.FORD_FULKERSON].includes(algorithm);
                if (isMidArrowAlgo) {
                     const hasLabel = showWeights || isFordFulkerson; 
                     // If label exists (weights/flow), move to t=0.65 to avoid overlap. Else t=0.5 (perfect middle).
                     const t = hasLabel ? 0.65 : 0.5;

                     const oneMinusT = 1 - t;
                     const tSq = t * t;

                     // Bezier Point B(t)
                     arrowX = oneMinusT * oneMinusT * start.x + 2 * oneMinusT * t * cx + tSq * end.x;
                     arrowY = oneMinusT * oneMinusT * start.y + 2 * oneMinusT * t * cy + tSq * end.y;

                     // Tangent B'(t)
                     const tx = 2 * oneMinusT * (cx - start.x) + 2 * t * (end.x - cx);
                     const ty = 2 * oneMinusT * (cy - start.y) + 2 * t * (end.y - cy);

                     arrowAngle = Math.atan2(ty, tx) * 180 / Math.PI;
                }
            }
            
            // TARJAN LOGIC
            let showTarjanArrow = false;
            let tarjanReverse = false;
            let tNormalClass, tRevClass, tNormalParent, tRevParent;

            if (algorithm === AlgorithmType.TARJAN) {
                tNormalClass = currentStep.edgeClassifications?.[`${edge.source}-${edge.target}`];
                tRevClass = currentStep.edgeClassifications?.[`${edge.target}-${edge.source}`];
                tNormalParent = currentStep.parents[edge.target] === edge.source;
                tRevParent = currentStep.parents[edge.source] === edge.target;
            } else if (algorithm === AlgorithmType.EULER || algorithm === AlgorithmType.EULER_AD) {
                // Euler check logic similar...
                tNormalClass = isInLoop(currentStep.eulerTour, edge.source, edge.target) || isInLoop(currentStep.eulerSubTour, edge.source, edge.target);
                tRevClass = isInLoop(currentStep.eulerTour, edge.target, edge.source) || isInLoop(currentStep.eulerSubTour, edge.target, edge.source);
            }

            function isInLoop(tour: string[] | undefined, u: string, v: string) {
                if (!tour) return false;
                for(let k=0; k<tour.length-1; k++) {
                    if(tour[k] === u && tour[k+1] === v) return true;
                }
                return false;
            }

            // EULER DIRECTION LOGIC
            let showEulerArrow = false;
            let eulerReverse = false;

            if (algorithm === AlgorithmType.TARJAN) {
                // ... (Tarjan logic omitted for brevity, same as before) ...
                 const isTreeNormal = (tNormalClass === EdgeType.TREE) || tNormalParent;
                 const isTreeRev = (tRevClass === EdgeType.TREE) || tRevParent;
                 if (isTreeNormal) { showTarjanArrow = true; tarjanReverse = false; }
                 else if (isTreeRev) { showTarjanArrow = true; tarjanReverse = true; }
                 else {
                     const dSource = currentStep.discoveryTimes[edge.source];
                     const dTarget = currentStep.discoveryTimes[edge.target];
                     if (dSource !== undefined && dTarget !== undefined) {
                         showTarjanArrow = true;
                         if (dSource > dTarget) tarjanReverse = false;
                         else tarjanReverse = true;
                     }
                 }
            } else if (algorithm === AlgorithmType.EULER || algorithm === AlgorithmType.EULER_AD) {
                 if (tNormalClass) { showEulerArrow = true; eulerReverse = false; }
                 else if (tRevClass) { showEulerArrow = true; eulerReverse = true; }
            }
            
            // VISIBILITY LOGIC
            let opacity = 1;
            if (algorithm === AlgorithmType.EULER) {
                 const isEulerVisited = tNormalClass || tRevClass;
                 const isFinal = currentStep.description.startsWith("Algorithm Complete") || currentStep.description.startsWith("Eulerian Circuit found") || currentStep.description.startsWith("Graph has");
                 if (isEulerVisited && !isFinal) opacity = 0;
            } else if (algorithm === AlgorithmType.EULER_AD) {
                 const isDeleted = !!(currentStep.edgeClassifications?.[`${edge.source}-${edge.target}`] || currentStep.edgeClassifications?.[`${edge.target}-${edge.source}`]);
                 const isFinal = currentStep.description.startsWith("Algorithm Complete");
                 if (isDeleted && !isFinal) opacity = 0;
            }

            if (algorithm === AlgorithmType.GREEDY_MATCHING) {
                const isRemoved = currentStep.edgeClassifications?.[`${edge.source}-${edge.target}`] === EdgeType.CROSS || 
                                 currentStep.edgeClassifications?.[`${edge.target}-${edge.source}`] === EdgeType.CROSS;
                const isFinal = currentStep.description.startsWith("Algorithm Complete");
                if (isRemoved && !isFinal) opacity = 0;
            }

            if (algorithm === AlgorithmType.SMALLEST_LAST_COLORING) {
                const isSourceRemoved = currentStep.processedSet.includes(edge.source);
                const isTargetRemoved = currentStep.processedSet.includes(edge.target);
                if (isSourceRemoved || isTargetRemoved) opacity = 0;
            }

            if (algorithm === AlgorithmType.DFS && currentStep.deletedNodes) {
                const isFinal = currentStep.description.startsWith("Algorithm Complete");
                if (!isFinal && (currentStep.deletedNodes.includes(edge.source) || currentStep.deletedNodes.includes(edge.target))) {
                    opacity = 0;
                }
            }

            let strokeDasharray: string | undefined = undefined;
            if (algorithm === AlgorithmType.JOHNSON && currentStep.johnson) {
                const j = currentStep.johnson;
                const isZEdge = edge.source === 'z';
                if (j.phase === 'ADD_Z_NODE') {
                    if (isZEdge) opacity = 0;
                } else if (j.phase === 'BELLMAN_FORD') {
                    const isSptEdge = j.bfParents?.[edge.target] === edge.source;
                    if (!isSptEdge) opacity = isZEdge ? 0.2 : 0.28;
                } else if (j.phase !== 'ADD_Z_EDGES') {
                    if (isZEdge) {
                        opacity = 0.14;
                        strokeDasharray = '4,4';
                    } else if (j.phase === 'DIJKSTRA') {
                        const isSptEdge = j.dijkstraParents?.[edge.target] === edge.source;
                        if (!isSptEdge) opacity = 0.45;
                    }
                }
            }

            const showThisEdgeWeight = showWeights && !(
                algorithm === AlgorithmType.JOHNSON &&
                edge.source === 'z' &&
                currentStep.johnson &&
                currentStep.johnson.phase !== 'ADD_Z_EDGES' &&
                currentStep.johnson.phase !== 'BELLMAN_FORD'
            );

            const johnsonEdgeKey = `${edge.source}-${edge.target}`;
            const johnsonReweightedVal =
                algorithm === AlgorithmType.JOHNSON &&
                currentStep.johnson?.useReweightedGraph &&
                edge.source !== 'z'
                    ? currentStep.johnson.reweightedEdges?.[johnsonEdgeKey]
                    : undefined;
            const isJohnsonActiveReweight =
                algorithm === AlgorithmType.JOHNSON &&
                currentStep.johnson?.phase === 'REWEIGHT' &&
                currentStep.johnson.activeReweightEdge?.source === edge.source &&
                currentStep.johnson.activeReweightEdge?.target === edge.target;

            return (
              <g key={edge.id || `${edge.source}-${edge.target}-${i}`}>
                {/* The Edge Line */}
                <motion.path
                  initial={false}
                  animate={{ d: pathD, stroke: color, strokeWidth: strokeWidth, opacity: opacity }}
                  transition={{ duration: 0.5 }}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={strokeDasharray}
                />

                {(showArrows || showTarjanArrow || showEulerArrow) && opacity > 0 && (
                  <motion.path
                    d="M -4 -5 L 4 0 L -4 5 z" 
                    initial={false}
                    animate={{ 
                      fill: color,
                      opacity: opacity,
                      transform: `translate(${arrowX}px, ${arrowY}px) rotate(${arrowAngle + (tarjanReverse || eulerReverse ? 180 : 0)}deg) scale(${strokeWidth > 2 ? 1.4 : 1.2})` 
                    }}
                    transition={{ duration: 0.3 }}
                  />
                )}

                {/* Edge Weight Label */}
                {showThisEdgeWeight && (
                  <>
                    <circle
                      cx={labelX}
                      cy={labelY}
                      r={isFordFulkerson ? 14 : (isJohnsonActiveReweight ? 10 : 8.5)}
                      fill={
                        johnsonReweightedVal !== undefined
                          ? (isLight ? '#e0f2fe' : '#0c4a6e')
                          : (algorithm === AlgorithmType.JOHNSON && edge.source === 'z')
                            ? (isLight ? '#f3e8ff' : '#3b0764')
                            : (isLight ? '#ffffff' : '#1e293b')
                      }
                      stroke={
                        isJohnsonActiveReweight
                          ? (isLight ? '#0284c7' : '#38bdf8')
                          : johnsonReweightedVal !== undefined
                            ? '#38bdf8'
                            : (algorithm === AlgorithmType.JOHNSON && edge.source === 'z')
                              ? '#a855f7'
                              : (isLight ? '#cbd5e1' : 'none')
                      }
                      strokeWidth={isJohnsonActiveReweight ? 2.2 : (isLight || johnsonReweightedVal !== undefined || (algorithm === AlgorithmType.JOHNSON && edge.source === 'z') ? 1.5 : 0)}
                      opacity={opacity < 0.5 ? opacity : 1}
                    />
                    <text
                      x={labelX}
                      y={labelY}
                      dy=".3em"
                      textAnchor="middle"
                      opacity={opacity < 0.5 ? opacity : 1}
                      className={`text-[10px] font-mono select-none pointer-events-none font-bold ${
                        johnsonReweightedVal !== undefined
                          ? (isLight ? 'fill-sky-900' : 'fill-sky-200')
                          : (algorithm === AlgorithmType.JOHNSON && edge.source === 'z')
                            ? (isLight ? 'fill-purple-900' : 'fill-purple-200')
                            : (isLight ? 'fill-slate-800' : 'fill-slate-300')
                      }`}
                    >
                      {isFordFulkerson ? (
                        <>
                          <tspan fill={isLight ? "#2563eb" : "#3b82f6"}>{currentStep.edgeFlows?.[`${edge.source}-${edge.target}`] ?? 0}</tspan>
                          <tspan fill={isLight ? "#64748b" : "#cbd5e1"}>/{edge.capacity}</tspan>
                        </>
                      ) : johnsonReweightedVal !== undefined ? (
                        johnsonReweightedVal
                      ) : (
                        edge.weight
                      )}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </g>

        {/* Nodes */}
        <g>
          {graph.nodes.map((node) => {
            const dist = currentStep.distances[node.id];
            const distLabel = (dist === undefined || dist === Infinity) ? '∞' : dist;
            const bgColor = getNodeColor(node.id);

            let badgeText = distLabel.toString();
            let showBadge = true;
            
            if (algorithm === AlgorithmType.SMALLEST_ENCLOSING_DISK) {
                const w = currentStep.pointWeights?.[node.id] || 1;
                badgeText = w.toString();
                showBadge = w > 1;
            } else if (algorithm === AlgorithmType.DFS) {
               // ... DFS logic
               const d = currentStep.discoveryTimes[node.id];
               const f = currentStep.finishTimes[node.id];
               if (d) badgeText = `${d}/${f || '?'}`; else showBadge = false;
            } else if (algorithm === AlgorithmType.TARJAN) {
               // ... Tarjan logic
               const d = currentStep.discoveryTimes[node.id];
               const low = currentStep.lowLinks?.[node.id];
               if (d) badgeText = `${d}/${low !== undefined ? low : '?'}`; else showBadge = false;
            } else if (algorithm === AlgorithmType.JARVIS_WRAP || algorithm === AlgorithmType.LOCAL_REPAIR) {
                 showBadge = false;
            } else if ((isMstAlgo && !(algorithm === AlgorithmType.PRIM && primMode === 'DETAILED' && primPQType === 'VERTEX')) || algorithm === AlgorithmType.FLOYD_WARSHALL || algorithm === AlgorithmType.JOHNSON || algorithm === AlgorithmType.EULER || algorithm === AlgorithmType.EULER_AD || algorithm === AlgorithmType.GREEDY_MATCHING || algorithm === AlgorithmType.HOPCROFT_KARP || algorithm === AlgorithmType.GREEDY_COLORING || algorithm === AlgorithmType.SMALLEST_LAST_COLORING || isFordFulkerson || algorithm === AlgorithmType.LONG_PATH || algorithm === AlgorithmType.HAMILTON_PATH || algorithm === AlgorithmType.MINIMUM_EDGE_CUT || algorithm === AlgorithmType.FINDING_DUPLICATES_FLOYD || algorithm === AlgorithmType.METRIC_TSP || algorithm === AlgorithmType.METRIC_TSP_15) {
                showBadge = false;
            }

            let nodeOpacity = 1;
            // ... (Matching & Coloring visibility logic) ...
            if (algorithm === AlgorithmType.GREEDY_MATCHING) {
                const isNodeRemoved = currentStep.processedSet?.includes(node.id);
                const isFinal = currentStep.description.startsWith("Algorithm Complete");
                if (isNodeRemoved && !isFinal) nodeOpacity = 0;
            }
            if (algorithm === AlgorithmType.SMALLEST_LAST_COLORING) {
                if (currentStep.processedSet?.includes(node.id)) nodeOpacity = 0;
            }
            if (algorithm === AlgorithmType.DFS && currentStep.deletedNodes) {
                const isFinal = currentStep.description.startsWith("Algorithm Complete");
                if (!isFinal && currentStep.deletedNodes.includes(node.id)) {
                    nodeOpacity = 0;
                }
            }
            if (algorithm === AlgorithmType.JOHNSON && currentStep.johnson && node.id === 'z') {
                if (currentStep.johnson.phase !== 'ADD_Z_NODE' && currentStep.johnson.phase !== 'ADD_Z_EDGES' && currentStep.johnson.phase !== 'BELLMAN_FORD') {
                    nodeOpacity = 0.28;
                }
            }

            return (
              <g key={node.id} className="transition-all duration-300" style={{ opacity: nodeOpacity }}>
                <motion.circle
                  initial={false}
                  animate={{ 
                    cx: node.x,
                    cy: node.y,
                    fill: bgColor, 
                    stroke: (() => {
                      if (isNodeHighlightDisabled) return isLight ? '#cbd5e1' : 'none';
                      if (algorithm === AlgorithmType.BELLMAN_FORD) return isLight ? '#cbd5e1' : 'none';
                      if (algorithm === AlgorithmType.FLOYD_WARSHALL && currentStep.floydWarshall) {
                          const fw = currentStep.floydWarshall;
                          if (fw.u === node.id && fw.v === node.id) return isLight ? '#4f46e5' : '#818cf8';
                          if (fw.u === node.id) return isLight ? '#2563eb' : '#60a5fa';
                          if (fw.v === node.id) return isLight ? '#9333ea' : '#c084fc';
                          if (fw.iNode === node.id) return isLight ? '#b45309' : '#fde047';
                          if (fw.forbiddenNodes.includes(node.id)) return isLight ? '#f87171' : '#f87171';
                          return isLight ? '#94a3b8' : '#94a3b8';
                      }
                      if ((algorithm === AlgorithmType.GREEDY_MATCHING || algorithm === AlgorithmType.HOPCROFT_KARP) && currentStep.activeEdge) {
                        const isEndpoint = node.id === currentStep.activeEdge.source || node.id === currentStep.activeEdge.target;
                        return isEndpoint ? (isLight ? '#0f172a' : '#fff') : (isLight ? '#cbd5e1' : 'none');
                      }
                      // Long Path Extended Nodes
                      if (algorithm === AlgorithmType.FLOYD_WARSHALL && currentStep.floydWarshall) {
                          const fw = currentStep.floydWarshall;
                          if (fw.u === node.id || fw.v === node.id) return 3.5;
                          if (fw.iNode === node.id) return 3;
                          return 2;
                      }
                      if (algorithm === AlgorithmType.LONG_PATH && currentStep.longPathExtendedPaths) {
                          const isInExtendedPath = currentStep.longPathExtendedPaths.some(p => p.includes(node.id));
                          if (isInExtendedPath) return '#a855f7'; // Purple border
                      }
                      
                      if (algorithm === AlgorithmType.HOPCROFT_KARP) {
                          const isMatched = currentStep.mstEdges?.some(e => e.source === node.id || e.target === node.id);
                          if (isMatched) return '#a855f7'; 
                      }
                      
                      if (algorithm === AlgorithmType.SMALLEST_LAST_COLORING && currentStep.minDegreeNode === node.id) {
                          return '#eab308'; // Yellow-500 border
                      }
                      
                      // Hamilton Path Stroke
                      if (algorithm === AlgorithmType.HAMILTON_PATH && currentStep.path?.includes(node.id)) {
                          return '#a855f7'; 
                      }
                      
                      // Floyd Cycle Finding Collision Border
                      if (algorithm === AlgorithmType.FINDING_DUPLICATES_FLOYD && currentStep.findingDuplicatesFloyd) {
                          const { igel, hase } = currentStep.findingDuplicatesFloyd;
                          const nodeIdNum = parseInt(node.id);
                          if (igel === nodeIdNum && hase === nodeIdNum) return '#8B4513'; // Brown border
                      }

                      return isLight ? '#94a3b8' : 'none';
                    })(),
                    strokeWidth: (() => {
                      if (algorithm === AlgorithmType.FLOYD_WARSHALL && currentStep.floydWarshall) {
                          const fw = currentStep.floydWarshall;
                          if (fw.u === node.id || fw.v === node.id) return 3.5;
                          if (fw.iNode === node.id) return 3;
                          return 2;
                      }
                      if (algorithm === AlgorithmType.LONG_PATH && currentStep.longPathExtendedPaths) {
                          const isInExtendedPath = currentStep.longPathExtendedPaths.some(p => p.includes(node.id));
                          if (isInExtendedPath) return 3;
                      }
                      if (algorithm === AlgorithmType.HOPCROFT_KARP) {
                          const isMatched = currentStep.mstEdges?.some(e => e.source === node.id || e.target === node.id);
                          const isActiveEndpoint = currentStep.activeEdge && (node.id === currentStep.activeEdge.source || node.id === currentStep.activeEdge.target);
                          if (isMatched && !isActiveEndpoint) return 4;
                      }
                      if (algorithm === AlgorithmType.SMALLEST_LAST_COLORING && currentStep.minDegreeNode === node.id) {
                          return 4; // Bolder border for min degree node
                      }
                      
                      if (algorithm === AlgorithmType.HAMILTON_PATH && currentStep.path?.includes(node.id)) {
                          return 3;
                      }

                      if (algorithm === AlgorithmType.FINDING_DUPLICATES_FLOYD && currentStep.findingDuplicatesFloyd) {
                          const { igel, hase } = currentStep.findingDuplicatesFloyd;
                          const nodeIdNum = parseInt(node.id);
                          if (igel === nodeIdNum && hase === nodeIdNum) return 4;
                      }
                      
                      return 2;
                    })()
                  }}
                  r={getNodeRadius(node)}
                  transition={{ duration: 0.5 }}
                />
                
                {algorithm !== AlgorithmType.SMALLEST_ENCLOSING_DISK && (
                <motion.text
                  initial={false}
                  animate={{ x: node.x, y: node.y }}
                  transition={{ duration: 0.5 }}
                  dy=".35em"
                  textAnchor="middle"
                  className={`text-xs font-bold pointer-events-none select-none ${
                    isLight 
                      ? (bgColor === '#ffffff' || bgColor === '#f8fafc' || bgColor === '#f1f5f9' || bgColor === '#e2e8f0' || bgColor === '#fecaca' ? 'fill-slate-900' : 'fill-white')
                      : (bgColor === '#ffffff' ? 'fill-slate-900' : 'fill-white')
                  }`}
                  style={{ fontSize: (algorithm === AlgorithmType.TARJAN || algorithm === AlgorithmType.EULER || algorithm === AlgorithmType.EULER_AD || algorithm === AlgorithmType.GREEDY_MATCHING || algorithm === AlgorithmType.HOPCROFT_KARP || isFordFulkerson) ? '10px' : ((algorithm === AlgorithmType.METRIC_TSP || algorithm === AlgorithmType.METRIC_TSP_15) ? '9px' : '12px') }}
                >
                  {node.label}
                </motion.text>
                )}
                
                {showBadge && (
                  <motion.g 
                    initial={false}
                    animate={{ x: node.x + (algorithm === AlgorithmType.SMALLEST_ENCLOSING_DISK ? 6 : (algorithm === AlgorithmType.TARJAN ? 8 : 12)), y: node.y - (algorithm === AlgorithmType.SMALLEST_ENCLOSING_DISK ? 8 : (algorithm === AlgorithmType.TARJAN ? 10 : 12)) }}
                  >
                    <rect x="0" y="-10" width={algorithm === AlgorithmType.DFS || algorithm === AlgorithmType.TARJAN ? 34 : 24} height="14" rx="4" fill={isLight ? "#ffffff" : "#0f172a"} stroke={isLight ? "#cbd5e1" : "#334155"} strokeWidth="1" />
                    <text x={algorithm === AlgorithmType.DFS || algorithm === AlgorithmType.TARJAN ? 17 : 12} y="-1" textAnchor="middle" className={`text-[9px] font-mono ${isLight ? 'fill-slate-900 font-semibold' : 'fill-white'}`}>
                      {badgeText}
                    </text>
                  </motion.g>
                )}

                {/* Johnson Node Badge: h(v) during BF/Reweight/Transform, d'[u,v] during Dijkstra */}
                {algorithm === AlgorithmType.JOHNSON && currentStep.johnson && (() => {
                  const j = currentStep.johnson;
                  let badgeStr: string | null = null;
                  let pillFill = isLight ? '#ffffff' : '#0f172a';
                  let pillStroke = isLight ? '#cbd5e1' : '#334155';
                  let pillText = isLight ? 'fill-slate-900' : 'fill-white';

                  if ((j.phase === 'BELLMAN_FORD' || j.phase === 'REWEIGHT' || j.phase === 'TRANSFORM') && j.heights && j.heights[node.id] !== undefined) {
                    if (node.id === 'z' && j.phase !== 'BELLMAN_FORD') return null;
                    badgeStr = `h=${j.heights[node.id]}`;
                    pillFill = isLight ? '#f3e8ff' : '#3b0764';
                    pillStroke = '#a855f7';
                    pillText = isLight ? 'fill-purple-950' : 'fill-purple-100';
                  } else if (j.phase === 'DIJKSTRA' && node.id !== 'z' && j.dijkstraDistances && j.dijkstraDistances[node.id] !== undefined) {
                    const dv = j.dijkstraDistances[node.id];
                    badgeStr = dv === Infinity ? '∞' : `${dv}`;
                    pillFill = node.id === j.activeSource ? (isLight ? '#fef3c7' : '#78350f') : (isLight ? '#ecfdf5' : '#064e3b');
                    pillStroke = node.id === j.activeSource ? '#f59e0b' : '#10b981';
                    pillText = isLight ? 'fill-slate-900' : 'fill-white';
                  }

                  if (!badgeStr) return null;
                  const pillW = Math.max(24, badgeStr.length * 6.5 + 10);

                  return (
                    <motion.g
                      initial={false}
                      animate={{ x: node.x + 12, y: node.y - 14 }}
                    >
                      <rect x="0" y="-10" width={pillW} height="15" rx="4" fill={pillFill} stroke={pillStroke} strokeWidth="1.2" />
                      <text x={pillW / 2} y="0.5" textAnchor="middle" className={`text-[9px] font-mono font-bold pointer-events-none select-none ${pillText}`}>
                        {badgeStr}
                      </text>
                    </motion.g>
                  );
                })()}

                {/* Floyd-Warshall Role Badge (i, u, v) */}
                {algorithm === AlgorithmType.FLOYD_WARSHALL && currentStep.floydWarshall && (() => {
                  const fw = currentStep.floydWarshall;
                  const roles: string[] = [];
                  if (fw.iNode === node.id) roles.push('i');
                  if (fw.u === node.id) roles.push('u');
                  if (fw.v === node.id) roles.push('v');
                  if (roles.length === 0) return null;

                  const label = roles.join(',');
                  const pillW = Math.max(20, label.length * 7 + 10);
                  const isBothUV = fw.u === node.id && fw.v === node.id;
                  const badgeFill = isBothUV
                    ? (isLight ? '#e0e7ff' : '#312e81')
                    : fw.u === node.id
                      ? (isLight ? '#dbeafe' : '#1e3a8a')
                      : fw.v === node.id
                        ? (isLight ? '#f3e8ff' : '#581c87')
                        : (isLight ? '#fef3c7' : '#78350f');
                  const badgeStroke = isBothUV
                    ? '#6366f1'
                    : fw.u === node.id
                      ? '#3b82f6'
                      : fw.v === node.id
                        ? '#a855f7'
                        : '#f59e0b';
                  const textFill = isLight ? 'fill-slate-900' : 'fill-white';

                  return (
                    <motion.g
                      initial={false}
                      animate={{ x: node.x + 12, y: node.y - 14 }}
                    >
                      <rect x="0" y="-10" width={pillW} height="15" rx="5" fill={badgeFill} stroke={badgeStroke} strokeWidth="1.2" />
                      <text x={pillW / 2} y="0.5" textAnchor="middle" className={`text-[9px] font-mono font-bold pointer-events-none select-none ${textFill}`}>
                        {label}
                      </text>
                    </motion.g>
                  );
                })()}
                

              </g>
            );
          })}
        </g>

      </svg>
      
      {/* Floyd Cycle Finding: Tortoise and Rabbit Emojis (HTML Layer for Z-Index > Array) */}
      {algorithm === AlgorithmType.FINDING_DUPLICATES_FLOYD && currentStep.findingDuplicatesFloyd && (
          <div className="absolute top-0 left-0 w-full h-full pointer-events-none overflow-hidden z-50">
             {graph.nodes.map(node => {
                 const { igel, hase } = currentStep.findingDuplicatesFloyd!;
                 const nodeIdNum = parseInt(node.id);
                 const isTortoise = igel === nodeIdNum;
                 const isRabbit = hase === nodeIdNum;
                 
                 if (!isTortoise && !isRabbit) return null;
                 
                 // Position above node
                 const yOffset = isTortoise && isRabbit ? -35 : -28;
                 
                 return (
                     <motion.div
                         key={`emoji-${node.id}`}
                         initial={false}
                         animate={{ x: node.x, y: node.y + yOffset }}
                         transition={{ duration: 0.3 }}
                         className="absolute top-0 left-0 text-lg pointer-events-none select-none flex items-center justify-center -translate-x-1/2 -translate-y-1/2"
                         style={{ fontSize: '20px', width: 40, height: 40 }}
                     >
                         {isTortoise && isRabbit ? '🦔🐇' : (isTortoise ? '🦔' : '🐇')}
                     </motion.div>
                 );
             })}
          </div>
      )}

      {/* Euler A&D: Turtle and Rabbit Emojis */}
      {algorithm === AlgorithmType.EULER_AD && (currentStep.eulerTurtleNodeId || currentStep.eulerRabbitNodeId) && (() => {
          const turtleNode = currentStep.eulerTurtleNodeId ? graph.nodes.find(n => n.id === currentStep.eulerTurtleNodeId) : null;
          const rabbitNode = currentStep.eulerRabbitNodeId ? graph.nodes.find(n => n.id === currentStep.eulerRabbitNodeId) : null;
          const sameNode = Boolean(turtleNode && rabbitNode && turtleNode.id === rabbitNode.id);

          return (
              <div className="absolute top-0 left-0 w-full h-full pointer-events-none overflow-hidden z-50">
                  {turtleNode && (
                      <motion.div
                          key="euler-turtle"
                          initial={false}
                          animate={{ x: turtleNode.x + (sameNode ? -11 : 0), y: turtleNode.y - 28 }}
                          transition={{ duration: 0.3 }}
                          className="absolute top-0 left-0 text-lg pointer-events-none select-none flex items-center justify-center -translate-x-1/2 -translate-y-1/2"
                          style={{ fontSize: '20px', width: 32, height: 32 }}
                      >
                          🐢
                      </motion.div>
                  )}
                  {rabbitNode && (
                      <motion.div
                          key="euler-rabbit"
                          initial={false}
                          animate={{ x: rabbitNode.x + (sameNode ? 11 : 0), y: rabbitNode.y - 28 }}
                          transition={{ duration: 0.3 }}
                          className="absolute top-0 left-0 text-lg pointer-events-none select-none flex items-center justify-center -translate-x-1/2 -translate-y-1/2"
                          style={{ fontSize: '20px', width: 32, height: 32 }}
                      >
                          🐇
                      </motion.div>
                  )}
              </div>
          );
      })()}

      {/* Legend for Johnson (only shown when displaying a Shortest Path Tree) */}
      {algorithm === AlgorithmType.JOHNSON && currentStep.johnson && (currentStep.johnson.phase === 'BELLMAN_FORD' || currentStep.johnson.phase === 'DIJKSTRA') && (
        <div className={`absolute top-2 left-2 backdrop-blur-sm px-2.5 py-1.5 rounded-lg border pointer-events-none flex items-center gap-1.5 text-[10px] font-semibold ${isLight ? 'bg-white/90 border-slate-300 text-slate-700 shadow-sm' : 'bg-slate-800/85 border-slate-700 text-slate-300'}`}>
          <span className="w-3 h-0.5 rounded-full inline-block bg-emerald-500" />
          <span>Shortest Path Tree</span>
        </div>
      )}

      {/* Legend & Allowed Set for Floyd-Warshall */}
      {algorithm === AlgorithmType.FLOYD_WARSHALL && currentStep.floydWarshall && (
        <>
          <div className={`absolute top-2 left-2 backdrop-blur-sm px-2.5 py-1.5 rounded-lg border pointer-events-none flex items-center gap-3 text-[10px] font-semibold ${isLight ? 'bg-white/90 border-slate-300 text-slate-700 shadow-sm' : 'bg-slate-800/85 border-slate-700 text-slate-300'}`}>
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full inline-block border border-red-400" style={{ backgroundColor: isLight ? '#fecaca' : '#7f2c33' }} />
              <span>Not allowed (&gt; i)</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full inline-block bg-amber-500" />
              <span>i</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full inline-block border-2 border-blue-500" />
              <span>u</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full inline-block border-2 border-purple-500" />
              <span>v</span>
            </div>
          </div>
          <div className={`absolute top-2 right-2 backdrop-blur-sm px-2.5 py-1.5 rounded-lg border pointer-events-none text-[10px] font-mono font-bold ${isLight ? 'bg-white/90 border-slate-300 text-slate-800 shadow-sm' : 'bg-slate-800/85 border-slate-700 text-slate-200'}`}>
            Allowed: {currentStep.floydWarshall.iteration === 0
              ? '∅'
              : `{${currentStep.floydWarshall.nodeOrder.slice(0, currentStep.floydWarshall.iteration).join(', ')}}`}
          </div>
        </>
      )}

      {/* Legend for Ford-Fulkerson */}
      {isFordFulkerson && (
        <div className="absolute top-2 left-2 bg-slate-800/80 backdrop-blur-sm p-2 rounded-lg border border-slate-700 pointer-events-none">
            <div className="flex items-center gap-2 text-xs font-mono">
                <span className="text-blue-500 font-bold">flow value</span>
                <span className="text-slate-400">/</span>
                <span className="text-slate-300">capacity</span>
            </div>
        </div>
      )}

      {/* Total Flow Display for Ford-Fulkerson */}
      {isFordFulkerson && currentStep.totalFlow !== undefined && (
        <div className="absolute top-2 right-2 bg-slate-800/80 backdrop-blur-sm p-2 rounded-lg border border-slate-700 pointer-events-none">
            <div className="text-xs font-mono font-bold text-white">
                val(f) = <span className="text-blue-500">{currentStep.totalFlow}</span>
            </div>
        </div>
      )}
    </div>
  );
};

export default GraphCanvas;
