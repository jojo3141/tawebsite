
import React, { useEffect, useRef } from 'react';
import { 
    PSEUDOCODE_DIJKSTRA, PSEUDOCODE_DIJKSTRA_UNDIRECTED,
    PSEUDOCODE_DIJKSTRA_HIGH_LEVEL, PSEUDOCODE_DIJKSTRA_HIGH_LEVEL_UNDIRECTED, DijkstraMode,
    PSEUDOCODE_BFS, PSEUDOCODE_BFS_UNDIRECTED,
    PSEUDOCODE_DFS, PSEUDOCODE_DFS_UNDIRECTED, PSEUDOCODE_DFS_TOPO, DFSMode,
    PSEUDOCODE_BELLMAN_FORD, PSEUDOCODE_BELLMAN_FORD_UNDIRECTED,
    PSEUDOCODE_FLOYD_WARSHALL,
    PSEUDOCODE_JOHNSON,
    PSEUDOCODE_PRIM, PSEUDOCODE_PRIM_DETAILED, PSEUDOCODE_PRIM_DETAILED_EDGE, PrimMode, PrimPQType,
    PSEUDOCODE_KRUSKAL, PSEUDOCODE_KRUSKAL_TREES, PSEUDOCODE_KRUSKAL_ARRAY_LISTS, KruskalMode, KruskalUFType,
    PSEUDOCODE_TARJAN, PSEUDOCODE_EULER, PSEUDOCODE_EULER_AD,
    PSEUDOCODE_GREEDY_MATCHING, PSEUDOCODE_HOPCROFT_KARP,
    PSEUDOCODE_GREEDY_COLORING, PSEUDOCODE_SMALLEST_LAST_COLORING, PSEUDOCODE_FORD_FULKERSON, PSEUDOCODE_LONG_PATH, PSEUDOCODE_HAMILTON_PATH, PSEUDOCODE_MIN_EDGE_CUT, PSEUDOCODE_SMALLEST_ENCLOSING_DISK, PSEUDOCODE_JARVIS_WRAP, PSEUDOCODE_LOCAL_REPAIR, PSEUDOCODE_FINDING_DUPLICATES_HASH, PSEUDOCODE_BLOOM_FILTER, PSEUDOCODE_FINDING_DUPLICATES_FLOYD, PSEUDOCODE_METRIC_TSP, PSEUDOCODE_METRIC_TSP_15,
    AlgorithmType 
} from '@/types/graph';
import {
    PSEUDOCODE_BUBBLE_SORT, PSEUDOCODE_SELECTION_SORT,
    PSEUDOCODE_INSERTION_SORT, PSEUDOCODE_MERGE_SORT,
    PSEUDOCODE_QUICK_SORT, PSEUDOCODE_HEAP_SORT,
    SortingAlgorithmType
} from '@/types/sorting';
import {
    PSEUDOCODE_FIBONACCI, PSEUDOCODE_MAX_SUBARRAY,
    PSEUDOCODE_FIBONACCI_TOP_DOWN, PSEUDOCODE_MAX_SUBARRAY_TOP_DOWN,
    PSEUDOCODE_JUMP_GAME, PSEUDOCODE_LCS, PSEUDOCODE_LCS_TOP_DOWN,
    PSEUDOCODE_EDIT_DISTANCE, PSEUDOCODE_EDIT_DISTANCE_TOP_DOWN,
    PSEUDOCODE_SUBSET_SUM, PSEUDOCODE_SUBSET_SUM_TOP_DOWN,
    PSEUDOCODE_KNAPSACK, PSEUDOCODE_KNAPSACK_TOP_DOWN,
    PSEUDOCODE_LAS,
    DPAlgorithmType, DPApproach
} from '@/types/dp';
import { clsx } from 'clsx';
import { Code } from 'lucide-react';
import 'katex/dist/katex.min.css';
import { InlineMath } from 'react-katex';
import { useAlgorithmsTheme } from '@/context/AlgorithmsThemeContext';

interface PseudocodeViewerProps {
  activeLine: number | number[];
  algorithm: AlgorithmType | SortingAlgorithmType | DPAlgorithmType;
  isDirected?: boolean;
  dpApproach?: DPApproach;
  dfsMode?: DFSMode;
  dijkstraMode?: DijkstraMode;
  primMode?: PrimMode;
  primPQType?: PrimPQType;
  kruskalMode?: KruskalMode;
  kruskalUFType?: KruskalUFType;
}

const ALGORITHM_RUNTIMES: Record<string, string> = {
    // Graph Algorithms
    [AlgorithmType.DFS]: "\\mathcal{O}(n+m)",
    [AlgorithmType.BFS]: "\\mathcal{O}(n+m)",
    [AlgorithmType.DIJKSTRA]: "\\mathcal{O}((n+m) \\cdot \\log n)",
    [AlgorithmType.BELLMAN_FORD]: "\\mathcal{O}(n \\cdot m)",
    [AlgorithmType.FLOYD_WARSHALL]: "\\mathcal{O}(n^3)",
    [AlgorithmType.JOHNSON]: "\\mathcal{O}(n \\cdot (n + m) \\log n)",
    [AlgorithmType.PRIM]: "\\mathcal{O}((n+m) \\cdot \\log n)",
    [AlgorithmType.KRUSKAL]: "\\mathcal{O}(m \\log m)",
    [AlgorithmType.TARJAN]: "\\mathcal{O}(m)",
    [AlgorithmType.EULER]: "\\mathcal{O}(m)",
    [AlgorithmType.EULER_AD]: "\\mathcal{O}(m)",
    [AlgorithmType.GREEDY_MATCHING]: "\\mathcal{O}(m)",
    [AlgorithmType.HOPCROFT_KARP]: "\\mathcal{O}(m\\sqrt{n})",
    [AlgorithmType.GREEDY_COLORING]: "\\mathcal{O}(n+m)",
    [AlgorithmType.SMALLEST_LAST_COLORING]: "\\mathcal{O}(n+m)",
    [AlgorithmType.FORD_FULKERSON]: "\\mathcal{O}(n \\cdot m \\cdot \\text{maxCapacity})",
    [AlgorithmType.LONG_PATH]: "\\mathcal{O}(\\lambda(2e)^kkm)",
    [AlgorithmType.HAMILTON_PATH]: "\\mathcal{O}(n^2 \\cdot 2^n)",
    [AlgorithmType.MINIMUM_EDGE_CUT]: "\\mathcal{O}(\\lambda n^4)",
    [AlgorithmType.SMALLEST_ENCLOSING_DISK]: "\\mathcal{O}(n \\cdot \\log n)",
    [AlgorithmType.JARVIS_WRAP]: "\\mathcal{O}(n \\cdot h)",
    [AlgorithmType.LOCAL_REPAIR]: "\\mathcal{O}(n \\cdot \\log n)",
    [AlgorithmType.FINDING_DUPLICATES_HASH]: "\\mathcal{O}(n \\log n + |\\text{duplicates}| + |\\text{collisions}|)",
    [AlgorithmType.BLOOM_FILTER]: "\\mathcal{O}(k\\cdot n)",
    [AlgorithmType.FINDING_DUPLICATES_FLOYD]: "\\mathcal{O}(n)",
    [AlgorithmType.METRIC_TSP]: "\\mathcal{O}(n^2)",
    [AlgorithmType.METRIC_TSP_15]: "\\mathcal{O}(n^3)",

    // Sorting Algorithms
    [SortingAlgorithmType.BUBBLE_SORT]: "\\mathcal{O}(n^2)",
    [SortingAlgorithmType.SELECTION_SORT]: "\\mathcal{O}(n^2)",
    [SortingAlgorithmType.INSERTION_SORT]: "\\mathcal{O}(n^2)",
    [SortingAlgorithmType.MERGE_SORT]: "\\mathcal{O}(n \\log n)",
    [SortingAlgorithmType.QUICK_SORT]: "\\mathcal{O}(n^2)",
    [SortingAlgorithmType.HEAP_SORT]: "\\mathcal{O}(n \\log n)",

    // DP Algorithms
    [DPAlgorithmType.FIBONACCI]: "\\mathcal{O}(n)",
    [DPAlgorithmType.MAXIMUM_SUBARRAY_SUM]: "\\mathcal{O}(n)",
    [DPAlgorithmType.JUMP_GAME]: "\\mathcal{O}(n)",
    [DPAlgorithmType.LCS]: "\\mathcal{O}(n \\cdot m)",
    [DPAlgorithmType.EDIT_DISTANCE]: "\\mathcal{O}(n \\cdot m)",
    [DPAlgorithmType.SUBSET_SUM]: "\\mathcal{O}(n \\cdot target)",
    [DPAlgorithmType.KNAPSACK]: " \\mathcal{O}(n \\cdot W)",
    [DPAlgorithmType.LAS]: "\\mathcal{O}(n^2)",
};

const PseudocodeViewer: React.FC<PseudocodeViewerProps> = ({ activeLine, algorithm, isDirected = true, dpApproach = 'BOTTOM_UP', dfsMode = 'TIMESTAMPS', dijkstraMode = 'DETAILED', primMode = 'HIGH_LEVEL', primPQType = 'VERTEX', kruskalMode = 'HIGH_LEVEL', kruskalUFType = 'TREES' }) => {
  const { theme } = useAlgorithmsTheme();
  const isLight = theme === 'light';

  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeRef.current && containerRef.current) {
        const container = containerRef.current;
        const activeElement = activeRef.current;

        const containerRect = container.getBoundingClientRect();
        const activeRect = activeElement.getBoundingClientRect();

        // Check if active element is out of view relative to container
        const isAbove = activeRect.top < containerRect.top;
        const isBelow = activeRect.bottom > containerRect.bottom;

        if (isAbove) {
            // Scroll up just enough to show the element
            container.scrollTop -= (containerRect.top - activeRect.top);
        } else if (isBelow) {
            // Scroll down just enough to show the element
            container.scrollTop += (activeRect.bottom - containerRect.bottom);
        }
    }
    // Deep compare or simple length check for array dependency might be needed, 
    // but usually reference change is enough if new array created key-step
  }, [activeLine, algorithm, dpApproach, dfsMode, dijkstraMode, primMode, primPQType, kruskalMode, kruskalUFType]);

  let lines: { line: number, text: string, indent: number }[] = [];
  
  // Graph Algorithms
  if (Object.values(AlgorithmType).includes(algorithm as AlgorithmType)) {
      const graphAlgo = algorithm as AlgorithmType;
      if (graphAlgo === AlgorithmType.DIJKSTRA) {
          lines = dijkstraMode === 'HIGH_LEVEL'
            ? (isDirected ? PSEUDOCODE_DIJKSTRA_HIGH_LEVEL : PSEUDOCODE_DIJKSTRA_HIGH_LEVEL_UNDIRECTED)
            : (isDirected ? PSEUDOCODE_DIJKSTRA : PSEUDOCODE_DIJKSTRA_UNDIRECTED);
      } else if (graphAlgo === AlgorithmType.BFS) {
          lines = isDirected ? PSEUDOCODE_BFS : PSEUDOCODE_BFS_UNDIRECTED;
      } else if (graphAlgo === AlgorithmType.DFS) {
          lines = dfsMode === 'TOPOLOGICAL_SORT' ? PSEUDOCODE_DFS_TOPO : (isDirected ? PSEUDOCODE_DFS : PSEUDOCODE_DFS_UNDIRECTED);
      } else if (graphAlgo === AlgorithmType.BELLMAN_FORD) {
          lines = isDirected ? PSEUDOCODE_BELLMAN_FORD : PSEUDOCODE_BELLMAN_FORD_UNDIRECTED;
      } else if (graphAlgo === AlgorithmType.FLOYD_WARSHALL) {
          lines = PSEUDOCODE_FLOYD_WARSHALL;
      } else if (graphAlgo === AlgorithmType.JOHNSON) {
          lines = PSEUDOCODE_JOHNSON;
      } else if (graphAlgo === AlgorithmType.PRIM) {
          lines = primMode === 'DETAILED'
            ? (primPQType === 'EDGE' ? PSEUDOCODE_PRIM_DETAILED_EDGE : PSEUDOCODE_PRIM_DETAILED)
            : PSEUDOCODE_PRIM;
      } else if (graphAlgo === AlgorithmType.KRUSKAL) {
          lines = kruskalMode === 'DETAILED'
            ? (kruskalUFType === 'ARRAY_LISTS' ? PSEUDOCODE_KRUSKAL_ARRAY_LISTS : PSEUDOCODE_KRUSKAL_TREES)
            : PSEUDOCODE_KRUSKAL;
      }
      else if (graphAlgo === AlgorithmType.TARJAN) lines = PSEUDOCODE_TARJAN;
      else if (graphAlgo === AlgorithmType.EULER) lines = PSEUDOCODE_EULER;
      else if (graphAlgo === AlgorithmType.EULER_AD) lines = PSEUDOCODE_EULER_AD;
      else if (graphAlgo === AlgorithmType.GREEDY_MATCHING) lines = PSEUDOCODE_GREEDY_MATCHING;
      else if (graphAlgo === AlgorithmType.HOPCROFT_KARP) lines = PSEUDOCODE_HOPCROFT_KARP;
      else if (graphAlgo === AlgorithmType.GREEDY_COLORING) lines = PSEUDOCODE_GREEDY_COLORING;
      else if (graphAlgo === AlgorithmType.SMALLEST_LAST_COLORING) lines = PSEUDOCODE_SMALLEST_LAST_COLORING;
      else if (graphAlgo === AlgorithmType.FORD_FULKERSON) lines = PSEUDOCODE_FORD_FULKERSON;
      else if (graphAlgo === AlgorithmType.LONG_PATH) lines = PSEUDOCODE_LONG_PATH;
      else if (graphAlgo === AlgorithmType.HAMILTON_PATH) lines = PSEUDOCODE_HAMILTON_PATH;
      else if (graphAlgo === AlgorithmType.MINIMUM_EDGE_CUT) lines = PSEUDOCODE_MIN_EDGE_CUT;
      else if (graphAlgo === AlgorithmType.SMALLEST_ENCLOSING_DISK) lines = PSEUDOCODE_SMALLEST_ENCLOSING_DISK;
      else if (graphAlgo === AlgorithmType.JARVIS_WRAP) lines = PSEUDOCODE_JARVIS_WRAP;
      else if (graphAlgo === AlgorithmType.LOCAL_REPAIR) lines = PSEUDOCODE_LOCAL_REPAIR;
      else if (algorithm === AlgorithmType.FINDING_DUPLICATES_HASH) {
          lines = PSEUDOCODE_FINDING_DUPLICATES_HASH;
      }
      else if (algorithm === AlgorithmType.BLOOM_FILTER) {
          lines = PSEUDOCODE_BLOOM_FILTER;
      }
      else if (algorithm === AlgorithmType.FINDING_DUPLICATES_FLOYD) {
          lines = PSEUDOCODE_FINDING_DUPLICATES_FLOYD;
      }
      else if (algorithm === AlgorithmType.METRIC_TSP) {
          lines = PSEUDOCODE_METRIC_TSP;
      }
      else if (algorithm === AlgorithmType.METRIC_TSP_15) {
          lines = PSEUDOCODE_METRIC_TSP_15;
      }
  }
  // Sorting Algorithms
  else if (Object.values(SortingAlgorithmType).includes(algorithm as SortingAlgorithmType)) {
      const sortAlgo = algorithm as SortingAlgorithmType;
      if (sortAlgo === SortingAlgorithmType.BUBBLE_SORT) lines = PSEUDOCODE_BUBBLE_SORT;
      else if (sortAlgo === SortingAlgorithmType.SELECTION_SORT) lines = PSEUDOCODE_SELECTION_SORT;
      else if (sortAlgo === SortingAlgorithmType.INSERTION_SORT) lines = PSEUDOCODE_INSERTION_SORT;
      else if (sortAlgo === SortingAlgorithmType.MERGE_SORT) lines = PSEUDOCODE_MERGE_SORT;
      else if (sortAlgo === SortingAlgorithmType.QUICK_SORT) lines = PSEUDOCODE_QUICK_SORT;
      else if (sortAlgo === SortingAlgorithmType.HEAP_SORT) lines = PSEUDOCODE_HEAP_SORT;
  }
  // DP Algorithms
  else if (Object.values(DPAlgorithmType).includes(algorithm as DPAlgorithmType)) {
      const dpAlgo = algorithm as DPAlgorithmType;
      if (dpAlgo === DPAlgorithmType.FIBONACCI) {
          lines = dpApproach === 'TOP_DOWN' ? PSEUDOCODE_FIBONACCI_TOP_DOWN : PSEUDOCODE_FIBONACCI;
      }
      else if (dpAlgo === DPAlgorithmType.MAXIMUM_SUBARRAY_SUM) {
          lines = dpApproach === 'TOP_DOWN' ? PSEUDOCODE_MAX_SUBARRAY_TOP_DOWN : PSEUDOCODE_MAX_SUBARRAY;
      }
      else if (dpAlgo === DPAlgorithmType.JUMP_GAME) {
          lines = PSEUDOCODE_JUMP_GAME;
      }
      else if (dpAlgo === DPAlgorithmType.LCS) {
          lines = dpApproach === 'TOP_DOWN' ? PSEUDOCODE_LCS_TOP_DOWN : PSEUDOCODE_LCS;
      }
      else if (dpAlgo === DPAlgorithmType.EDIT_DISTANCE) {
          lines = dpApproach === 'TOP_DOWN' ? PSEUDOCODE_EDIT_DISTANCE_TOP_DOWN : PSEUDOCODE_EDIT_DISTANCE;
      }
      else if (dpAlgo === DPAlgorithmType.SUBSET_SUM) {
          lines = dpApproach === 'TOP_DOWN' ? PSEUDOCODE_SUBSET_SUM_TOP_DOWN : PSEUDOCODE_SUBSET_SUM;
      }
      else if (dpAlgo === DPAlgorithmType.KNAPSACK) {
          lines = dpApproach === 'TOP_DOWN' ? PSEUDOCODE_KNAPSACK_TOP_DOWN : PSEUDOCODE_KNAPSACK;
      }
      else if (dpAlgo === DPAlgorithmType.LAS) {
          lines = PSEUDOCODE_LAS;
      }
  }

  const runtime = ALGORITHM_RUNTIMES[algorithm];

  return (
    <div data-pseudocode-panel className={`rounded-xl border overflow-hidden flex flex-col h-full ${isLight ? 'bg-white border-slate-300 shadow-sm' : 'bg-slate-800 border-slate-700'}`}>
      <div className={`px-3 py-2 border-b flex justify-between items-center ${isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-700'}`}>
        <div className={`flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider ${isLight ? 'text-slate-900' : 'text-slate-400'}`}>
          <Code size={14} className={isLight ? "text-indigo-700" : "text-indigo-400"} />
          <span>{(algorithm === 'EULER' || algorithm === 'EULER_AD') ? 'EULER TOUR' : algorithm === 'GREEDY_MATCHING' ? 'GREEDY MATCHING' : algorithm === 'HOPCROFT_KARP' ? 'HOPCROFT-KARP' : algorithm === 'FLOYD_WARSHALL' ? 'FLOYD-WARSHALL' : algorithm === 'HAMILTON_PATH' ? 'HAMILTON CYCLE' : algorithm.replace(/_/g, ' ')}</span>
        </div>
        {runtime && (
             <span className={`text-xs ${isLight ? 'text-blue-950 font-bold' : 'text-blue-300'}`}>
                <InlineMath math={runtime} />
             </span>
        )}
      </div>
      <div className="p-4 overflow-auto flex-1" ref={containerRef}>
        <div className="font-mono text-sm space-y-0.5">
          {lines.map((item, index) => {
            const isActive = Array.isArray(activeLine) ? activeLine.includes(item.line) : item.line === activeLine;
            // Ref for the first active line to handle scrolling
            const isFirstActive = Array.isArray(activeLine) ? activeLine[0] === item.line : item.line === activeLine;
            // For empty lines (spacers)
            if (!item.text) return <div key={index} className="h-4" />;
            
            const renderDVar = (supText: string, subText: string) => (
              <span className="inline-flex items-center align-middle mx-[1px]">
                <span>d</span>
                <span className="inline-flex flex-col leading-[1.05] text-[0.68em] ml-[1px] -my-1">
                  <span>{supText}</span>
                  <span>{subText}</span>
                </span>
              </span>
            );

            return (
              <div
                key={index}
                ref={isFirstActive ? activeRef : null}
                className={clsx(
                  "px-2 py-1 rounded transition-colors duration-200",
                  algorithm === AlgorithmType.FLOYD_WARSHALL && item.text === 'INIT_PIECEWISE' && "flex items-center",
                  isActive 
                    ? (isLight ? "pseudocode-line-active bg-amber-100 text-black border-l-4 border-amber-600 font-semibold shadow-sm" : "bg-yellow-900/60 text-yellow-200 border-l-2 border-yellow-500 font-semibold") 
                    : (isLight ? "pseudocode-line text-black font-normal hover:bg-slate-100 border-l-4 border-white hover:border-slate-100" : "text-slate-400 hover:bg-slate-700/30")
                )}
                style={{ paddingLeft: `${item.indent * 12 + 8}px` }}
              >
                <span className={`pseudocode-line-num inline-block w-6 shrink-0 select-none text-[10px] mr-2 font-mono ${isLight ? 'text-slate-500 font-medium' : 'text-slate-600'}`}>{item.line}</span>
                {algorithm === AlgorithmType.FLOYD_WARSHALL && item.text === 'INIT_PIECEWISE' ? (
                  <div className="inline-flex items-center justify-between flex-1 gap-3 flex-wrap">
                    <div className="inline-flex items-center gap-1.5">
                      <span>{renderDVar('0', 'u,v')} ←</span>
                      <svg width="10" height="58" viewBox="0 0 10 58" className="shrink-0 overflow-visible" aria-hidden="true">
                        <path
                          d="M 9 2 C 4 2, 4 6, 4 12 L 4 23 C 4 27, 2 29, 0 29 C 2 29, 4 31, 4 35 L 4 46 C 4 52, 4 56, 9 56"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-[13px] leading-tight">
                        <span>0</span>
                        <span>falls u = v ist,</span>
                        <span>c(u, v)</span>
                        <span>falls (u, v) ∈ E ist,</span>
                        <span>∞</span>
                        <span>sonst</span>
                      </div>
                    </div>
                    <span className={clsx("italic text-xs ml-auto", isLight ? "text-slate-500" : "text-slate-500")}>
                      ▷ Initialisierung
                    </span>
                  </div>
                ) : algorithm === AlgorithmType.FLOYD_WARSHALL && item.text === 'UPDATE_FORMULA' ? (
                  <span>
                    {renderDVar('i', 'u,v')} ← min&#123;{renderDVar('i−1', 'u,v')}, {renderDVar('i−1', 'u,i')} + {renderDVar('i−1', 'i,v')}&#125;
                  </span>
                ) : algorithm === AlgorithmType.EULER_AD
                  ? item.text.split(/(vₗ₊₁|vₗ|v₀|v₁)/g).map((part, i) => {
                      if (part === 'vₗ₊₁') return <React.Fragment key={i}>v<sub className="text-[0.75em] leading-none">ℓ+1</sub></React.Fragment>;
                      if (part === 'vₗ') return <React.Fragment key={i}>v<sub className="text-[0.75em] leading-none">ℓ</sub></React.Fragment>;
                      if (part === 'v₀') return <React.Fragment key={i}>v<sub className="text-[0.75em] leading-none">0</sub></React.Fragment>;
                      if (part === 'v₁') return <React.Fragment key={i}>v<sub className="text-[0.75em] leading-none">1</sub></React.Fragment>;
                      return part;
                    })
                  : (algorithm === AlgorithmType.DFS && dfsMode === 'TOPOLOGICAL_SORT')
                  ? item.text.split(/(u₀|vorne)/g).map((part, i) => {
                      if (part === 'u₀') return <React.Fragment key={i}>u<sub className="text-[0.75em] leading-none">0</sub></React.Fragment>;
                      if (part === 'vorne') return <em key={i} className="italic">vorne</em>;
                      return part;
                    })
                  : (algorithm === AlgorithmType.DIJKSTRA && dijkstraMode === 'HIGH_LEVEL')
                  ? item.text.split(/(v\*)/g).map((part, i) => {
                      if (part === 'v*') return <React.Fragment key={i}>v<sup className="text-[0.75em] leading-none">*</sup></React.Fragment>;
                      return part;
                    })
                  : algorithm === AlgorithmType.KRUSKAL
                  ? item.text.split(/(e₁|e₂|eₘ|eᵢ|r₁|r₂|S₁|S₂|Sₖ|vₖ)/g).map((part, i) => {
                      const subMap: Record<string, [string, string]> = {
                        'e₁': ['e', '1'], 'e₂': ['e', '2'], 'eₘ': ['e', 'm'], 'eᵢ': ['e', 'i'],
                        'r₁': ['r', '1'], 'r₂': ['r', '2'],
                        'S₁': ['S', '1'], 'S₂': ['S', '2'], 'Sₖ': ['S', 'k'], 'vₖ': ['v', 'k'],
                      };
                      if (subMap[part]) {
                        const [base, sub] = subMap[part];
                        return <React.Fragment key={i}>{base}<sub className="text-[0.75em] leading-none">{sub}</sub></React.Fragment>;
                      }
                      return part;
                    })
                  : algorithm === AlgorithmType.BELLMAN_FORD
                  ? item.text.split(/(min_\{\(u,v\)∈E\})/g).map((part, i) => {
                      if (part === 'min_{(u,v)∈E}') return <React.Fragment key={i}>min<sub className="text-[0.75em] leading-none">(u,v)∈E</sub></React.Fragment>;
                      return part;
                    })
                  : item.text}
              </div>
            );
          })}

          {/* Tarjan Explanation Box */}
          {algorithm === AlgorithmType.TARJAN && (
             <div className={`mt-6 p-3 rounded-lg text-xs border ${isLight ? 'bg-slate-50 border-slate-300 text-slate-950' : 'bg-slate-700/30 border-slate-600/50 text-slate-300'}`}>
                <div className={`font-extrabold mb-2 uppercase tracking-wider text-[10px] ${isLight ? 'text-indigo-900' : 'text-indigo-300'}`}>Conditions</div>
                <div className="space-y-3">
                   <div className="flex items-start gap-2">
                       <div className="mt-0.5">
                         <span className={`font-extrabold block mb-0.5 ${isLight ? 'text-black' : 'text-slate-200'}`}>Articulation Point</span> 
                         <ul className={`list-disc pl-3 space-y-1 ${isLight ? 'text-black font-semibold marker:text-slate-700' : 'text-slate-400 marker:text-slate-600'}`}>
                            <li>For non-root <InlineMath math="u"/>: if child <InlineMath math="v"/> has <InlineMath math="low[v] \ge dfs[u]"/></li>
                            <li>For root <InlineMath math="u"/>: if it has <InlineMath math="> 1"/> child in DFS tree</li>
                         </ul>
                      </div>
                   </div>
                   <div className="flex items-start gap-2">
                       <div className="mt-0.5">
                          <span className={`font-extrabold block mb-0.5 ${isLight ? 'text-black' : 'text-slate-200'}`}>Bridge</span> 
                          <span className={isLight ? 'text-black font-semibold' : 'text-slate-400'}>If edge <InlineMath math="(u, v)"/> satisfies <InlineMath math="low[v] > dfs[u]"/></span>
                       </div>
                   </div>
                </div>
             </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PseudocodeViewer;
