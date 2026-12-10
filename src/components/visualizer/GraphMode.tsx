
import React, { useState, useEffect, useCallback } from 'react';
import { generateRandomGraph, generateFloydWarshallGraph, generateJohnsonGraph, generateTarjanGraph, generateEulerianGraph, generateGreedyMatchingGraph, generateHopcroftKarpGraph, generateColoringGraph, generateFordFulkersonGraph, generateLongPathGraph, generateHamiltonPathGraph, generateMinEdgeCutGraph, calculateDijkstraSteps, calculateDijkstraHighLevelSteps, calculateBFSSteps, calculateDFSSteps, calculateDFSTopoSteps, hasDirectedCycle, removeCyclesFromGraph, calculateBellmanFordSteps, calculateFloydWarshallSteps, calculateJohnsonSteps, calculatePrimSteps, calculatePrimDetailedSteps, calculatePrimEdgeBasedSteps, calculateKruskalSteps, calculateKruskalTreeSteps, calculateKruskalArrayListsSteps, calculateTarjanSteps, calculateEulerSteps, calculateEulerADSteps, calculateGreedyMatchingSteps, calculateHopcroftKarpSteps, calculateGreedyColoringSteps, calculateSmallestLastColoringSteps, calculateFordFulkersonSteps, calculateLongPathSteps, calculateHamiltonPathSteps, calculateMinEdgeCutSteps } from '@/utils/graphUtils';
import { generateSmallestEnclosingDiskGraph, calculateSmallestEnclosingDiskSteps } from '@/utils/sedUtils';
import { generateJarvisWrapGraph, calculateJarvisWrapSteps, calculateLocalRepairSteps } from '@/utils/hullUtils';
import { generateFindingDuplicatesHashGraph, calculateFindingDuplicatesHashSteps, calculateBloomFilterSteps } from '@/utils/hashUtils';
import { generateFindingDuplicatesFloydGraph, calculateFindingDuplicatesFloydSteps } from '@/utils/floydUtils';
import { generateMetricTspGraph, calculateMetricTspSteps, calculateMetricTsp15Steps } from '@/utils/metricTspUtils';
import { AnimatePresence, motion } from 'framer-motion';
import GraphCanvas from '@/components/visualizer/GraphCanvas';
import PseudocodeViewer from '@/components/visualizer/PseudocodeViewer';
import DataPanel from '@/components/visualizer/DataPanel';
import VisualizerHeader, { VisualizerMode } from '@/components/visualizer/VisualizerHeader';
import { Graph, AlgorithmStep, AlgorithmType, DFSMode, DijkstraMode, PrimMode, PrimPQType, KruskalMode, KruskalUFType } from '@/types/graph';
import { clsx } from 'clsx';
import { Play, ArrowRight, ArrowLeft, SkipForward, SkipBack } from 'lucide-react';
import { useAlgorithmsTheme } from '@/context/AlgorithmsThemeContext';

interface GraphModeProps {
  mode: VisualizerMode;
  setMode: (mode: VisualizerMode) => void;
  onBack?: () => void;
  initialAlgorithm?: AlgorithmType | string;
  availableAlgorithms?: AlgorithmType[]; // New prop
}

const DEFAULT_ALGORITHMS = [
    AlgorithmType.DFS,
    AlgorithmType.BFS,
    AlgorithmType.DIJKSTRA,
    AlgorithmType.BELLMAN_FORD,
    AlgorithmType.FLOYD_WARSHALL,
    AlgorithmType.JOHNSON,
    AlgorithmType.PRIM,
    AlgorithmType.KRUSKAL,
    AlgorithmType.EULER,
    AlgorithmType.MINIMUM_EDGE_CUT
];

const GraphMode: React.FC<GraphModeProps> = ({ mode, setMode, onBack, initialAlgorithm, availableAlgorithms }) => {
  const { theme } = useAlgorithmsTheme();
  const isLight = theme === 'light';

  // Navigation Order
  const activeAlgorithms = availableAlgorithms || DEFAULT_ALGORITHMS;

  // State
  const [graph, setGraph] = useState<Graph | null>(null);
  const [steps, setSteps] = useState<AlgorithmStep[]>([]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  
  // Ensure we start with a valid algorithm from the active list
  const getInitialAlgo = () => {
      if (initialAlgorithm && activeAlgorithms.includes(initialAlgorithm as AlgorithmType)) {
          return initialAlgorithm as AlgorithmType;
      }
      return activeAlgorithms[0];
  };

  const [algorithm, setAlgorithm] = useState<AlgorithmType>(getInitialAlgo());
  const [dfsMode, setDfsMode] = useState<DFSMode>('TIMESTAMPS');
  const [dijkstraMode, setDijkstraMode] = useState<DijkstraMode>('HIGH_LEVEL');
  const [primMode, setPrimMode] = useState<PrimMode>('HIGH_LEVEL');
  const [primPQType, setPrimPQType] = useState<PrimPQType>('VERTEX');
  const [kruskalMode, setKruskalMode] = useState<KruskalMode>('HIGH_LEVEL');
  const [kruskalUFType, setKruskalUFType] = useState<KruskalUFType>('TREES');
  
  // User preference for graph direction (only applies to non-MST algorithms)
  const [userPreferredDirected, setUserPreferredDirected] = useState<boolean>(true);

  // Helper: These algorithms must be undirected
  const isMstAlgo = (algo: AlgorithmType) => algo === AlgorithmType.PRIM || algo === AlgorithmType.KRUSKAL;
  const isTarjan = (algo: AlgorithmType) => algo === AlgorithmType.TARJAN;
  
  // Helper: These algorithms support the toggle (Exclude MST, Bellman-Ford, Tarjan, Euler, Matching, and Coloring algorithms)
  const supportsDirectionToggle = (algo: AlgorithmType) => !(algo === AlgorithmType.DFS && dfsMode === 'TOPOLOGICAL_SORT') && !isMstAlgo(algo) && !isTarjan(algo) && algo !== AlgorithmType.BELLMAN_FORD && algo !== AlgorithmType.FLOYD_WARSHALL && algo !== AlgorithmType.JOHNSON && algo !== AlgorithmType.EULER && algo !== AlgorithmType.EULER_AD && algo !== AlgorithmType.GREEDY_MATCHING && algo !== AlgorithmType.HOPCROFT_KARP && algo !== AlgorithmType.GREEDY_COLORING && algo !== AlgorithmType.SMALLEST_LAST_COLORING && algo !== AlgorithmType.FORD_FULKERSON && algo !== AlgorithmType.LONG_PATH && algo !== AlgorithmType.HAMILTON_PATH && algo !== AlgorithmType.MINIMUM_EDGE_CUT && algo !== AlgorithmType.SMALLEST_ENCLOSING_DISK && algo !== AlgorithmType.JARVIS_WRAP && algo !== AlgorithmType.LOCAL_REPAIR && algo !== AlgorithmType.FINDING_DUPLICATES_HASH && algo !== AlgorithmType.BLOOM_FILTER && algo !== AlgorithmType.FINDING_DUPLICATES_FLOYD && algo !== AlgorithmType.METRIC_TSP && algo !== AlgorithmType.METRIC_TSP_15;

  // Memoized solver to be stable for useEffect deps
  const solveGraph = useCallback((g: Graph, algo: AlgorithmType, currentDfsMode: DFSMode = dfsMode, currentDijkstraMode: DijkstraMode = dijkstraMode, currentPrimMode: PrimMode = primMode, currentPrimPQType: PrimPQType = primPQType, currentKruskalMode: KruskalMode = kruskalMode, currentKruskalUFType: KruskalUFType = kruskalUFType) => {
    setIsAutoPlaying(false);
    const startNode = g.nodes.length > 0 ? g.nodes[0].id : '';
    
    let solutionSteps: AlgorithmStep[] = [];
    if (algo === AlgorithmType.DIJKSTRA) {
      solutionSteps = currentDijkstraMode === 'HIGH_LEVEL' ? calculateDijkstraHighLevelSteps(g, startNode) : calculateDijkstraSteps(g, startNode);
    } else if (algo === AlgorithmType.BFS) {
      solutionSteps = calculateBFSSteps(g, startNode);
    } else if (algo === AlgorithmType.DFS) {
      solutionSteps = currentDfsMode === 'TOPOLOGICAL_SORT' ? calculateDFSTopoSteps(g, startNode) : calculateDFSSteps(g, startNode);
    } else if (algo === AlgorithmType.BELLMAN_FORD) {
      solutionSteps = calculateBellmanFordSteps(g, startNode);
    } else if (algo === AlgorithmType.FLOYD_WARSHALL) {
      solutionSteps = calculateFloydWarshallSteps(g);
    } else if (algo === AlgorithmType.JOHNSON) {
      solutionSteps = calculateJohnsonSteps(g);
    } else if (algo === AlgorithmType.PRIM) {
      solutionSteps = currentPrimMode === 'DETAILED'
        ? (currentPrimPQType === 'EDGE' ? calculatePrimEdgeBasedSteps(g, startNode) : calculatePrimDetailedSteps(g, startNode))
        : calculatePrimSteps(g, startNode);
    } else if (algo === AlgorithmType.KRUSKAL) {
      solutionSteps = currentKruskalMode === 'DETAILED'
        ? (currentKruskalUFType === 'ARRAY_LISTS' ? calculateKruskalArrayListsSteps(g) : calculateKruskalTreeSteps(g))
        : calculateKruskalSteps(g);
    } else if (algo === AlgorithmType.TARJAN) {
      solutionSteps = calculateTarjanSteps(g, startNode);
    } else if (algo === AlgorithmType.EULER) {
      solutionSteps = calculateEulerSteps(g, startNode);
    } else if (algo === AlgorithmType.EULER_AD) {
      solutionSteps = calculateEulerADSteps(g, startNode);
    } else if (algo === AlgorithmType.GREEDY_MATCHING) {
      solutionSteps = calculateGreedyMatchingSteps(g);
    } else if (algo === AlgorithmType.HOPCROFT_KARP) {
      solutionSteps = calculateHopcroftKarpSteps(g);
    } else if (algo === AlgorithmType.GREEDY_COLORING) {
      solutionSteps = calculateGreedyColoringSteps(g);
    } else if (algo === AlgorithmType.SMALLEST_LAST_COLORING) {
      solutionSteps = calculateSmallestLastColoringSteps(g);
    } else if (algo === AlgorithmType.FORD_FULKERSON) {
      solutionSteps = calculateFordFulkersonSteps(g);
    } else if (algo === AlgorithmType.LONG_PATH) {
      solutionSteps = calculateLongPathSteps(g);
    } else if (algo === AlgorithmType.HAMILTON_PATH) {
      solutionSteps = calculateHamiltonPathSteps(g);
    } else if (algo === AlgorithmType.MINIMUM_EDGE_CUT) {
      solutionSteps = calculateMinEdgeCutSteps(g);
    } else if (algo === AlgorithmType.SMALLEST_ENCLOSING_DISK) {
      solutionSteps = calculateSmallestEnclosingDiskSteps(g);
    } else if (algo === AlgorithmType.JARVIS_WRAP) {
      solutionSteps = calculateJarvisWrapSteps(g);
    } else if (algo === AlgorithmType.LOCAL_REPAIR) {
      solutionSteps = calculateLocalRepairSteps(g);
    } else if (algo === AlgorithmType.FINDING_DUPLICATES_HASH) {
      solutionSteps = calculateFindingDuplicatesHashSteps();
    } else if (algo === AlgorithmType.BLOOM_FILTER) {
      solutionSteps = calculateBloomFilterSteps();
    } else if (algo === AlgorithmType.FINDING_DUPLICATES_FLOYD) {
      // Need graph for this one
      solutionSteps = calculateFindingDuplicatesFloydSteps(g);
    } else if (algo === AlgorithmType.METRIC_TSP) {
      solutionSteps = calculateMetricTspSteps(g);
    } else if (algo === AlgorithmType.METRIC_TSP_15) {
      solutionSteps = calculateMetricTsp15Steps(g);
    }
    
    setSteps(solutionSteps);
    setCurrentStepIndex(0);
  }, [dfsMode, dijkstraMode, primMode, primPQType, kruskalMode, kruskalUFType]);

  // Memoize graph generation
  const generateNewGraph = useCallback(() => {
    setIsAutoPlaying(false);
    const width = 600;
    const height = 420; 
    
    // FLOYD_WARSHALL Specific Directed 6-Node Graph (No Negative Cycles)
    if (algorithm === AlgorithmType.FLOYD_WARSHALL) {
        const newGraph = generateFloydWarshallGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // JOHNSON Specific Directed 6-Node + Node z Graph (No Negative Cycles)
    if (algorithm === AlgorithmType.JOHNSON) {
        const newGraph = generateJohnsonGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // TARJAN Specific Fixed Graph
    if (algorithm === AlgorithmType.TARJAN) {
        const newGraph = generateTarjanGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // EULER Specific Graph (Even Degrees)
    if (algorithm === AlgorithmType.EULER || algorithm === AlgorithmType.EULER_AD) {
        const newGraph = generateEulerianGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // GREEDY_MATCHING Specific Graph (similar to Tarjan structure)
    if (algorithm === AlgorithmType.GREEDY_MATCHING) {
        const newGraph = generateGreedyMatchingGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // HOPCROFT_KARP Specific Graph (bipartite graph with 8+7 nodes)
    if (algorithm === AlgorithmType.HOPCROFT_KARP) {
        const newGraph = generateHopcroftKarpGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // COLORING Specific Graph (similar to Matching)
    if (algorithm === AlgorithmType.GREEDY_COLORING || algorithm === AlgorithmType.SMALLEST_LAST_COLORING) {
        const newGraph = generateColoringGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // FORD_FULKERSON Specific Graph
    if (algorithm === AlgorithmType.FORD_FULKERSON) {
        const newGraph = generateFordFulkersonGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // LONG_PATH Specific Graph
    if (algorithm === AlgorithmType.LONG_PATH) {
        const newGraph = generateLongPathGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // HAMILTON_PATH Specific Graph
    if (algorithm === AlgorithmType.HAMILTON_PATH) {
        const newGraph = generateHamiltonPathGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // SMALLEST_ENCLOSING_DISK Specific Graph
    if (algorithm === AlgorithmType.SMALLEST_ENCLOSING_DISK) {
        const newGraph = generateSmallestEnclosingDiskGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // JARVIS_WRAP / LOCAL_REPAIR Specific Graph
    if (algorithm === AlgorithmType.JARVIS_WRAP || algorithm === AlgorithmType.LOCAL_REPAIR) {
        const newGraph = generateJarvisWrapGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // FINDING_DUPLICATES_HASH Specific Graph (Dummy)
    if (algorithm === AlgorithmType.FINDING_DUPLICATES_HASH || algorithm === AlgorithmType.BLOOM_FILTER) {
        const newGraph = generateFindingDuplicatesHashGraph();
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // FINDING_DUPLICATES_FLOYD Specific Graph
    if (algorithm === AlgorithmType.FINDING_DUPLICATES_FLOYD) {
        const newGraph = generateFindingDuplicatesFloydGraph();
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // MINIMUM_EDGE_CUT Specific Graph
    if (algorithm === AlgorithmType.MINIMUM_EDGE_CUT) {
        const newGraph = generateMinEdgeCutGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // METRIC_TSP Specific Graph
    if (algorithm === AlgorithmType.METRIC_TSP || algorithm === AlgorithmType.METRIC_TSP_15) {
        const newGraph = generateMetricTspGraph(width, height);
        setGraph(newGraph);
        solveGraph(newGraph, algorithm);
        return;
    }

    // Determine settings based on current state
    const uniqueWeights = false;
    
    // If it's an MST algo, force Undirected. 
    // If it's Bellman-Ford, Ford-Fulkerson, or DFS (Topological Sort), force Directed.
    // Else use user preference.
    const isDirected = isMstAlgo(algorithm) ? false : ((algorithm === AlgorithmType.BELLMAN_FORD || (algorithm === AlgorithmType.DFS && dfsMode === 'TOPOLOGICAL_SORT')) ? true : userPreferredDirected);
    
    // Use negative weights for Bellman-Ford AND MST Algorithms
    const hasNegativeWeights = algorithm === AlgorithmType.BELLMAN_FORD || isMstAlgo(algorithm);

    // Reduce edge count for Undirected DFS/BFS to avoid clutter
    const isUndirectedPathfinding = !isDirected && (algorithm === AlgorithmType.DFS || algorithm === AlgorithmType.BFS);
    const minEdges = isUndirectedPathfinding ? 11 : 15;
    const maxEdges = isUndirectedPathfinding ? 14 : 20;

    let newGraph = generateRandomGraph(9, width, height, isDirected, uniqueWeights, hasNegativeWeights, minEdges, maxEdges);
    if (algorithm === AlgorithmType.DFS && dfsMode === 'TOPOLOGICAL_SORT') {
        newGraph = removeCyclesFromGraph(newGraph);
    }
    setGraph(newGraph);
    solveGraph(newGraph, algorithm, dfsMode, dijkstraMode, primMode, primPQType, kruskalMode, kruskalUFType);
  }, [algorithm, dfsMode, dijkstraMode, primMode, primPQType, kruskalMode, kruskalUFType, userPreferredDirected, solveGraph]);

  // Init
  useEffect(() => {
    generateNewGraph();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); 

  // Recalculate steps when algorithm changes, graph type changes, or direction preference changes
  useEffect(() => {
    if (graph) {
       const isTarjan = algorithm === AlgorithmType.TARJAN;
       const isEuler = algorithm === AlgorithmType.EULER || algorithm === AlgorithmType.EULER_AD;
       const isGreedyMatching = algorithm === AlgorithmType.GREEDY_MATCHING;
       const isHopcroftKarp = algorithm === AlgorithmType.HOPCROFT_KARP;
       
       const shouldBeDirected = (isMstAlgo(algorithm) || isTarjan || isEuler || isGreedyMatching || isHopcroftKarp || algorithm === AlgorithmType.GREEDY_COLORING || algorithm === AlgorithmType.SMALLEST_LAST_COLORING || algorithm === AlgorithmType.LONG_PATH || algorithm === AlgorithmType.HAMILTON_PATH || algorithm === AlgorithmType.MINIMUM_EDGE_CUT || algorithm === AlgorithmType.SMALLEST_ENCLOSING_DISK || algorithm === AlgorithmType.JARVIS_WRAP || algorithm === AlgorithmType.LOCAL_REPAIR || algorithm === AlgorithmType.FINDING_DUPLICATES_HASH || algorithm === AlgorithmType.BLOOM_FILTER || algorithm === AlgorithmType.METRIC_TSP || algorithm === AlgorithmType.METRIC_TSP_15) ? false : (algorithm === AlgorithmType.BELLMAN_FORD || algorithm === AlgorithmType.FLOYD_WARSHALL || algorithm === AlgorithmType.JOHNSON || algorithm === AlgorithmType.FORD_FULKERSON || algorithm === AlgorithmType.FINDING_DUPLICATES_FLOYD || (algorithm === AlgorithmType.DFS && dfsMode === 'TOPOLOGICAL_SORT') ? true : userPreferredDirected);
       const graphIsDirected = graph.isDirected !== false; // Default to true if undefined

       const isBellmanFord = algorithm === AlgorithmType.BELLMAN_FORD;
       const isFloydWarshall = algorithm === AlgorithmType.FLOYD_WARSHALL;
       const isJohnson = algorithm === AlgorithmType.JOHNSON;
       
       const shouldHaveNegative = isBellmanFord || isMstAlgo(algorithm); 
       const graphHasNegative = graph.edges.some(e => e.weight < 0);

       // Expected node count: 6 for Floyd-Warshall, 7 for Johnson (6 + z), 15 for Hopcroft-Karp (8+7), 12 for Tarjan/Euler/Greedy/Coloring; 9 for others
       const isColoring = algorithm === AlgorithmType.GREEDY_COLORING || algorithm === AlgorithmType.SMALLEST_LAST_COLORING;
       const isFlow = algorithm === AlgorithmType.FORD_FULKERSON;
       const isLongPath = algorithm === AlgorithmType.LONG_PATH;
       const isMinEdgeCut = algorithm === AlgorithmType.MINIMUM_EDGE_CUT;
       const isSED = algorithm === AlgorithmType.SMALLEST_ENCLOSING_DISK;
       const isJarvisWrap = algorithm === AlgorithmType.JARVIS_WRAP || algorithm === AlgorithmType.LOCAL_REPAIR;
       const isFindingDuplicates = algorithm === AlgorithmType.FINDING_DUPLICATES_HASH || algorithm === AlgorithmType.BLOOM_FILTER;
       const isFloyd = algorithm === AlgorithmType.FINDING_DUPLICATES_FLOYD;
       const isMetricTsp = algorithm === AlgorithmType.METRIC_TSP || algorithm === AlgorithmType.METRIC_TSP_15;
       const expectedNodeCount = isFindingDuplicates ? 0 : isFloydWarshall ? 6 : isJohnson ? 7 : isFloyd ? 15 : isSED ? 40 : isJarvisWrap ? 10 : (isHopcroftKarp || isColoring) ? 15 : (isTarjan || isEuler || isGreedyMatching || isLongPath || isMinEdgeCut) ? 12 : (isFlow ? 11 : (isMetricTsp ? 8 : 9));

       if (graph.nodes.length !== expectedNodeCount) {
           generateNewGraph();
       } else if (shouldBeDirected !== graphIsDirected) {
           // Only regen if direction mismatch AND it's not a fixed graph type that forces it (already covered by shouldBeDirected logic)
           generateNewGraph();
       } else if (!isFloydWarshall && !isJohnson && shouldHaveNegative && !graphHasNegative) {
           generateNewGraph();
       } else if (!isFloydWarshall && !isJohnson && !shouldHaveNegative && graphHasNegative) {
           generateNewGraph();
       } else if (algorithm === AlgorithmType.DFS && dfsMode === 'TOPOLOGICAL_SORT' && hasDirectedCycle(graph)) {
           const acyclicGraph = removeCyclesFromGraph(graph);
           setGraph(acyclicGraph);
           solveGraph(acyclicGraph, algorithm, dfsMode, dijkstraMode, primMode, primPQType, kruskalMode, kruskalUFType);
       } else {
           solveGraph(graph, algorithm, dfsMode, dijkstraMode, primMode, primPQType, kruskalMode, kruskalUFType);
       }
    }
  }, [algorithm, dfsMode, dijkstraMode, primMode, primPQType, kruskalMode, kruskalUFType, userPreferredDirected, graph, generateNewGraph, solveGraph]);

  // Auto Play Logic
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isAutoPlaying && currentStepIndex < steps.length - 1) {
      interval = setInterval(() => {
        setCurrentStepIndex(prev => prev + 1);
      }, 1000);
    } else {
      setIsAutoPlaying(false);
    }
    return () => clearInterval(interval);
  }, [isAutoPlaying, currentStepIndex, steps.length]);

  // Auto Advance Logic (for multi-stage animations)
  useEffect(() => {
    if (steps[currentStepIndex]?.autoAdvance) {
      const timeout = setTimeout(() => {
        if (currentStepIndex < steps.length - 1) {
          setCurrentStepIndex(prev => prev + 1);
        }
      }, 700); // Wait 700ms for animation to complete
      return () => clearTimeout(timeout);
    }
  }, [currentStepIndex, steps]);

  const handleNext = () => {
    if (currentStepIndex < steps.length - 1) {
      setCurrentStepIndex(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(prev => prev - 1);
    }
  };

  // Keyboard navigation (Left / Right arrow keys)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentStepIndex(prev => (prev < steps.length - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentStepIndex(prev => (prev > 0 ? prev - 1 : prev));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [steps.length]);

  const handleJumpToEnd = () => {
      setCurrentStepIndex(steps.length - 1);
  };

  const handleReset = () => {
      setIsAutoPlaying(false);
      setCurrentStepIndex(0);
  };

  const currentStep = steps[currentStepIndex];

  if (!graph || !currentStep) return <div className="h-full flex items-center justify-center text-slate-400">Loading...</div>;

  const showDfsLegend = (algorithm === AlgorithmType.DFS) && currentStep.edgeClassifications && Object.keys(currentStep.edgeClassifications).length > 0;
  const showColoringLegend = (algorithm === AlgorithmType.GREEDY_COLORING || algorithm === AlgorithmType.SMALLEST_LAST_COLORING);

  return (
    <div className="min-h-screen flex flex-col">
      <VisualizerHeader 
        mode={mode}
        setMode={setMode}
        algorithms={activeAlgorithms}
        currentAlgorithm={algorithm}
        setAlgorithm={(algo: string) => setAlgorithm(algo as AlgorithmType)}
        onGenerateNew={generateNewGraph}
        showDirectionToggle={supportsDirectionToggle(algorithm)}
        isDirected={userPreferredDirected}
        setIsDirected={setUserPreferredDirected}
        onBack={onBack}
      />

      {/* Main Content */}
      <main className="flex-1 p-4 pt-6 flex gap-6 items-start">
        
        {/* Left Column: Graph & Controls (STICKY POSITION) */}
        <div className="flex flex-col gap-2 w-auto shrink-0 sticky top-24 z-30">
          
          {/* Unified Card for Graph & Controls */}
          <div className={`${isLight ? 'bg-white/95 border-slate-200 shadow-md' : 'bg-slate-900/50 border-slate-800 shadow-xl'} rounded-2xl border overflow-hidden w-fit flex flex-col`}>
            
            {/* Graph Visualization Section */}
            <div className="relative">
              <GraphCanvas 
                graph={graph} 
                currentStep={currentStep} 
                width={600} 
                height={420} 
                algorithm={algorithm}
                primMode={primMode}
                primPQType={primPQType}
              />
              
              {/* Color Legend for Graph Coloring (Positioned above toast) */}
              {showColoringLegend && (
                <div className={`absolute bottom-20 left-1/2 -translate-x-1/2 backdrop-blur-sm border px-4 py-2 rounded-lg flex items-center gap-3 ${isLight ? 'bg-white/95 border-slate-300 shadow-md' : 'bg-slate-900/80 border-slate-700'}`}>
                  <span className={`text-[10px] uppercase tracking-wider font-semibold ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>Colors:</span>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full" style={{backgroundColor: '#ef4444'}}></div>
                    <span className={`text-[10px] font-bold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>1</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full" style={{backgroundColor: '#f97316'}}></div>
                    <span className={`text-[10px] font-bold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>2</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full" style={{backgroundColor: '#eab308'}}></div>
                    <span className={`text-[10px] font-bold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>3</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full" style={{backgroundColor: '#22c55e'}}></div>
                    <span className={`text-[10px] font-bold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>4</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full" style={{backgroundColor: '#06b6d4'}}></div>
                    <span className={`text-[10px] font-bold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>5</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full" style={{backgroundColor: '#3b82f6'}}></div>
                    <span className={`text-[10px] font-bold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>6</span>
                  </div>
                </div>
              )}
              
              {/* Current Action Toast (Positioned inside graph) */}
              <div className={`absolute bottom-6 left-1/2 -translate-x-1/2 backdrop-blur-md border shadow-xl flex items-center justify-center transition-all px-10 py-3 rounded-full gap-4 min-w-[300px] ${isLight ? 'bg-white/95 border-slate-300 text-slate-800 shadow-slate-300/40' : 'bg-slate-800/90 border-slate-600 text-white shadow-2xl'}`}>
                 <div className="flex items-center gap-3 shrink-0">
                     <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></div>
                     <span className={`text-sm font-medium whitespace-nowrap flex items-center gap-1 ${isLight ? 'text-slate-800' : 'text-white'}`}>
                         {currentStep.description.split(/({{color:\d+}})/g).map((part, i) => {
                             const match = part.match(/{{color:(\d+)}}/);
                             if (match) {
                                 const colorIndex = parseInt(match[1]);
                                 const colorHex = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4'][colorIndex - 1] || '#94a3b8';
                                 return <div key={i} className="w-3 h-3 rounded-full border border-slate-400 inline-block mx-0.5 align-middle" style={{backgroundColor: colorHex}} />;
                             }
                             return <span key={i}>{part}</span>;
                         })}
                     </span>
                 </div>
                 
                 {showDfsLegend && (
                     <>
                         <div className={`w-px h-4 shrink-0 ${isLight ? 'bg-slate-300' : 'bg-slate-600'}`}></div>
                         <div className="flex items-center gap-4">
                              <div className="flex items-center gap-1.5">
                                  <div className={`w-3 h-1 rounded-full ${isLight ? 'bg-emerald-600' : 'bg-green-500'}`}></div>
                                  <span className={`text-[10px] font-semibold ${isLight ? 'text-emerald-700' : 'text-green-200'}`}>Tree</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                  <div className="w-3 h-1 rounded-full" style={{backgroundColor: isLight ? '#e11d48' : '#ec489980'}}></div>
                                  <span className={`text-[10px] font-semibold ${isLight ? 'text-rose-700' : 'text-pink-200'}`}>Back</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                  <div className="w-3 h-1 rounded-full" style={{backgroundColor: isLight ? '#0284c7' : '#38bdf880'}}></div>
                                  <span className={`text-[10px] font-semibold ${isLight ? 'text-sky-800' : 'text-sky-200'}`}>Forward</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                  <div className="w-3 h-1 rounded-full" style={{backgroundColor: isLight ? '#9333ea' : '#a855f780'}}></div>
                                  <span className={`text-[10px] font-semibold ${isLight ? 'text-purple-800' : 'text-purple-200'}`}>Cross</span>
                              </div>
                         </div>
                     </>
                 )}
              </div>
            </div>

            {/* Playback Controls Section */}
            <div className={`border-t p-2 flex items-center justify-between relative z-20 ${isLight ? 'border-slate-200 bg-slate-50/80' : 'border-slate-800 bg-slate-900/50'}`}>
              <div className="flex items-center gap-1">
                <button 
                  onClick={handlePrev}
                  disabled={currentStepIndex === 0}
                  className={`p-2 rounded-lg disabled:opacity-30 transition-colors ${isLight ? 'hover:bg-slate-200 text-slate-700' : 'hover:bg-slate-800 text-slate-400'}`}
                >
                  <ArrowLeft size={20} />
                </button>
                
                <div className={`text-sm font-mono w-32 text-center ${isLight ? 'text-slate-700 font-semibold' : 'text-slate-400'}`}>
                  Step {currentStep.stepId} / {steps.length - 1}
                </div>

                <button 
                  onClick={handleNext}
                  disabled={currentStepIndex === steps.length - 1}
                  className={`p-2 rounded-lg disabled:opacity-30 transition-colors ${isLight ? 'hover:bg-slate-200 text-slate-700' : 'hover:bg-slate-800 text-slate-400'}`}
                >
                  <ArrowRight size={20} />
                </button>
              </div>

              <div className="flex gap-1">
                <button
                   onClick={handleReset}
                   disabled={currentStepIndex === 0}
                   className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-colors border disabled:opacity-50 ${isLight ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300 shadow-sm' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'}`}
                >
                  <SkipBack size={16} /> Reset
                </button>

                <button
                   onClick={() => setIsAutoPlaying(!isAutoPlaying)}
                   className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${isAutoPlaying ? (isLight ? 'bg-red-50 text-red-600 border border-red-200 hover:bg-red-100' : 'bg-red-500/20 text-red-400 hover:bg-red-500/30') : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20'}`}
                >
                  {isAutoPlaying ? 'Pause' : <><Play size={16} fill="currentColor" /> Auto Play</>}
                </button>

                <button 
                  onClick={handleJumpToEnd}
                  disabled={currentStepIndex === steps.length - 1}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-colors border disabled:opacity-50 ${isLight ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300 shadow-sm' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'}`}
                >
                  <SkipForward size={16} /> Jump to End
                </button>
              </div>
            </div>

          </div>
        </div>

        {/* Right Column: Algorithm & Data */}
        <div className="flex flex-col gap-6 flex-1 min-w-[400px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={algorithm}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col gap-6"
            >
              {/* DFS Mode Switcher */}
              {algorithm === AlgorithmType.DFS && (
                <div className={clsx("flex p-1 rounded-lg border w-fit", isLight ? "bg-slate-200/70 border-slate-300" : "bg-slate-800/50 border-slate-800")}>
                  <button
                    onClick={() => setDfsMode('TOPOLOGICAL_SORT')}
                    className={clsx(
                      "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                      dfsMode === 'TOPOLOGICAL_SORT'
                        ? "bg-indigo-600 text-white shadow-sm"
                        : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                    )}
                  >
                    DFS (TOPOLOGICAL SORT)
                  </button>
                  <button
                    onClick={() => setDfsMode('TIMESTAMPS')}
                    className={clsx(
                      "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                      dfsMode === 'TIMESTAMPS'
                        ? "bg-indigo-600 text-white shadow-sm"
                        : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                    )}
                  >
                    DFS (TIMESTAMPS)
                  </button>
                </div>
              )}

              {/* Dijkstra Mode Switcher */}
              {algorithm === AlgorithmType.DIJKSTRA && (
                <div className={clsx("flex p-1 rounded-lg border w-fit", isLight ? "bg-slate-200/70 border-slate-300" : "bg-slate-800/50 border-slate-800")}>
                  <button
                    onClick={() => setDijkstraMode('HIGH_LEVEL')}
                    className={clsx(
                      "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                      dijkstraMode === 'HIGH_LEVEL'
                        ? "bg-indigo-600 text-white shadow-sm"
                        : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                    )}
                  >
                    HIGH LEVEL
                  </button>
                  <button
                    onClick={() => setDijkstraMode('DETAILED')}
                    className={clsx(
                      "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                      dijkstraMode === 'DETAILED'
                        ? "bg-indigo-600 text-white shadow-sm"
                        : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                    )}
                  >
                    DETAILED
                  </button>
                </div>
              )}

              {/* Prim Mode Switcher */}
              {algorithm === AlgorithmType.PRIM && (
                <div className="flex flex-wrap items-center gap-3">
                  <div className={clsx("flex p-1 rounded-lg border w-fit", isLight ? "bg-slate-200/70 border-slate-300" : "bg-slate-800/50 border-slate-800")}>
                    <button
                      onClick={() => setPrimMode('HIGH_LEVEL')}
                      className={clsx(
                        "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                        primMode === 'HIGH_LEVEL'
                          ? "bg-indigo-600 text-white shadow-sm"
                          : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                      )}
                    >
                      HIGH LEVEL
                    </button>
                    <button
                      onClick={() => setPrimMode('DETAILED')}
                      className={clsx(
                        "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                        primMode === 'DETAILED'
                          ? "bg-indigo-600 text-white shadow-sm"
                          : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                      )}
                    >
                      DETAILED
                    </button>
                  </div>

                  {primMode === 'DETAILED' && (
                    <div className={clsx("flex p-1 rounded-lg border w-fit", isLight ? "bg-slate-200/70 border-slate-300" : "bg-slate-800/50 border-slate-800")}>
                      <button
                        onClick={() => setPrimPQType('VERTEX')}
                        className={clsx(
                          "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                          primPQType === 'VERTEX'
                            ? "bg-purple-600 text-white shadow-sm"
                            : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                        )}
                      >
                        VERTEX-BASED PQ
                      </button>
                      <button
                        onClick={() => setPrimPQType('EDGE')}
                        className={clsx(
                          "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                          primPQType === 'EDGE'
                            ? "bg-purple-600 text-white shadow-sm"
                            : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                        )}
                      >
                        EDGE-BASED PQ
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Kruskal Mode Switcher */}
              {algorithm === AlgorithmType.KRUSKAL && (
                <div className="flex flex-wrap items-center gap-3">
                  <div className={clsx("flex p-1 rounded-lg border w-fit", isLight ? "bg-slate-200/70 border-slate-300" : "bg-slate-800/50 border-slate-800")}>
                    <button
                      onClick={() => setKruskalMode('HIGH_LEVEL')}
                      className={clsx(
                        "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                        kruskalMode === 'HIGH_LEVEL'
                          ? "bg-indigo-600 text-white shadow-sm"
                          : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                      )}
                    >
                      HIGH LEVEL
                    </button>
                    <button
                      onClick={() => setKruskalMode('DETAILED')}
                      className={clsx(
                        "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                        kruskalMode === 'DETAILED'
                          ? "bg-indigo-600 text-white shadow-sm"
                          : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                      )}
                    >
                      DETAILED
                    </button>
                  </div>

                  {kruskalMode === 'DETAILED' && (
                    <div className={clsx("flex p-1 rounded-lg border w-fit", isLight ? "bg-slate-200/70 border-slate-300" : "bg-slate-800/50 border-slate-800")}>
                      <button
                        onClick={() => setKruskalUFType('TREES')}
                        className={clsx(
                          "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                          kruskalUFType === 'TREES'
                            ? "bg-purple-600 text-white shadow-sm"
                            : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                        )}
                      >
                        TREES
                      </button>
                      <button
                        onClick={() => setKruskalUFType('ARRAY_LISTS')}
                        className={clsx(
                          "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                          kruskalUFType === 'ARRAY_LISTS'
                            ? "bg-purple-600 text-white shadow-sm"
                            : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                        )}
                      >
                        ARRAYS &amp; LINKED LISTS
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Pseudocode */}
              <div className="shrink-0 h-auto">
                 <PseudocodeViewer 
                   activeLine={currentStep.lineNumber} 
                   algorithm={algorithm} 
                   isDirected={graph.isDirected !== false}
                   dfsMode={dfsMode}
                   dijkstraMode={dijkstraMode}
                   primMode={primMode}
                   primPQType={primPQType}
                   kruskalMode={kruskalMode}
                   kruskalUFType={kruskalUFType}
                 />
              </div>
              
              {/* Data Visualizers */}
              <div className="shrink-0 pb-4">
                 <DataPanel
                   step={currentStep}
                   algorithm={algorithm}
                   graph={graph!}
                   dfsMode={dfsMode}
                   kruskalMode={kruskalMode}
                   kruskalUFType={kruskalUFType}
                 />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

      </main>
    </div>
  );
};

export default GraphMode;
