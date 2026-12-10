
import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, RotateCcw, ChevronDown, Check } from 'lucide-react';
import { clsx } from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import { useAlgorithmsTheme } from '@/context/AlgorithmsThemeContext';
import ThemeToggle from '@/components/visualizer/ThemeToggle';

export type VisualizerMode = 'GRAPH' | 'SORTING' | 'DP' | 'TREES' | 'TARJAN' | 'EULER' | 'GREEDY_MATCHING' | 'HOPCROFT_KARP' | 'GRAPH_COLORING' | 'FORD_FULKERSON' | 'LONG_PATH' | 'HAMILTON_PATH' | 'MINIMUM_EDGE_CUT' | 'SMALLEST_ENCLOSING_DISK' | 'JARVIS_WRAP' | 'FINDING_DUPLICATES_HASH' | 'METRIC_TSP';

interface VisualizerHeaderProps {
  mode: VisualizerMode;
  setMode: (mode: VisualizerMode) => void;
  algorithms: string[];
  currentAlgorithm: string;
  setAlgorithm: (algo: string) => void;
  onGenerateNew?: () => void;
  onBack?: () => void;
  // Graph specific controls
  showDirectionToggle?: boolean;
  isDirected?: boolean;
  setIsDirected?: (val: boolean) => void;
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const formatAlgorithmLabel = (algo: string) => {
  if (algo === 'EULER' || algo === 'EULER_AD') return 'EULER TOUR';
  if (algo === 'GREEDY_MATCHING') return 'GREEDY MATCHING';
  if (algo === 'HOPCROFT_KARP') return 'HOPCROFT-KARP';
  if (algo === 'FLOYD_WARSHALL') return 'FLOYD-WARSHALL';
  if (algo === 'HAMILTON_PATH') return 'HAMILTON CYCLE';
  if (algo === 'METRIC_TSP') return 'METRIC TSP 2-APPROX';
  if (algo === 'METRIC_TSP_15') return 'METRIC TSP 1.5-APPROX';
  return algo.replace(/_/g, ' ');
};

const VisualizerHeader: React.FC<VisualizerHeaderProps> = ({
  mode,
  // setMode, // Unused
  algorithms,
  currentAlgorithm,
  setAlgorithm,
  onGenerateNew,
  onBack,
  showDirectionToggle = false,
  isDirected = true,
  setIsDirected
}) => {
  const { theme } = useAlgorithmsTheme();
  const isLight = theme === 'light';

  const containerRef = useRef<HTMLDivElement>(null);
  const measureItemsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const measureMoreRef = useRef<HTMLSpanElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [visibleCount, setVisibleCount] = useState<number>(algorithms.length);
  const [isOverflowOpen, setIsOverflowOpen] = useState(false);

  const recalculateLayout = useCallback(() => {
    const container = containerRef.current;
    if (!container || algorithms.length === 0) return;

    // Available width inside center grid column minus segmented pill padding & border
    const available = container.clientWidth - 14;
    if (available <= 0) return;

    const widths = algorithms.map((_, idx) => {
      const el = measureItemsRef.current[idx];
      return el ? Math.ceil(el.getBoundingClientRect().width) : 0;
    });

    const totalWidth = widths.reduce((sum, w) => sum + w, 0);
    if (totalWidth <= available) {
      setVisibleCount(algorithms.length);
      return;
    }

    const baseMoreWidth = measureMoreRef.current
      ? Math.ceil(measureMoreRef.current.getBoundingClientRect().width)
      : 84;
    const activeIdx = algorithms.indexOf(currentAlgorithm);
    const activeTriggerWidth = activeIdx >= 0 ? widths[activeIdx] + 24 : baseMoreWidth;

    let used = 0;
    let count = 0;
    for (let i = 0; i < algorithms.length; i++) {
      // If active algorithm stays in the overflow slice (idx >= i + 1), reserve width for its label on the trigger
      const activeWillOverflow = activeIdx >= i + 1;
      const triggerWidth = activeWillOverflow ? Math.max(baseMoreWidth, activeTriggerWidth) : baseMoreWidth;
      if (used + widths[i] + triggerWidth <= available) {
        used += widths[i];
        count = i + 1;
      } else {
        break;
      }
    }

    setVisibleCount(count);
  }, [algorithms, currentAlgorithm]);

  useIsomorphicLayoutEffect(() => {
    recalculateLayout();
  }, [recalculateLayout, showDirectionToggle]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      recalculateLayout();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [recalculateLayout]);

  // Close overflow menu on outside click or Escape
  useEffect(() => {
    if (!isOverflowOpen) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOverflowOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOverflowOpen(false);
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOverflowOpen]);

  const visibleAlgorithms = algorithms.slice(0, visibleCount);
  const overflowAlgorithms = algorithms.slice(visibleCount);
  const activeInOverflow = overflowAlgorithms.includes(currentAlgorithm);

  useEffect(() => {
    if (overflowAlgorithms.length === 0 && isOverflowOpen) {
      setIsOverflowOpen(false);
    }
  }, [overflowAlgorithms.length, isOverflowOpen]);

  return (
    <header className={clsx(
      "border-b px-4 py-2 grid grid-cols-[auto_1fr_auto] items-center sticky top-0 z-40 shadow-md gap-4 transition-colors duration-200",
      isLight ? "bg-white/95 backdrop-blur-md border-slate-200 text-slate-900" : "bg-slate-900 border-slate-800"
    )}>
      
      {/* 1. Back Button */}
      <div className="flex items-center">
         {onBack ? (
            <button 
                onClick={onBack}
                className={clsx(
                  "flex items-center gap-2 px-3 py-1.5 rounded-lg transition-colors",
                  isLight ? "text-slate-600 hover:text-slate-900 hover:bg-slate-100" : "text-slate-400 hover:text-white hover:bg-slate-800"
                )}
            >
                <ArrowLeft size={18} />
                <span className="font-medium text-sm">Back</span>
            </button>
         ) : (
             <Link href="/" className={clsx(
               "flex items-center gap-2 px-3 py-1.5 rounded-lg transition-colors",
               isLight ? "text-slate-600 hover:text-slate-900 hover:bg-slate-100" : "text-slate-400 hover:text-white hover:bg-slate-800"
             )}>
                <ArrowLeft size={18} />
                <span className="font-medium text-sm">Back</span>
             </Link>
         )}
      </div>
      
      {/* 2. Responsive Priority+ Algorithm Switcher (No Scrollbar) */}
      <div ref={containerRef} className="min-w-0 relative flex justify-center">
        {/* Hidden shadow row used solely for exact pixel-width measurement */}
        <div
          aria-hidden="true"
          className="fixed -top-[9999px] left-0 flex items-center pointer-events-none invisible whitespace-nowrap"
        >
          {algorithms.map((algo, idx) => (
            <span
              key={`measure-${algo}`}
              ref={(el) => { measureItemsRef.current[idx] = el; }}
              className="px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap"
            >
              {formatAlgorithmLabel(algo)}
            </span>
          ))}
          <span
            ref={measureMoreRef}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap"
          >
            <span>More</span>
            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full">+9</span>
            <ChevronDown size={14} />
          </span>
        </div>

        {/* Visible Segmented Bar */}
        <div className={clsx(
          "flex items-center p-1 rounded-lg border max-w-full w-fit transition-colors",
          isLight ? "bg-slate-100 border-slate-200" : "bg-slate-800 border-slate-700"
        )}>
          {visibleAlgorithms.map((algo) => {
            const isActive = currentAlgorithm === algo;
            return (
              <button
                key={algo}
                onClick={() => {
                  setAlgorithm(algo);
                  setIsOverflowOpen(false);
                }}
                className={clsx(
                  "relative px-2.5 py-1.5 text-[13px] font-medium rounded-md transition-colors whitespace-nowrap z-10",
                  isActive
                    ? "text-white"
                    : (isLight ? "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60" : "text-slate-400 hover:text-white hover:bg-slate-700/50")
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeAlgorithm"
                    className="absolute inset-0 bg-indigo-600 rounded-md -z-10 shadow-sm"
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                )}
                {formatAlgorithmLabel(algo)}
              </button>
            );
          })}

          {overflowAlgorithms.length > 0 && (
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setIsOverflowOpen((prev) => !prev)}
                aria-expanded={isOverflowOpen}
                aria-haspopup="menu"
                className={clsx(
                  "relative inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] font-medium rounded-md transition-colors whitespace-nowrap z-10",
                  activeInOverflow
                    ? "text-white"
                    : isOverflowOpen
                      ? (isLight ? "bg-slate-200/80 text-slate-900" : "bg-slate-700/80 text-white")
                      : (isLight ? "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60" : "text-slate-300 hover:text-white hover:bg-slate-700/50")
                )}
              >
                {activeInOverflow && (
                  <motion.div
                    layoutId="activeAlgorithm"
                    className="absolute inset-0 bg-indigo-600 rounded-md -z-10 shadow-sm"
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                )}
                <span>{activeInOverflow ? formatAlgorithmLabel(currentAlgorithm) : 'More'}</span>
                {!activeInOverflow && (
                  <span
                    className={clsx(
                      "px-1.5 py-0.5 text-[10px] leading-none font-bold rounded-full",
                      isLight ? "bg-slate-200 text-slate-700" : "bg-slate-700 text-slate-200"
                    )}
                  >
                    +{overflowAlgorithms.length}
                  </span>
                )}
                <ChevronDown
                  size={14}
                  className={clsx("transition-transform duration-200", isOverflowOpen && "rotate-180")}
                />
              </button>

              <AnimatePresence>
                {isOverflowOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.15, ease: "easeOut" }}
                    className={clsx(
                      "absolute right-0 top-full mt-2 min-w-[200px] p-1.5 rounded-xl border shadow-xl z-50 flex flex-col gap-0.5",
                      isLight
                        ? "bg-white border-slate-200 shadow-slate-300/50"
                        : "bg-slate-900 border-slate-700 shadow-black/50"
                    )}
                  >
                    {overflowAlgorithms.map((algo) => {
                      const isActive = currentAlgorithm === algo;
                      return (
                        <button
                          key={algo}
                          role="menuitem"
                          onClick={() => {
                            setAlgorithm(algo);
                            setIsOverflowOpen(false);
                          }}
                          className={clsx(
                            "w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-[13px] font-medium text-left transition-colors whitespace-nowrap",
                            isActive
                              ? "bg-indigo-600 text-white shadow-sm"
                              : (isLight
                                ? "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                                : "text-slate-300 hover:bg-slate-800 hover:text-white")
                          )}
                        >
                          <span>{formatAlgorithmLabel(algo)}</span>
                          {isActive && <Check size={14} className="shrink-0" />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      {/* 3. Controls */}
      <div className="flex items-center gap-2 justify-self-end">
           {/* Directed/Undirected Segmented Control */}
           <div className={clsx("transition-all duration-300 overflow-hidden", showDirectionToggle ? "opacity-100 max-w-[200px]" : "opacity-0 max-w-0 pointer-events-none")}>
               <div className={clsx(
                 "flex p-1 rounded-lg border mr-2 transition-colors",
                 isLight ? "bg-slate-100 border-slate-200" : "bg-slate-800 border-slate-700"
               )}>
                   <button
                      onClick={() => setIsDirected && setIsDirected(true)}
                      className={clsx(
                          "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                          isDirected 
                              ? (isLight ? "bg-white text-slate-900 shadow-sm" : "bg-slate-600 text-white shadow-sm") 
                              : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                      )}
                   >
                      Directed
                   </button>
                   <button
                      onClick={() => setIsDirected && setIsDirected(false)}
                      className={clsx(
                          "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                          !isDirected 
                              ? (isLight ? "bg-white text-slate-900 shadow-sm" : "bg-slate-600 text-white shadow-sm") 
                              : (isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-500 hover:text-slate-300")
                      )}
                   >
                      Undirected
                   </button>
               </div>
           </div>

           {onGenerateNew && (
               <button 
                  onClick={onGenerateNew}
                  className={clsx(
                    "flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors border whitespace-nowrap",
                    isLight 
                      ? "bg-white hover:bg-slate-50 text-slate-800 border-slate-200 shadow-sm" 
                      : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-white"
                  )}
               >
                 <RotateCcw size={16} /> 
                  {['GRAPH', 'TARJAN', 'EULER', 'GREEDY_MATCHING', 'HOPCROFT_KARP', 'GRAPH_COLORING', 'FORD_FULKERSON', 'LONG_PATH', 'HAMILTON_PATH', 'MINIMUM_EDGE_CUT', 'METRIC_TSP'].includes(mode) ? 'New Graph' : 'New Data'}
               </button>
           )}

           {/* Theme Toggle Button (Top Right Corner) */}
           <ThemeToggle size="sm" />
      </div>
    </header>
  );
};

export default VisualizerHeader;
