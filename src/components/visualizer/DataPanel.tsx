
import React, { useRef, useEffect, useMemo } from 'react';
import { AlgorithmStep, AlgorithmType, DFSMode, KruskalMode, KruskalUFType, Graph } from '@/types/graph';
import { motion, AnimatePresence } from 'framer-motion';
import { Infinity as InfinityIcon } from 'lucide-react';
import { useAlgorithmsTheme } from '@/context/AlgorithmsThemeContext';
import clsx from 'clsx';

interface DataPanelProps {
  step: AlgorithmStep;
  algorithm: AlgorithmType;
  graph: Graph;
  dfsMode?: DFSMode;
  kruskalMode?: KruskalMode;
  kruskalUFType?: KruskalUFType;
}

// --- INTERNAL COMPONENT: SEARCH TREE VISUALIZER ---
const SearchTreeVisualizer: React.FC<{ step: AlgorithmStep; algorithm: AlgorithmType }> = ({ step, algorithm }) => {
    const { isLight } = useAlgorithmsTheme();
    
    const treeData = useMemo(() => {
        const nodes: { id: string, x: number, y: number }[] = [];
        const links: { source: string, target: string }[] = [];
        const childrenMap: Record<string, string[]> = {};
        const roots: string[] = [];
        
        // Identify valid nodes for the tree
        const validNodes = new Set<string>();
        
        if (algorithm === AlgorithmType.BFS || algorithm === AlgorithmType.DIJKSTRA || algorithm === AlgorithmType.BELLMAN_FORD || algorithm === AlgorithmType.JOHNSON) {
            Object.entries(step.distances).forEach(([id, d]) => {
                if (d !== Infinity) validNodes.add(id);
            });
        } else if (algorithm === AlgorithmType.DFS) {
            step.processedSet.forEach(id => validNodes.add(id));
            Object.keys(step.discoveryTimes).forEach(id => validNodes.add(id));
        } else if (algorithm === AlgorithmType.PRIM) {
            step.processedSet.forEach(id => validNodes.add(id));
            step.mstEdges.forEach(e => {
                validNodes.add(e.source);
                validNodes.add(e.target);
            });
        }

        // Build hierarchy
        if (algorithm === AlgorithmType.PRIM) {
            const hasParent = new Set<string>();
            step.mstEdges.forEach(e => {
                if (!childrenMap[e.source]) childrenMap[e.source] = [];
                if (!childrenMap[e.source].includes(e.target)) {
                    childrenMap[e.source].push(e.target);
                }
                hasParent.add(e.target);
            });
            validNodes.forEach(nodeId => {
                if (!hasParent.has(nodeId)) {
                    roots.push(nodeId);
                }
            });
        } else {
            validNodes.forEach(nodeId => {
                const parent = step.parents[nodeId];
                if (parent && validNodes.has(parent)) {
                    if (!childrenMap[parent]) childrenMap[parent] = [];
                    childrenMap[parent].push(nodeId);
                } else {
                    // It's a root if it has no parent (or parent not in valid set yet)
                    roots.push(nodeId);
                }
            });
        }

        // Sort for deterministic layout
        roots.sort();
        Object.values(childrenMap).forEach(list => list.sort());

        // Layout Algorithm (Recursive Reingold-Tilford simplified)
        let leafCounter = 0;
        
        const traverse = (u: string, depth: number): { minX: number, maxX: number } => {
            const myChildren = childrenMap[u] || [];
            
            if (myChildren.length === 0) {
                // Leaf
                const x = leafCounter++;
                nodes.push({ id: u, x, y: depth });
                return { minX: x, maxX: x };
            }

            let minC = Infinity;
            let maxC = -Infinity;

            myChildren.forEach(v => {
                const { minX, maxX } = traverse(v, depth + 1);
                minC = Math.min(minC, minX);
                maxC = Math.max(maxC, maxX);
            });

            // Parent centered above children
            const myX = (minC + maxC) / 2;
            nodes.push({ id: u, x: myX, y: depth });
            
            // Add links (These are inherently TREE edges)
            myChildren.forEach(v => links.push({ source: u, target: v }));

            return { minX: minC, maxX: maxC };
        };

        roots.forEach(root => {
            traverse(root, 0);
            leafCounter += 0.5; 
        });

        return { nodes, links, width: leafCounter };
    }, [step.parents, step.distances, step.discoveryTimes, step.processedSet, step.mstEdges, algorithm]);

    if (treeData.nodes.length === 0) {
        return <div className={clsx("h-full flex items-center justify-center text-sm italic", isLight ? "text-slate-400" : "text-slate-600")}>Tree Empty</div>;
    }

    // Scaling
    const X_SCALE = 50;
    const Y_SCALE = 60;
    const RADIUS = 14;
    const PADDING_X = 40;
    const PADDING_Y = 40;
    
    const svgWidth = Math.max(100, treeData.width * X_SCALE + PADDING_X * 2);
    const svgHeight = Math.max(100, Math.max(...treeData.nodes.map(n => n.y)) * Y_SCALE + PADDING_Y * 2);

    return (
        <div className="overflow-auto w-full h-full">
            <svg width={svgWidth} height={svgHeight} className="block mx-auto overflow-visible">
                <g transform={`translate(${PADDING_X}, ${PADDING_Y})`}>
                    
                    {/* 1. Standard Tree Links (Parent Pointers) */}
                    {treeData.links.map(link => {
                        const src = treeData.nodes.find(n => n.id === link.source)!;
                        const tgt = treeData.nodes.find(n => n.id === link.target)!;
                        
                        // Tree links color
                        const color = isLight ? '#64748b' : '#475569';
                        const strokeWidth = isLight ? 2.5 : 2;

                        return (
                            <motion.line
                                key={`tree-${link.source}-${link.target}`}
                                initial={{ pathLength: 0, opacity: 0 }}
                                animate={{ pathLength: 1, opacity: 1 }}
                                x1={src.x * X_SCALE}
                                y1={src.y * Y_SCALE}
                                x2={tgt.x * X_SCALE}
                                y2={tgt.y * Y_SCALE}
                                stroke={color}
                                strokeWidth={strokeWidth}
                            />
                        );
                    })}
                    
                    {/* Nodes */}
                    {treeData.nodes.map(node => {
                        const isCurrent = node.id === step.currentNodeId;
                        const isNeighbor = node.id === step.currentNeighborId;

                        let fillColor = isLight ? '#ffffff' : '#1e293b';
                        let strokeColor = isLight ? '#94a3b8' : '#64748b';
                        let textColor = isLight ? 'fill-slate-900' : 'fill-slate-200';

                        if (algorithm === AlgorithmType.JOHNSON && node.id === 'z') {
                            fillColor = isLight ? '#9333ea' : '#a855f7';
                            strokeColor = isLight ? '#7e22ce' : '#e9d5ff';
                            textColor = 'fill-white';
                        } else if (isCurrent) {
                            fillColor = isLight ? '#d97706' : '#eab308';
                            strokeColor = isLight ? '#b45309' : '#fff';
                            textColor = 'fill-white';
                        } else if (isNeighbor) {
                            fillColor = isLight ? '#2563eb' : '#3b82f6';
                            strokeColor = isLight ? '#1d4ed8' : '#fff';
                            textColor = 'fill-white';
                        }
                        
                        return (
                            <g key={node.id} transform={`translate(${node.x * X_SCALE}, ${node.y * Y_SCALE})`}>
                                <motion.circle
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    r={RADIUS}
                                    fill={fillColor}
                                    stroke={strokeColor}
                                    strokeWidth="2"
                                />
                                <text
                                    dy=".35em"
                                    textAnchor="middle"
                                    className={clsx("text-[10px] font-bold pointer-events-none", textColor)}
                                >
                                    {node.id}
                                </text>
                            </g>
                        )
                    })}
                </g>
            </svg>
        </div>
    );
};


// --- INTERNAL COMPONENT: UNION-FIND FOREST (TREES) VISUALIZER ---
const UnionFindForestVisualizer: React.FC<{ step: AlgorithmStep }> = ({ step }) => {
    const { isLight } = useAlgorithmsTheme();

    const forestData = useMemo(() => {
        const nodeIds = Object.keys(step.parents).sort();
        const nodes: { id: string; x: number; y: number; isRoot: boolean; depth?: number }[] = [];
        const links: { child: string; parent: string }[] = [];
        const childrenMap: Record<string, string[]> = {};
        const roots: string[] = [];

        nodeIds.forEach(id => {
            const p = step.parents[id];
            if (!p || p === id) {
                roots.push(id);
            } else {
                if (!childrenMap[p]) childrenMap[p] = [];
                childrenMap[p].push(id);
            }
        });

        roots.sort();
        Object.values(childrenMap).forEach(list => list.sort());

        let leafCounter = 0;
        const traverse = (u: string, level: number): { minX: number; maxX: number } => {
            const myChildren = childrenMap[u] || [];
            if (myChildren.length === 0) {
                const x = leafCounter++;
                nodes.push({ id: u, x, y: level, isRoot: level === 0, depth: step.unionFindDepths?.[u] });
                return { minX: x, maxX: x };
            }
            let minC = Infinity;
            let maxC = -Infinity;
            myChildren.forEach(v => {
                const { minX, maxX } = traverse(v, level + 1);
                minC = Math.min(minC, minX);
                maxC = Math.max(maxC, maxX);
            });
            const myX = (minC + maxC) / 2;
            nodes.push({ id: u, x: myX, y: level, isRoot: level === 0, depth: step.unionFindDepths?.[u] });
            myChildren.forEach(v => links.push({ child: v, parent: u }));
            return { minX: minC, maxX: maxC };
        };

        roots.forEach((root, idx) => {
            traverse(root, 0);
            if (idx < roots.length - 1) leafCounter += 0.35;
        });

        return { nodes, links, width: Math.max(leafCounter, 1) };
    }, [step.parents, step.unionFindDepths]);

    if (forestData.nodes.length === 0) {
        return (
            <div className={clsx("h-48 flex items-center justify-center text-sm italic", isLight ? "text-slate-400" : "text-slate-600")}>
                Not initialized yet
            </div>
        );
    }

    const X_SCALE = 48;
    const Y_SCALE = 62;
    const RADIUS = 15;
    const PADDING_X = 32;
    const PADDING_Y = 46;

    const totalNodes = forestData.nodes.length;
    const maxDepth = Math.max(...forestData.nodes.map(n => n.y), 0);
    // Keep SVG width fixed for the forest size so trees glide smoothly toward center without layout jumps
    const svgWidth = Math.max(480, Math.max(totalNodes - 1, 1) * 1.35 * X_SCALE + PADDING_X * 2 + 20);
    const svgHeight = Math.max(220, maxDepth * Y_SCALE + PADDING_Y * 2 + 12);

    const minX = Math.min(...forestData.nodes.map(n => n.x));
    const maxX = Math.max(...forestData.nodes.map(n => n.x));
    const currentSpanPx = (maxX - minX) * X_SCALE;
    const offsetX = (svgWidth - currentSpanPx) / 2 - minX * X_SCALE;

    const moveTransition = { duration: 0.85, ease: [0.22, 1, 0.36, 1] as const };

    const hl = step.unionFindHighlight;
    const hlNodes = hl?.nodes || [];

    const getPos = (id: string) => {
        const n = forestData.nodes.find(node => node.id === id);
        return n ? { x: offsetX + n.x * X_SCALE, y: PADDING_Y + n.y * Y_SCALE } : null;
    };

    const sortedNodes = [...forestData.nodes].sort((a, b) => a.id.localeCompare(b.id));
    const sortedLinks = [...forestData.links].sort((a, b) =>
        `${a.child}-${a.parent}`.localeCompare(`${b.child}-${b.parent}`)
    );

    return (
        <div className="flex flex-col h-full">
            <div className="overflow-auto flex-1 p-2">
                <svg width={svgWidth} height={svgHeight} className="block mx-auto overflow-visible">
                    <defs>
                        <marker id="uf-arrow-default" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                            <polygon points="0 0, 8 3, 0 6" fill={isLight ? '#475569' : '#94a3b8'} />
                        </marker>
                        <marker id="uf-arrow-find" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                            <polygon points="0 0, 8 3, 0 6" fill="#f59e0b" />
                        </marker>
                        <marker id="uf-arrow-union" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                            <polygon points="0 0, 8 3, 0 6" fill={isLight ? '#2563eb' : '#60a5fa'} />
                        </marker>
                    </defs>

                    <g>
                        {/* Upward Child -> Parent Arrows (smoothly animated in lockstep with nodes) */}
                        <AnimatePresence initial={false}>
                            {sortedLinks.map(link => {
                                const childPos = getPos(link.child);
                                const parentPos = getPos(link.parent);
                                if (!childPos || !parentPos) return null;

                                const dx = parentPos.x - childPos.x;
                                const dy = parentPos.y - childPos.y;
                                const len = Math.hypot(dx, dy) || 1;
                                const ux = dx / len;
                                const uy = dy / len;

                                const x1 = childPos.x + ux * RADIUS;
                                const y1 = childPos.y + uy * RADIUS;
                                const x2 = parentPos.x - ux * (RADIUS + 2);
                                const y2 = parentPos.y - uy * (RADIUS + 2);

                                const isFindEdge = hl?.type === 'find' && hlNodes.includes(link.child) && hlNodes.includes(link.parent);
                                const isNewUnionEdge = hl?.type === 'union' && hlNodes[0] === link.child && hlNodes[1] === link.parent;

                                const stroke = isNewUnionEdge
                                    ? (isLight ? '#2563eb' : '#60a5fa')
                                    : isFindEdge
                                        ? '#f59e0b'
                                        : (isLight ? '#475569' : '#94a3b8');
                                const marker = isNewUnionEdge
                                    ? 'url(#uf-arrow-union)'
                                    : isFindEdge
                                        ? 'url(#uf-arrow-find)'
                                        : 'url(#uf-arrow-default)';

                                return (
                                    <motion.line
                                        key={`uf-link-${link.child}-${link.parent}`}
                                        initial={
                                            isNewUnionEdge
                                                ? { opacity: 0, x1, y1, x2: x1, y2: y1 }
                                                : { opacity: 0, x1, y1, x2, y2 }
                                        }
                                        animate={{
                                            opacity: 1,
                                            x1,
                                            y1,
                                            x2,
                                            y2,
                                            stroke,
                                            strokeWidth: isFindEdge || isNewUnionEdge ? 2.75 : 2,
                                        }}
                                        exit={{ opacity: 0, transition: { duration: 0.2 } }}
                                        transition={
                                            isNewUnionEdge
                                                ? {
                                                    delay: 0.85,
                                                    duration: 0.45,
                                                    ease: 'easeOut',
                                                    opacity: { delay: 0.85, duration: 0.15 },
                                                }
                                                : moveTransition
                                        }
                                        markerEnd={marker}
                                    />
                                );
                            })}
                        </AnimatePresence>

                        {/* Nodes (stable DOM order + smooth continuous position glide) */}
                        {sortedNodes.map(node => {
                            const isHl = hlNodes.includes(node.id);
                            let fill = isLight ? '#ffffff' : '#1e293b';
                            let stroke = node.isRoot ? (isLight ? '#4f46e5' : '#818cf8') : (isLight ? '#94a3b8' : '#64748b');
                            let textClass = isLight ? 'fill-slate-900' : 'fill-slate-100';

                            if (isHl) {
                                if (hl?.type === 'find') {
                                    fill = isLight ? '#fef3c7' : '#d97706';
                                    stroke = '#f59e0b';
                                    textClass = isLight ? 'fill-amber-950' : 'fill-white';
                                } else if (hl?.type === 'same') {
                                    fill = isLight ? '#fee2e2' : '#dc2626';
                                    stroke = '#ef4444';
                                    textClass = isLight ? 'fill-red-950' : 'fill-white';
                                } else if (hl?.type === 'different' || hl?.type === 'union') {
                                    fill = isLight ? '#d1fae5' : '#059669';
                                    stroke = '#10b981';
                                    textClass = isLight ? 'fill-emerald-950' : 'fill-white';
                                } else if (hl?.type === 'compare') {
                                    fill = isLight ? '#dbeafe' : '#2563eb';
                                    stroke = '#3b82f6';
                                    textClass = isLight ? 'fill-blue-950' : 'fill-white';
                                }
                            }

                            const cx = offsetX + node.x * X_SCALE;
                            const cy = PADDING_Y + node.y * Y_SCALE;

                            return (
                                <motion.g
                                    key={node.id}
                                    initial={false}
                                    animate={{ x: cx, y: cy }}
                                    transition={moveTransition}
                                >
                                    <motion.g
                                        initial={false}
                                        animate={{
                                            opacity: node.isRoot && node.depth !== undefined ? 1 : 0,
                                            scale: node.isRoot && node.depth !== undefined ? 1 : 0.6,
                                        }}
                                        transition={{ duration: 0.3 }}
                                        style={{ pointerEvents: 'none' }}
                                    >
                                        <g transform="translate(0, -24)">
                                            <rect
                                                x="-22"
                                                y="-9"
                                                width="44"
                                                height="15"
                                                rx="4"
                                                fill={isLight ? '#eef2ff' : '#312e81'}
                                                stroke={isLight ? '#a5b4fc' : '#6366f1'}
                                                strokeWidth="1"
                                            />
                                            <text
                                                textAnchor="middle"
                                                dy="1.5"
                                                className={clsx('text-[9px] font-mono font-bold pointer-events-none', isLight ? 'fill-indigo-900' : 'fill-indigo-200')}
                                            >
                                                depth:{node.depth ?? 0}
                                            </text>
                                        </g>
                                    </motion.g>
                                    <motion.circle
                                        r={RADIUS}
                                        initial={false}
                                        animate={{
                                            fill,
                                            stroke,
                                            strokeWidth: isHl || node.isRoot ? 2.5 : 2,
                                        }}
                                        transition={{ duration: 0.3 }}
                                    />
                                    <text
                                        dy=".35em"
                                        textAnchor="middle"
                                        className={clsx('text-[11px] font-bold pointer-events-none', textClass)}
                                    >
                                        {node.id}
                                    </text>
                                </motion.g>
                            );
                        })}
                    </g>
                </svg>
            </div>

            {/* Compact parent[] array strip */}
            <div className={clsx('px-3 py-2 border-t flex items-center gap-2 overflow-x-auto shrink-0', isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900/60 border-slate-700/70')}>
                <span className={clsx('text-[10px] font-mono uppercase tracking-wider shrink-0', isLight ? 'text-slate-600 font-bold' : 'text-slate-500')}>
                    parent[·]:
                </span>
                <div className="flex items-center">
                    {Object.keys(step.parents).sort().map((id, idx) => {
                        const isHl = hlNodes.includes(id);
                        return (
                            <div key={id} className="flex flex-col items-center">
                                <div className={clsx(
                                    'w-7 h-6 flex items-center justify-center text-[11px] font-mono font-bold border',
                                    idx > 0 && '-ml-px',
                                    isHl
                                        ? (isLight ? 'bg-amber-100 border-amber-500 text-amber-950 z-10' : 'bg-amber-500/30 border-amber-400 text-amber-100 z-10')
                                        : (isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-800 border-slate-600 text-slate-200')
                                )}>
                                    {step.parents[id]}
                                </div>
                                <span className={clsx('text-[9px] font-mono mt-0.5', isLight ? 'text-slate-600 font-semibold' : 'text-slate-500')}>
                                    {id}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

// --- INTERNAL COMPONENT: UNION-FIND ARRAY S[·] & DOUBLY LINKED LISTS VISUALIZER ---
const UnionFindArrayListsVisualizer: React.FC<{ step: AlgorithmStep }> = ({ step }) => {
    const { isLight } = useAlgorithmsTheme();
    const arrayS = step.unionFindArrayS || {};
    const lists = step.unionFindMembers || {};
    const nodeIds = Object.keys(arrayS).sort();
    const setIds = Object.keys(lists).sort((a, b) => {
        const na = parseInt(a.replace('S', ''), 10) || 0;
        const nb = parseInt(b.replace('S', ''), 10) || 0;
        return na - nb;
    });

    const hl = step.unionFindHighlight;
    const hlNodes = hl?.nodes || [];
    const hlSets = hl?.sets || [];

    const renderSetLabel = (setId: string) => {
        const num = setId.replace('S', '');
        return (
            <span>
                S<sub className="text-[0.72em] leading-none">{num}</sub>
            </span>
        );
    };

    if (nodeIds.length === 0) {
        return (
            <div className={clsx("h-48 flex items-center justify-center text-sm italic", isLight ? "text-slate-400" : "text-slate-600")}>
                Not initialized yet
            </div>
        );
    }

    const getHighlightClass = (isActive: boolean, role: 'cell' | 'set' | 'elem') => {
        if (!isActive) {
            if (role === 'set') {
                return isLight
                    ? 'bg-indigo-50 border-indigo-400 text-indigo-950'
                    : 'bg-indigo-900/40 border-indigo-500/60 text-indigo-200';
            }
            return isLight
                ? 'bg-white border-slate-300 text-slate-900'
                : 'bg-slate-800 border-slate-600 text-slate-200';
        }
        if (hl?.type === 'find') {
            return isLight
                ? 'bg-amber-100 border-amber-500 text-amber-950 ring-1 ring-amber-400 z-10'
                : 'bg-amber-500/30 border-amber-400 text-amber-100 ring-1 ring-amber-400 z-10';
        }
        if (hl?.type === 'same') {
            return isLight
                ? 'bg-red-100 border-red-500 text-red-950 ring-1 ring-red-400 z-10'
                : 'bg-red-500/30 border-red-400 text-red-100 ring-1 ring-red-400 z-10';
        }
        if (hl?.type === 'update') {
            return isLight
                ? 'bg-orange-100 border-orange-500 text-orange-950 ring-2 ring-orange-400/60 z-10'
                : 'bg-orange-500/35 border-orange-400 text-orange-100 ring-2 ring-orange-400/60 z-10';
        }
        if (hl?.type === 'compare') {
            return isLight
                ? 'bg-blue-100 border-blue-500 text-blue-950 ring-1 ring-blue-400 z-10'
                : 'bg-blue-500/30 border-blue-400 text-blue-100 ring-1 ring-blue-400 z-10';
        }
        return isLight
            ? 'bg-emerald-100 border-emerald-600 text-emerald-950 ring-1 ring-emerald-400 z-10'
            : 'bg-emerald-500/30 border-emerald-400 text-emerald-100 ring-1 ring-emerald-400 z-10';
    };

    return (
        <div className="p-4 flex flex-col gap-5 overflow-auto">
            {/* Array S[·] (matches script Figure 12.6.2 right) */}
            <div className="flex flex-col items-center gap-1.5">
                <div className={clsx('text-xs font-mono font-bold', isLight ? 'text-slate-800' : 'text-slate-300')}>
                    Array S[·]
                </div>
                <div className="flex items-center overflow-x-auto max-w-full pb-1">
                    {nodeIds.map((nodeId, idx) => {
                        const setId = arrayS[nodeId];
                        const isNodeHl = hlNodes.includes(nodeId);
                        return (
                            <div key={nodeId} className="flex flex-col items-center shrink-0">
                                <div
                                    className={clsx(
                                        'w-10 h-9 flex items-center justify-center font-mono text-xs font-bold border-2 transition-colors duration-200',
                                        idx > 0 && '-ml-[2px]',
                                        getHighlightClass(isNodeHl, 'cell')
                                    )}
                                >
                                    {renderSetLabel(setId)}
                                </div>
                                <span className={clsx('text-[11px] font-mono mt-1', isNodeHl ? (isLight ? 'text-indigo-700 font-extrabold' : 'text-amber-300 font-bold') : (isLight ? 'text-slate-600 font-semibold' : 'text-slate-400'))}>
                                    {nodeId}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Doubly Linked Lists L[S_k] (matches script Figure 12.6.2 left) */}
            <div className={clsx('pt-4 border-t flex flex-col gap-2', isLight ? 'border-slate-200' : 'border-slate-700/60')}>
                <div className={clsx('text-xs font-mono font-bold mb-1', isLight ? 'text-slate-800' : 'text-slate-300')}>
                    Doubly Linked Lists L[S<sub className="text-[0.72em]">k</sub>]
                </div>
                <div className="flex flex-col gap-2">
                    {setIds.map(setId => {
                        const members = lists[setId] || [];
                        const isSetHl = hlSets.includes(setId);
                        return (
                            <div key={setId} className="flex items-center gap-0 overflow-x-auto pb-0.5">
                                {/* Set header node [S_k] */}
                                <div
                                    className={clsx(
                                        'w-10 h-8 flex items-center justify-center font-mono text-xs font-extrabold border-2 rounded shrink-0 transition-colors duration-200',
                                        getHighlightClass(isSetHl, 'set')
                                    )}
                                >
                                    {renderSetLabel(setId)}
                                </div>

                                {/* Head pointer arrow → */}
                                <svg width="24" height="16" className="shrink-0">
                                    <line x1="2" y1="8" x2="18" y2="8" stroke={isLight ? '#475569' : '#94a3b8'} strokeWidth="1.5" />
                                    <polygon points="17,4.5 23,8 17,11.5" fill={isLight ? '#475569' : '#94a3b8'} />
                                </svg>

                                {/* Doubly linked element boxes [x] ⇄ [y] */}
                                {members.map((el, mIdx) => {
                                    const isElHl = hlNodes.includes(el);
                                    return (
                                        <React.Fragment key={el}>
                                            <div
                                                className={clsx(
                                                    'w-9 h-8 flex items-center justify-center font-mono text-xs font-bold border-2 rounded shrink-0 transition-colors duration-200',
                                                    getHighlightClass(isElHl, 'elem')
                                                )}
                                            >
                                                {el}
                                            </div>
                                            {mIdx < members.length - 1 && (
                                                <svg width="26" height="18" className="shrink-0">
                                                    {/* Top right arrow */}
                                                    <line x1="2" y1="6" x2="20" y2="6" stroke={isLight ? '#475569' : '#94a3b8'} strokeWidth="1.4" />
                                                    <polygon points="19,3.5 24,6 19,8.5" fill={isLight ? '#475569' : '#94a3b8'} />
                                                    {/* Bottom left arrow */}
                                                    <line x1="24" y1="12" x2="6" y2="12" stroke={isLight ? '#475569' : '#94a3b8'} strokeWidth="1.4" />
                                                    <polygon points="7,9.5 2,12 7,14.5" fill={isLight ? '#475569' : '#94a3b8'} />
                                                </svg>
                                            )}
                                        </React.Fragment>
                                    );
                                })}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};


// --- INTERNAL COMPONENT: FLOYD-WARSHALL DP TABLES & CASE PANEL ---
const FloydWarshallPanel: React.FC<{ step: AlgorithmStep }> = ({ step }) => {
    const { isLight } = useAlgorithmsTheme();
    const fw = step.floydWarshall;
    if (!fw) return null;

    const {
        nodeOrder,
        iteration,
        u,
        v,
        iNode,
        prevMatrix,
        currMatrix,
        improvedCells = [],
        chosenCase,
        withoutIVal,
        uToIVal,
        iToVVal,
        withIVal,
        forbiddenNodes,
    } = fw;

    const fmtVal = (val: number | null | undefined) => {
        if (val === null || val === undefined) return '·';
        if (val === Infinity) return '∞';
        return String(val);
    };

    const renderD = (supText: string | number, subText?: string) => (
        <span className="inline-flex items-center align-middle font-mono">
            <span>d</span>
            {subText ? (
                <span className="inline-flex flex-col leading-[1.0] text-[0.7em] ml-[1px]">
                    <span>{supText}</span>
                    <span>{subText}</span>
                </span>
            ) : (
                <sup className="text-[0.75em] leading-none ml-[1px]">{supText}</sup>
            )}
        </span>
    );

    const isInit = iteration === 0;
    const isComplete = step.lineNumber === 6;
    const prevIterLabel = isInit ? 'i−1' : String(iteration - 1);
    const currIterLabel = String(iteration);

    const renderMatrix = (
        kind: 'prev' | 'curr',
        matrix: (number | null)[][],
        title: React.ReactNode,
        subtitle: string
    ) => {
        const isPrev = kind === 'prev';
        const isInactivePrev = isPrev && isInit;

        return (
            <div
                className={clsx(
                    'flex-1 min-w-[245px] rounded-lg border overflow-hidden flex flex-col',
                    isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-slate-900/50 border-slate-700/80'
                )}
            >
                <div
                    className={clsx(
                        'px-3 py-1.5 border-b flex items-center justify-between text-xs font-bold',
                        isLight ? 'bg-slate-100 border-slate-200 text-slate-800' : 'bg-slate-900/90 border-slate-700/80 text-slate-200'
                    )}
                >
                    <div className="flex items-center gap-1.5">
                        <span className={isPrev ? (isLight ? 'text-sky-700' : 'text-sky-400') : (isLight ? 'text-indigo-700' : 'text-indigo-400')}>
                            {title}
                        </span>
                    </div>
                    <span className={clsx('text-[10px] font-mono uppercase tracking-wider', isLight ? 'text-slate-500' : 'text-slate-400')}>
                        {subtitle}
                    </span>
                </div>

                <div className="p-2 overflow-x-auto">
                    <table className="w-full border-collapse table-fixed text-center font-mono text-xs">
                        <thead>
                            <tr>
                                <th
                                    className={clsx(
                                        'h-7 text-[10px] font-semibold border-b border-r',
                                        isLight ? 'text-slate-500 border-slate-200 bg-slate-100/80' : 'text-slate-400 border-slate-700/80 bg-slate-900/40'
                                    )}
                                >
                                    u\v
                                </th>
                                {nodeOrder.map((colNode) => {
                                    const isColV = v === colNode;
                                    const isColI = iNode === colNode;
                                    const isForbidden = forbiddenNodes.includes(colNode);
                                    return (
                                        <th
                                            key={colNode}
                                            className={clsx(
                                                'h-7 text-[11px] font-bold border-b transition-colors',
                                                isLight ? 'border-slate-200' : 'border-slate-700/80',
                                                isColV
                                                    ? (isLight ? 'bg-purple-100 text-purple-900' : 'bg-purple-900/40 text-purple-200')
                                                    : isColI
                                                        ? (isLight ? 'bg-amber-100 text-amber-900' : 'bg-amber-900/35 text-amber-200')
                                                        : isForbidden
                                                            ? (isLight ? 'bg-red-50 text-red-700' : 'bg-red-950/40 text-red-300')
                                                            : (isLight ? 'bg-slate-100/60 text-slate-700' : 'bg-slate-900/30 text-slate-300')
                                            )}
                                        >
                                            {colNode}
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>
                        <tbody>
                            {nodeOrder.map((rowNode, rIdx) => {
                                const isRowU = u === rowNode;
                                const isRowI = iNode === rowNode;
                                const isForbidden = forbiddenNodes.includes(rowNode);

                                return (
                                    <tr key={rowNode}>
                                        <th
                                            className={clsx(
                                                'h-7 text-[11px] font-bold border-r transition-colors',
                                                isLight ? 'border-slate-200' : 'border-slate-700/80',
                                                isRowU
                                                    ? (isLight ? 'bg-blue-100 text-blue-900' : 'bg-blue-900/40 text-blue-200')
                                                    : isRowI
                                                        ? (isLight ? 'bg-amber-100 text-amber-900' : 'bg-amber-900/35 text-amber-200')
                                                        : isForbidden
                                                            ? (isLight ? 'bg-red-50 text-red-700' : 'bg-red-950/40 text-red-300')
                                                            : (isLight ? 'bg-slate-100/60 text-slate-700' : 'bg-slate-900/30 text-slate-300')
                                            )}
                                        >
                                            {rowNode}
                                        </th>
                                        {nodeOrder.map((colNode, cIdx) => {
                                            const val = matrix[rIdx]?.[cIdx];
                                            const isTargetUV = u === rowNode && v === colNode;
                                            const isViaSource = Boolean(
                                                isPrev &&
                                                chosenCase &&
                                                iNode &&
                                                ((rowNode === u && colNode === iNode) || (rowNode === iNode && colNode === v))
                                            );
                                            const isWithoutSource = Boolean(isPrev && chosenCase && isTargetUV);
                                            const isImprovedEarlier = !isPrev && improvedCells.includes(`${rowNode}-${colNode}`);

                                            let cellClass = isLight
                                                ? 'bg-white text-slate-800 border-slate-200'
                                                : 'bg-slate-800/40 text-slate-200 border-slate-700/50';

                                            if (isInactivePrev || val === null) {
                                                cellClass = isLight
                                                    ? 'bg-slate-50 text-slate-300 border-slate-200'
                                                    : 'bg-slate-900/20 text-slate-600 border-slate-800';
                                            } else if (isPrev && chosenCase) {
                                                if (isWithoutSource && isViaSource) {
                                                    cellClass = chosenCase === 'with_i'
                                                        ? (isLight
                                                            ? 'bg-emerald-200 text-emerald-950 font-extrabold border-emerald-500 ring-2 ring-inset ring-sky-500'
                                                            : 'bg-emerald-500/35 text-emerald-100 font-extrabold border-emerald-400 ring-2 ring-inset ring-sky-400')
                                                        : (isLight
                                                            ? 'bg-sky-200 text-sky-950 font-extrabold border-sky-500 ring-2 ring-inset ring-amber-500'
                                                            : 'bg-sky-500/35 text-sky-100 font-extrabold border-sky-400 ring-2 ring-inset ring-amber-400');
                                                } else if (isWithoutSource) {
                                                    cellClass = chosenCase === 'without_i'
                                                        ? (isLight
                                                            ? 'bg-sky-200 text-sky-950 font-extrabold border-sky-500 ring-2 ring-inset ring-sky-500'
                                                            : 'bg-sky-500/35 text-sky-100 font-extrabold border-sky-400 ring-2 ring-inset ring-sky-400')
                                                        : (isLight
                                                            ? 'bg-sky-50 text-sky-800 font-bold border-sky-300'
                                                            : 'bg-sky-900/25 text-sky-300 font-bold border-sky-700');
                                                } else if (isViaSource) {
                                                    cellClass = chosenCase === 'with_i'
                                                        ? (isLight
                                                            ? 'bg-emerald-200 text-emerald-950 font-extrabold border-emerald-500 ring-2 ring-inset ring-emerald-500'
                                                            : 'bg-emerald-500/35 text-emerald-100 font-extrabold border-emerald-400 ring-2 ring-inset ring-emerald-400')
                                                        : (isLight
                                                            ? 'bg-amber-100 text-amber-900 font-bold border-amber-400'
                                                            : 'bg-amber-500/25 text-amber-200 font-bold border-amber-500/70');
                                                }
                                            } else if (!isPrev && isTargetUV && chosenCase) {
                                                cellClass = chosenCase === 'with_i'
                                                    ? (isLight
                                                        ? 'bg-emerald-200 text-emerald-950 font-extrabold border-emerald-500 ring-2 ring-inset ring-emerald-500'
                                                        : 'bg-emerald-500/35 text-emerald-100 font-extrabold border-emerald-400 ring-2 ring-inset ring-emerald-400')
                                                    : (isLight
                                                        ? 'bg-sky-200 text-sky-950 font-extrabold border-sky-500 ring-2 ring-inset ring-sky-500'
                                                        : 'bg-sky-500/35 text-sky-100 font-extrabold border-sky-400 ring-2 ring-inset ring-sky-400');
                                            } else if (isImprovedEarlier) {
                                                cellClass = isLight
                                                    ? 'bg-emerald-50 text-emerald-800 font-bold border-emerald-200'
                                                    : 'bg-emerald-900/20 text-emerald-300 font-bold border-emerald-800/50';
                                            } else if (val === Infinity) {
                                                cellClass = isLight
                                                    ? 'bg-white text-slate-400 border-slate-200'
                                                    : 'bg-slate-800/40 text-slate-500 border-slate-700/50';
                                            }

                                            return (
                                                <td
                                                    key={colNode}
                                                    className={clsx(
                                                        'h-7 border transition-colors duration-150',
                                                        cellClass
                                                    )}
                                                >
                                                    {isInactivePrev ? '—' : fmtVal(val)}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    };

    const currentResult = chosenCase === 'with_i' ? withIVal : withoutIVal;

    return (
        <div
            className={clsx(
                'rounded-xl border overflow-hidden flex flex-col w-full',
                isLight ? 'bg-white border-slate-300 shadow-sm' : 'bg-slate-800 border-slate-700'
            )}
        >
            {/* Header */}
            <div
                className={clsx(
                    'px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2',
                    isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-700'
                )}
            >
                <div className={clsx('text-xs font-extrabold uppercase tracking-wider flex items-center gap-2', isLight ? 'text-indigo-800' : 'text-indigo-400')}>
                    <span>{isInit ? 'DP Table' : 'DP Tables'}</span>
                    <span className={clsx('normal-case font-mono text-[11px] font-semibold', isLight ? 'text-slate-600' : 'text-slate-400')}>
                        {isInit ? <>({renderD('0')})</> : <>({renderD('i−1')} &amp; {renderD('i')})</>}
                    </span>
                </div>

                <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span
                        className={clsx(
                            'px-2 py-0.5 rounded border font-bold',
                            isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-slate-800 border-slate-600 text-slate-200'
                        )}
                    >
                        {isInit ? 'i = 0 (Init)' : isComplete ? `Done (i = ${iteration})` : `i = ${iteration}`}
                    </span>
                    {forbiddenNodes.length > 0 ? (
                        <span
                            className={clsx(
                                'px-2 py-0.5 rounded border font-semibold',
                                isLight ? 'bg-red-50 border-red-300 text-red-800' : 'bg-red-950/50 border-red-800/70 text-red-300'
                            )}
                        >
                            Forbidden: &#123;{forbiddenNodes.join(', ')}&#125;
                        </span>
                    ) : (
                        <span
                            className={clsx(
                                'px-2 py-0.5 rounded border font-semibold',
                                isLight ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-emerald-950/50 border-emerald-800/70 text-emerald-300'
                            )}
                        >
                            All nodes allowed
                        </span>
                    )}
                </div>
            </div>

            <div className="p-4 flex flex-col gap-4">
                {/* Update Case Comparison Box */}
                {chosenCase && u && v && iNode ? (
                    <div
                        className={clsx(
                            'rounded-lg border p-3 flex flex-col gap-2.5',
                            isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/50 border-slate-700/80'
                        )}
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                            <div className={clsx('font-bold', isLight ? 'text-slate-900' : 'text-slate-100')}>
                                {renderD(currIterLabel, `${u},${v}`)} ← min&#123;{renderD(prevIterLabel, `${u},${v}`)}, {renderD(prevIterLabel, `${u},${iNode}`)} + {renderD(prevIterLabel, `${iNode},${v}`)}&#125; ={' '}
                                <span className={chosenCase === 'with_i' ? (isLight ? 'text-emerald-700' : 'text-emerald-400') : (isLight ? 'text-sky-700' : 'text-sky-400')}>
                                    {fmtVal(currentResult)}
                                </span>
                            </div>
                            <span
                                className={clsx(
                                    'px-2 py-0.5 rounded-full text-[11px] font-sans font-bold border',
                                    chosenCase === 'with_i'
                                        ? (isLight ? 'bg-emerald-100 border-emerald-400 text-emerald-900' : 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300')
                                        : (isLight ? 'bg-sky-100 border-sky-400 text-sky-900' : 'bg-sky-500/20 border-sky-500/60 text-sky-300')
                                )}
                            >
                                {chosenCase === 'with_i'
                                    ? `Case Chosen: Using node ${iNode}`
                                    : `Case Chosen: Not using node ${iNode}`}
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {/* Case 1: Not using node i */}
                            <div
                                className={clsx(
                                    'rounded-lg border px-3 py-2 flex flex-col gap-1 transition-all',
                                    chosenCase === 'without_i'
                                        ? (isLight
                                            ? 'bg-sky-50 border-sky-500 ring-1 ring-sky-400 text-sky-950 shadow-sm'
                                            : 'bg-sky-900/30 border-sky-400 ring-1 ring-sky-400/50 text-sky-100')
                                        : (isLight
                                            ? 'bg-white border-slate-200 text-slate-500 opacity-75'
                                            : 'bg-slate-800/40 border-slate-700/70 text-slate-400 opacity-75')
                                )}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-bold uppercase tracking-wide">
                                        Not using node {iNode}
                                    </span>
                                    {chosenCase === 'without_i' && (
                                        <span className={clsx('text-[10px] font-extrabold px-1.5 py-0.5 rounded', isLight ? 'bg-sky-600 text-white' : 'bg-sky-500 text-slate-950')}>
                                            ✓ CHOSEN
                                        </span>
                                    )}
                                </div>
                                <div className="font-mono text-xs font-bold">
                                    {renderD(prevIterLabel, `${u},${v}`)} = {fmtVal(withoutIVal)}
                                </div>
                            </div>

                            {/* Case 2: Using node i */}
                            <div
                                className={clsx(
                                    'rounded-lg border px-3 py-2 flex flex-col gap-1 transition-all',
                                    chosenCase === 'with_i'
                                        ? (isLight
                                            ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-400 text-emerald-950 shadow-sm'
                                            : 'bg-emerald-900/30 border-emerald-400 ring-1 ring-emerald-400/50 text-emerald-100')
                                        : (isLight
                                            ? 'bg-white border-slate-200 text-slate-500 opacity-75'
                                            : 'bg-slate-800/40 border-slate-700/70 text-slate-400 opacity-75')
                                )}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-bold uppercase tracking-wide">
                                        Using node {iNode}
                                    </span>
                                    {chosenCase === 'with_i' && (
                                        <span className={clsx('text-[10px] font-extrabold px-1.5 py-0.5 rounded', isLight ? 'bg-emerald-600 text-white' : 'bg-emerald-500 text-slate-950')}>
                                            ✓ CHOSEN
                                        </span>
                                    )}
                                </div>
                                <div className="font-mono text-xs font-bold">
                                    {renderD(prevIterLabel, `${u},${iNode}`)} + {renderD(prevIterLabel, `${iNode},${v}`)} = {fmtVal(uToIVal)} + {fmtVal(iToVVal)} = {fmtVal(withIVal)}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div
                        className={clsx(
                            'rounded-lg border px-3 py-2.5 text-xs',
                            isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-slate-900/40 border-slate-700/80 text-slate-300'
                        )}
                    >
                        {isInit ? (
                            <span>
                                Initialized {renderD('0')}: diagonal entries are <strong className="font-mono">0</strong>, direct edges use <strong className="font-mono">c(u, v)</strong>, and all other pairs are <strong className="font-mono">∞</strong>. No intermediate nodes are allowed yet.
                            </span>
                        ) : isComplete ? (
                            <span>
                                Algorithm finished: {renderD(currIterLabel)} contains all-pairs shortest path distances using intermediate nodes from <strong className="font-mono">&#123;{nodeOrder.join(', ')}&#125;</strong>.
                            </span>
                        ) : (
                            <span>
                                Starting iteration <strong className="font-mono">i = {iteration}</strong>: node <strong className="font-mono">{iNode}</strong> is now allowed as an intermediate node. Computing {renderD(currIterLabel)} from {renderD(prevIterLabel)}.
                            </span>
                        )}
                    </div>
                )}

                {/* Two 2D Tables: i-1 (Previous) and i (Current); hide i-1 on initial step */}
                <div className="flex flex-wrap gap-4">
                    {!isInit && renderMatrix(
                        'prev',
                        prevMatrix,
                        <>{renderD(prevIterLabel)} (Previous)</>,
                        `i − 1 = ${iteration - 1}`
                    )}
                    {renderMatrix(
                        'curr',
                        currMatrix,
                        <>{renderD(currIterLabel)} ({isInit ? 'Initial' : isComplete ? 'Final' : 'Current'})</>,
                        `i = ${iteration}`
                    )}
                </div>

                {/* Compact Legend */}
                <div className={clsx('flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] pt-1 border-t', isLight ? 'border-slate-200 text-slate-600' : 'border-slate-700/60 text-slate-400')}>
                    <div className="flex items-center gap-1.5">
                        <span className={clsx('w-3 h-3 rounded border', isLight ? 'bg-sky-200 border-sky-500' : 'bg-sky-500/35 border-sky-400')} />
                        <span>Not using i ({renderD('i−1', 'u,v')})</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className={clsx('w-3 h-3 rounded border', isLight ? 'bg-emerald-200 border-emerald-500' : 'bg-emerald-500/35 border-emerald-400')} />
                        <span>Using i chosen / improved</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className={clsx('w-3 h-3 rounded border', isLight ? 'bg-amber-100 border-amber-400' : 'bg-amber-500/25 border-amber-500/70')} />
                        <span>Using i compared (not chosen)</span>
                    </div>
                </div>
            </div>
        </div>
    );
};


// --- INTERNAL COMPONENT: JOHNSON SPT & ALL-PAIRS DISTANCE PANEL ---
const JohnsonPanel: React.FC<{ step: AlgorithmStep }> = ({ step }) => {
    const { isLight } = useAlgorithmsTheme();
    const j = step.johnson;
    if (!j) return null;

    const {
        nodeOrder,
        phase,
        activeSource,
        distanceMatrix,
        prevDistanceMatrix,
    } = j;

    const fmtVal = (val: number | null | undefined) => {
        if (val === null || val === undefined) return '·';
        if (val === Infinity) return '∞';
        return String(val);
    };

    const matrixTitle =
        phase === 'DIJKSTRA'
            ? "All-Pairs Distances d'[u, v] (Reweighted c')"
            : phase === 'TRANSFORM'
                ? "All-Pairs Distances d[u, v] (Transformed: d' → d)"
                : phase === 'DONE'
                    ? 'All-Pairs Distances d[u, v] (Original Cost c)'
                    : 'All-Pairs Distances (u → v)';

    return (
        <div className="flex flex-col gap-4 w-full">
            {/* Bellman-Ford Shortest Path Tree (shown on Step 1) */}
            {phase === 'BELLMAN_FORD' && (
                <div
                    className={clsx(
                        'rounded-xl border overflow-hidden flex flex-col w-full',
                        isLight ? 'bg-white border-slate-300 shadow-sm' : 'bg-slate-800 border-slate-700'
                    )}
                >
                    <div
                        className={clsx(
                            'px-3 py-2 border-b text-xs font-extrabold uppercase tracking-wider',
                            isLight ? 'bg-slate-100 border-slate-300 text-emerald-800' : 'bg-slate-900 border-slate-700 text-emerald-400'
                        )}
                    >
                        Bellman-Ford Shortest Path Tree (from z)
                    </div>
                    <div className={clsx('min-h-[190px] flex items-center justify-center', isLight ? 'bg-slate-50/50' : 'bg-slate-900/30')}>
                        <SearchTreeVisualizer step={step} algorithm={AlgorithmType.JOHNSON} />
                    </div>
                </div>
            )}

            {/* All-Pairs Distance Matrix (u -> v) */}
            <div
                className={clsx(
                    'rounded-xl border overflow-hidden flex flex-col w-full',
                    isLight ? 'bg-white border-slate-300 shadow-sm' : 'bg-slate-800 border-slate-700'
                )}
            >
                <div
                    className={clsx(
                        'px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2',
                        isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-700'
                    )}
                >
                    <span className={clsx('text-xs font-extrabold uppercase tracking-wider', isLight ? 'text-indigo-800' : 'text-indigo-400')}>
                        {matrixTitle}
                    </span>
                    <span className={clsx('text-[11px] font-mono', isLight ? 'text-slate-600' : 'text-slate-400')}>
                        {phase === 'DIJKSTRA'
                            ? '1 row written per Dijkstra call'
                            : phase === 'TRANSFORM'
                                ? "d'[u, v] − h(u) + h(v)"
                                : 'Rows: source u · Cols: target v'}
                    </span>
                </div>

                <div className="p-3 overflow-x-auto">
                    <table className="w-full border-collapse table-fixed text-center font-mono text-xs">
                        <thead>
                            <tr>
                                <th
                                    className={clsx(
                                        'h-8 text-[10px] font-semibold border-b border-r',
                                        isLight ? 'text-slate-500 border-slate-200 bg-slate-100/80' : 'text-slate-400 border-slate-700/80 bg-slate-900/40'
                                    )}
                                >
                                    u \ v
                                </th>
                                {nodeOrder.map((colNode) => (
                                    <th
                                        key={colNode}
                                        className={clsx(
                                            'h-8 text-[11px] font-bold border-b',
                                            isLight ? 'border-slate-200 bg-slate-100/60 text-slate-700' : 'border-slate-700/80 bg-slate-900/30 text-slate-300'
                                        )}
                                    >
                                        {colNode}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {nodeOrder.map((rowNode, rIdx) => {
                                const isActiveRow = phase === 'DIJKSTRA' && activeSource === rowNode;
                                return (
                                    <tr key={rowNode}>
                                        <th
                                            className={clsx(
                                                'h-8 text-[11px] font-bold border-r transition-colors',
                                                isLight ? 'border-slate-200' : 'border-slate-700/80',
                                                isActiveRow
                                                    ? (isLight ? 'bg-amber-100 text-amber-950 font-extrabold' : 'bg-amber-500/30 text-amber-200 font-extrabold')
                                                    : (isLight ? 'bg-slate-100/60 text-slate-700' : 'bg-slate-900/30 text-slate-300')
                                            )}
                                        >
                                            {rowNode}
                                        </th>
                                        {nodeOrder.map((colNode, cIdx) => {
                                            const val = distanceMatrix[rIdx]?.[cIdx];
                                            const prevVal = prevDistanceMatrix?.[rIdx]?.[cIdx];
                                            const isTransformedChanged =
                                                phase === 'TRANSFORM' &&
                                                val !== null &&
                                                val !== undefined &&
                                                prevVal !== null &&
                                                prevVal !== undefined &&
                                                val !== Infinity &&
                                                val !== prevVal;

                                            let cellClass = isLight
                                                ? 'bg-white text-slate-800 border-slate-200'
                                                : 'bg-slate-800/40 text-slate-200 border-slate-700/50';

                                            if (val === null || val === undefined) {
                                                cellClass = isLight
                                                    ? 'bg-slate-50 text-slate-300 border-slate-200'
                                                    : 'bg-slate-900/20 text-slate-600 border-slate-800';
                                            } else if (isActiveRow) {
                                                cellClass = isLight
                                                    ? 'bg-emerald-100 text-emerald-950 font-extrabold border-emerald-400'
                                                    : 'bg-emerald-500/25 text-emerald-100 font-extrabold border-emerald-500/60';
                                            } else if (isTransformedChanged) {
                                                cellClass = isLight
                                                    ? 'bg-indigo-50 text-indigo-950 font-extrabold border-indigo-300'
                                                    : 'bg-indigo-500/20 text-indigo-100 font-extrabold border-indigo-500/60';
                                            } else if (val === Infinity) {
                                                cellClass = isLight
                                                    ? 'bg-white text-slate-400 border-slate-200'
                                                    : 'bg-slate-800/40 text-slate-500 border-slate-700/50';
                                            }

                                            return (
                                                <td
                                                    key={colNode}
                                                    className={clsx('h-8 border transition-colors duration-150 px-1', cellClass)}
                                                >
                                                    {isTransformedChanged ? (
                                                        <span className="inline-flex items-center justify-center gap-0.5 text-[11px]">
                                                            <span className={clsx('text-[9px] line-through opacity-60', isLight ? 'text-slate-500' : 'text-slate-400')}>
                                                                {fmtVal(prevVal)}
                                                            </span>
                                                            <span className="opacity-50 text-[9px]">→</span>
                                                            <span>{fmtVal(val)}</span>
                                                        </span>
                                                    ) : (
                                                        fmtVal(val)
                                                    )}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};


const DataPanel: React.FC<DataPanelProps> = ({ step, algorithm, graph, dfsMode = 'TIMESTAMPS', kruskalMode = 'HIGH_LEVEL', kruskalUFType = 'TREES' }) => {
  const { isLight } = useAlgorithmsTheme();
  const listRef = useRef<HTMLDivElement>(null);
  const rightPanelRef = useRef<HTMLDivElement>(null);
  
  // Refs for Kruskal's sorted list
  const sortedListRef = useRef<HTMLDivElement>(null);
  const activeSortedEdgeRef = useRef<HTMLDivElement>(null);

  // Auto-scroll logic:
  useEffect(() => {
    // 1. General Queue/Stack Scrolling (Left Panel)
    if (algorithm === AlgorithmType.DFS && listRef.current) {
        // Auto-scroll to top for DFS stack
        listRef.current.scrollTop = 0;
    }

    // 2. Kruskal Sorted Edge List Scrolling
    if (algorithm === AlgorithmType.KRUSKAL && sortedListRef.current) {
        setTimeout(() => {
            if (activeSortedEdgeRef.current && sortedListRef.current) {
                const container = sortedListRef.current;
                const element = activeSortedEdgeRef.current;
                // Scroll active edge to the very top
                const topPos = element.offsetTop; 
                container.scrollTo({ top: topPos, behavior: 'smooth' });
            }
        }, 50);
    }

  }, [step.stepId, algorithm]); 

  // Calculate Level Sets for BFS
  const levelSets: Record<number, string[]> = {};
  if (algorithm === AlgorithmType.BFS) {
    Object.entries(step.distances).forEach(([node, dist]) => {
      const d = dist as number;
      if (d !== Infinity) {
        if (!levelSets[d]) levelSets[d] = [];
        levelSets[d].push(node);
      }
    });
  }
  
  // Calculate Components for Kruskal (Disjoint Sets)
  const componentSets: Record<string, string[]> = {};
  if (algorithm === AlgorithmType.KRUSKAL) {
      const findRoot = (node: string, parents: Record<string, string | null>): string => {
          let curr = node;
          let p = parents[curr];
          let hops = 0;
          while (p && p !== curr && hops < 20) {
             curr = p;
             p = parents[curr];
             hops++;
          }
          return curr;
      };

      Object.keys(step.parents).forEach(node => {
          const root = findRoot(node, step.parents);
          if (!componentSets[root]) componentSets[root] = [];
          componentSets[root].push(node);
      });
  }

  // Sort edges for Kruskal display (Must match solver sort)
  let kruskalSortedEdges: {source: string, target: string, weight: number}[] = [];
  if (algorithm === AlgorithmType.KRUSKAL) {
      kruskalSortedEdges = [...graph.edges].sort((a, b) => {
        if (a.weight !== b.weight) return a.weight - b.weight;
        if (a.source !== b.source) return a.source.localeCompare(b.source);
        return a.target.localeCompare(b.target);
    });
  }

  const getLeftPanelTitle = () => {
    if (algorithm === AlgorithmType.DFS) return 'Recursion Stack';
    if (algorithm === AlgorithmType.DIJKSTRA || algorithm === AlgorithmType.PRIM) return 'Priority Queue (Q) / Min-Heap';
    if (algorithm === AlgorithmType.KRUSKAL) return 'MST EDGES (F)';
    if (algorithm === AlgorithmType.EULER || algorithm === AlgorithmType.EULER_AD) return 'Current Tour (W)';
    return 'Queue (Q)';
  }

  const getRightPanelTitle = () => {
      if (algorithm === AlgorithmType.BFS) return 'Level Sets';
      if (algorithm === AlgorithmType.PRIM) return 'MST NODES (S)';
      if (algorithm === AlgorithmType.KRUSKAL) return 'Connected Components';
      if (algorithm === AlgorithmType.DFS) return 'Visited';
      if (algorithm === AlgorithmType.DIJKSTRA) return 'Finalized Nodes (S)';
      return 'Visited / Processed';
  }
  
  // Helper for Long Path Colored Dots
  // Input: "{1,3,4}" -> Renders dots
  const renderColorSet = (setStr: string, isContributing: boolean = false) => {
      // remove { and }
      const clean = setStr.replace(/[{}]/g, '');
      if (!clean) return null;
      const nums = clean.split(',').map(s => parseInt(s.trim()));
      
      const containerStyle = isContributing
          ? (isLight ? 'bg-fuchsia-100 border-fuchsia-400 shadow-sm' : 'bg-fuchsia-900/40 border-fuchsia-500 shadow-[0_0_8px_rgba(232,121,249,0.3)]')
          : (isLight ? 'bg-white border-slate-300' : 'bg-slate-800 border-slate-600');
      const braceColor = isContributing
          ? (isLight ? 'text-fuchsia-700' : 'text-fuchsia-300')
          : (isLight ? 'text-slate-600' : 'text-slate-500');

      return (
          <div className={clsx("flex items-center gap-0.5 px-1.5 py-0.5 rounded border", containerStyle)}>
             <span className={clsx("text-[10px] mr-1", braceColor)}>&#123;</span>
              {nums.map((n, i) => {
                  const colorHex = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4'][n-1] || (isLight ? '#94a3b8' : '#64748b');
                  return (
                      <div key={i} className="w-2 h-2 rounded-full border border-black/10" style={{backgroundColor: colorHex}} title={`Color ${n}`} />
                  );
              })}
             <span className={clsx("text-[10px] ml-1", braceColor)}>&#125;</span>
          </div>
      );
  };


  const isBellman = algorithm === AlgorithmType.BELLMAN_FORD;
  const isFloydWarshall = algorithm === AlgorithmType.FLOYD_WARSHALL;
  const isJohnson = algorithm === AlgorithmType.JOHNSON;
  const isKruskal = algorithm === AlgorithmType.KRUSKAL;
  const isEuler = algorithm === AlgorithmType.EULER || algorithm === AlgorithmType.EULER_AD;
  const isGreedyMatching = algorithm === AlgorithmType.GREEDY_MATCHING;
  const isHopcroftKarp = algorithm === AlgorithmType.HOPCROFT_KARP;
  const isGreedyColoring = algorithm === AlgorithmType.GREEDY_COLORING;
  const isSmallestLastColoring = algorithm === AlgorithmType.SMALLEST_LAST_COLORING;
  const isFordFulkerson = algorithm === AlgorithmType.FORD_FULKERSON;
  const isLongPath = algorithm === AlgorithmType.LONG_PATH;
  const isHamiltonPath = algorithm === AlgorithmType.HAMILTON_PATH;
  const isMinEdgeCut = algorithm === AlgorithmType.MINIMUM_EDGE_CUT;
  const isColoringAlgorithm = isGreedyColoring || isSmallestLastColoring;
  
  const isMinHeapAlgo = algorithm === AlgorithmType.DIJKSTRA || algorithm === AlgorithmType.PRIM;
  const isKruskalHighLevel = isKruskal && kruskalMode === 'HIGH_LEVEL';
  const topSectionClass = isBellman ? 'flex' : (isKruskalHighLevel ? 'grid grid-cols-3 gap-4' : (isEuler || isGreedyMatching || isHopcroftKarp || isColoringAlgorithm || isFordFulkerson || isLongPath || isHamiltonPath || isMinEdgeCut ? 'flex flex-col gap-4' : (isMinHeapAlgo ? 'grid grid-cols-[1.45fr_0.55fr] gap-4' : 'grid grid-cols-2 gap-4')));

  if (isFloydWarshall) {
    return (
      <div className="flex flex-col gap-4">
        <FloydWarshallPanel step={step} />
      </div>
    );
  }

  if (isJohnson) {
    return (
      <div className="flex flex-col gap-4">
        <JohnsonPanel step={step} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      
      {/* --- TOP SECTION: STRUCTURES --- */}
      <div className={`${(algorithm === AlgorithmType.TARJAN || isBellman) ? 'hidden' : (isHopcroftKarp || isFordFulkerson || isLongPath || isHamiltonPath || isMinEdgeCut ? 'h-auto' : (isMinHeapAlgo ? 'h-72' : 'h-64'))} ${topSectionClass}`}>
        
        {/* GRAPH COLORING: NODE ORDER PANEL (Replaces standard Queue/Visited panels) */}
        {(algorithm === AlgorithmType.GREEDY_COLORING || algorithm === AlgorithmType.SMALLEST_LAST_COLORING) ? (
            <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden w-full col-span-2">
                <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-orange-400 uppercase tracking-wider">
                   {algorithm === AlgorithmType.SMALLEST_LAST_COLORING ? 'Smallest-Last Order' : 'Greedy Coloring Order'}
                </div>
                <div className="p-3 overflow-auto flex-1 font-mono text-sm">
                   {step.stack && step.stack.length > 0 ? (
                       <div className="flex flex-wrap items-center gap-2">
                           <span className={clsx("mr-2 font-bold", isLight ? "text-slate-700" : "text-slate-500")}>Order:</span>
                           {step.stack.map((node, i) => {
                               const isCurrent = step.currentNodeId === node;
                               
                               // Determine style based on state
                               const isColored = step.nodeColors && step.nodeColors[node];
                               const fillClass = isColored 
                                   ? (isLight ? "bg-emerald-600 text-white font-bold shadow-sm" : "bg-green-700 text-green-100") 
                                   : (isLight ? "bg-slate-100 border border-slate-300 text-slate-900 font-semibold" : "bg-slate-700 text-slate-400");
                               const currentClass = isCurrent ? (isLight ? "ring-2 ring-amber-500 font-bold shadow-sm" : "ring-2 ring-yellow-500 font-bold") : "";
                               const styleClass = `${fillClass} ${currentClass}`;
                               
                               return (
                                   <div key={i} className="flex items-center">
                                       <span className={`px-2 py-1 rounded text-xs transition-colors ${styleClass}`}>
                                           {node}
                                       </span>
                                       {i < step.stack!.length - 1 && (
                                           <span className={clsx("mx-1 font-bold", isLight ? "text-slate-700" : "text-slate-600")}>→</span>
                                       )}
                                   </div>
                               );
                           })}
                       </div>
                   ) : (
                       <div className={clsx("italic", isLight ? "text-slate-500 font-medium" : "text-slate-500")}>Determining Order...</div>
                   )}
                   
                   {/* Legend for Colors */}
                   <div className={clsx("mt-4 pt-4 border-t flex gap-4 text-xs font-medium", isLight ? "border-slate-200 text-slate-700" : "border-slate-700/50 text-slate-400")}>
                      <div className="flex items-center gap-1.5"><div className={clsx("w-3 h-3 rounded-sm ring-2", isLight ? "bg-amber-100 ring-amber-500" : "bg-slate-700 ring-yellow-500")}></div> Current</div>
                      <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-emerald-600 rounded-sm"></div> Colored</div>
                      <div className="flex items-center gap-1.5"><div className={clsx("w-3 h-3 rounded-sm border", isLight ? "bg-slate-100 border-slate-300" : "bg-slate-700 border-transparent")}></div> Pending</div>
                   </div>
                </div>
            </div>
       ) : algorithm === AlgorithmType.MINIMUM_EDGE_CUT ? (
           <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden w-full min-h-[200px]">
               <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
                   <div className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                       Statistics
                   </div>
               </div>
               <div className="p-4 flex flex-col gap-6">
                   {/* Current Cut Value */}
                   <div className="flex flex-col gap-1">
                       <span className="text-xs text-slate-400 uppercase tracking-wider">Current Cut Value</span>
                       <span className={`text-2xl font-mono font-bold ${step.minCutVal !== undefined ? 'text-white' : 'text-slate-600'}`}>
                           {step.minCutVal !== undefined ? step.minCutVal : '-'}
                       </span>
                   </div>

                   {/* Overall Min Cut */}
                   <div className="flex flex-col gap-1">
                       <span className="text-xs text-slate-400 uppercase tracking-wider text-purple-400">Overall Minimum</span>
                       <span className="text-3xl font-mono font-bold text-purple-400">
                           {step.overallMinCutVal !== undefined ? (step.overallMinCutVal === Infinity ? '∞' : step.overallMinCutVal) : '∞'}
                       </span>
                   </div>
               </div>
           </div>
       ) : isFordFulkerson ? (
        /* FORD-FULKERSON SPECIFIC PANEL */
           <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden w-full h-[450px]">
               <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
                   <div className="text-xs font-bold text-teal-400 uppercase tracking-wider">Residual Network</div>
               </div>
               <div className="flex-1 relative bg-slate-900/50 flex flex-col">
               <div className="px-4 pt-2 text-[13px] text-slate-400 font-mono leading-tight">
                        For all e=(u,v) ∈ A:<br/>
                        • IF <span className="text-teal-400">c(e) &gt; f(e)</span>: add edge <span className="text-teal-400 font-bold">(u,v)</span> with residual capacity <span className="text-teal-400 font-bold">c(e) - f(e)</span><br/>
                        • IF <span className="text-amber-400">f(e) &gt; 0</span>: add reversed edge <span className="text-amber-400 font-bold">(v,u)</span> with residual capacity <span className="text-amber-400 font-bold">f(e)</span>
                    </div>

                    {/* Compact ViewBox since it's a panel */}
                    <svg width="100%" height="100%" viewBox="0 0 600 420" preserveAspectRatio="xMidYMid meet">
                         <defs>
                            <marker id="arrowhead-teal" markerWidth="6" markerHeight="4" refX="6" refY="2" orient="auto">
                                <polygon points="0 0, 6 2, 0 4" fill={isLight ? "#0f766e" : "#2dd4bf"} />
                            </marker>
                            <marker id="arrowhead-amber" markerWidth="6" markerHeight="4" refX="6" refY="2" orient="auto">
                                <polygon points="0 0, 6 2, 0 4" fill={isLight ? "#b45309" : "#f59e0b"} />
                            </marker>
                            <marker id="arrowhead-green" markerWidth="6" markerHeight="4" refX="6" refY="2" orient="auto">
                                <polygon points="0 0, 6 2, 0 4" fill={isLight ? "#15803d" : "#22c55e"} />
                            </marker>
                        </defs>
                        
                        {/* Edges */}
                        {step.residualEdges?.map((edge, i) => {
                            const start = graph.nodes.find(n => n.id === edge.source);
                            const end = graph.nodes.find(n => n.id === edge.target);
                            if (!start || !end) return null;
                            if (edge.capacity <= 0) return null;

                            // Shorten path by node radius (12)
                            const r = 12;
                            
                            const hasReverse = step.residualEdges!.some(e => e.source === edge.target && e.target === edge.source && e.capacity > 0);
                            
                            let labelX = (start.x + end.x) / 2;
                            let labelY = (start.y + end.y) / 2;
                            let pathD = "";

                            if (hasReverse) {
                                const dx = end.x - start.x;
                                const dy = end.y - start.y;
                                const len = Math.hypot(dx, dy);
                                const nx = -dy / len;
                                const ny = dx / len;
                                const offset = 20; 
                                const cpX = ((start.x + end.x) / 2) + nx * offset;
                                const cpY = ((start.y + end.y) / 2) + ny * offset;

                                // Shorten end towards cp
                                const cdx = end.x - cpX;
                                const cdy = end.y - cpY;
                                const clen = Math.hypot(cdx, cdy);
                                const ex = end.x - (cdx/clen) * r;
                                const ey = end.y - (cdy/clen) * r;
                                
                                pathD = `M ${start.x} ${start.y} Q ${cpX} ${cpY} ${ex} ${ey}`;
                                
                                // Approx label position on curve
                                labelX = ((1-0.5)*(1-0.5)*start.x + 2*(1-0.5)*0.5*cpX + 0.5*0.5*end.x);
                                labelY = ((1-0.5)*(1-0.5)*start.y + 2*(1-0.5)*0.5*cpY + 0.5*0.5*end.y);
                            } else {
                                // Straight: Shorten line
                                const dx = end.x - start.x;
                                const dy = end.y - start.y;
                                const len = Math.hypot(dx, dy);
                                const ex = end.x - (dx/len) * r;
                                const ey = end.y - (dy/len) * r;
                                pathD = `M ${start.x} ${start.y} L ${ex} ${ey}`;
                            }

                            // Determine Edge Color based on Backward (Reversed) status
                            const isBackward = edge.isBackward;
                            const edgeColor = isBackward ? (isLight ? "#b45309" : "#f59e0b") : (isLight ? "#0f766e" : "#2dd4bf");

                            // Highlight Logic: Is this edge part of the found path?
                            // path is node ID list
                            let isPath = false;
                            if (step.path) {
                                for(let k=0; k<step.path.length-1; k++){
                                    if(step.path[k]===edge.source && step.path[k+1]===edge.target) isPath=true;
                                }
                            }

                            return (
                                <g key={`${i}-res`}>
                                    <path 
                                        d={pathD} 
                                        stroke={isPath ? (isLight ? "#15803d" : "#22c55e") : edgeColor}
                                        strokeWidth={isPath ? 3 : 1.5}
                                        fill="none" 
                                        markerEnd={isPath ? "url(#arrowhead-green)" : (isBackward ? "url(#arrowhead-amber)" : "url(#arrowhead-teal)")}
                                        opacity={0.85}
                                    />
                                    <circle cx={labelX} cy={labelY} r="8" fill={isLight ? "#ffffff" : "#0f172a"} stroke={isLight ? "#cbd5e1" : undefined} strokeWidth={isLight ? 1 : undefined} />
                                    <text 
                                        x={labelX} y={labelY} dy=".3em" textAnchor="middle" 
                                        className={`text-[10px] font-mono font-bold ${isPath ? (isLight ? 'fill-emerald-800' : 'fill-green-500') : (isBackward ? (isLight ? 'fill-amber-800' : 'fill-amber-500') : (isLight ? 'fill-teal-800' : 'fill-teal-400'))}`}
                                    >
                                        {edge.capacity}
                                    </text>
                                </g>
                            )
                        })}

                        {/* Nodes */}
                        {graph.nodes.map(node => (
                             <g key={`${node.id}-res`}>
                                <circle 
                                    cx={node.x} cy={node.y} r={12} 
                                    fill={
                                        step.minCutSetS 
                                        ? (step.minCutSetS.includes(node.id) ? '#22c55e' : '#ef4444') 
                                        : (node.id === 's' ? '#22c55e' : (node.id === 't' ? '#ef4444' : (isLight ? '#ffffff' : '#1e293b')))
                                    } 
                                    stroke={isLight ? '#94a3b8' : '#334155'} 
                                    strokeWidth="1.5"
                                />
                                <text 
                                    x={node.x} y={node.y} dy=".35em" textAnchor="middle" 
                                    className={clsx("text-[10px] font-bold pointer-events-none", (node.id === 's' || node.id === 't' || step.minCutSetS) ? 'fill-white' : (isLight ? 'fill-slate-800' : 'fill-slate-300'))}
                                >
                                    {node.label}
                                </text>
                             </g>
                        ))}
                    </svg>
                    
                    {/* Legend */}
                     <div className={clsx("absolute bottom-4 left-4 flex gap-4 text-[10px] p-2 rounded backdrop-blur-sm border shadow-sm", isLight ? "bg-white/95 border-slate-300" : "bg-slate-900/80 border-slate-700")}>
                          <div className="flex items-center gap-1">
                              <div className="w-3 h-0.5 bg-teal-500"></div>
                              <span className={isLight ? "text-teal-800 font-semibold" : "text-teal-400"}>Residual Edge</span>
                          </div>
                          <div className="flex items-center gap-1">
                              <div className="w-3 h-0.5 bg-amber-500"></div>
                              <span className={isLight ? "text-amber-800 font-semibold" : "text-amber-400"}>Backward Edge</span>
                          </div>
                          <div className="flex items-center gap-1">
                              <div className="w-3 h-1 bg-green-500"></div>
                              <span className={isLight ? "text-emerald-800 font-semibold" : "text-green-500"}>Augmenting Path</span>
                          </div>
                     </div>
               </div>
           </div>
        ) : isLongPath ? (
           <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden w-full min-h-[530px]">
               <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
                   <div className="text-xs font-bold text-fuchsia-400 uppercase tracking-wider">
                       Iteration {step.longPathIteration} / 2 — Finding Paths of Length {step.longPathLength}
                   </div>
               </div>
               <div className="flex-1 overflow-auto p-4 flex flex-col gap-4">
                    {/* DP Table */}
                    <div className="bg-slate-900/30 rounded-lg border border-slate-700/50 overflow-hidden">
                        <div className={`grid ${step.longPathLength === 0 ? 'grid-cols-[auto_1fr]' : 'grid-cols-[auto_1fr_1fr]'} gap-x-px gap-y-0 text-sm bg-slate-800`}>
                            {/* Headers */}
                            <div className="font-bold text-slate-400 bg-slate-900/80 px-4 py-2 text-xs uppercase tracking-wider">Node</div>
                            {step.longPathLength && step.longPathLength > 0 ? (
                                <div className="font-bold text-slate-400 bg-slate-900/80 px-4 py-2 text-xs uppercase tracking-wider border-l border-slate-800">
                                    Previous (Len {step.longPathLength - 1})
                                </div>
                            ) : null}
                            <div className="font-bold text-slate-400 bg-slate-900/80 px-4 py-2 text-xs uppercase tracking-wider border-l border-slate-800">
                                Current (Len {step.longPathLength})
                            </div>
                            
                            {graph.nodes.sort((a,b) => a.id.localeCompare(b.id)).map((node, i) => {
                                const color = step.nodeColors?.[node.id] || 0;
                                const colorHex = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4'][color-1] || (isLight ? '#cbd5e1' : '#334155');
                                const setsPrev = step.longPathDPPrev?.[node.id] || [];
                                const setsCurr = step.longPathDP?.[node.id] || [];
                                const isCurrentNode = step.currentNodeId === node.id;
                                const isCurrentNeighbor = step.currentNeighborId === node.id;
                                
                                // Base row background (striped)
                                const rowBg = i % 2 === 0 ? 'bg-slate-900' : 'bg-slate-900/50';
                                
                                return (
                                    <React.Fragment key={node.id}>
                                        {/* Node Label & Color */}
                                        <div className={`flex items-center gap-3 px-4 py-2 ${rowBg} ${isCurrentNode ? 'bg-indigo-900/40 border-l-4 border-indigo-500' : ''}`}>
                                            <span className={`font-bold w-4 ${isCurrentNode ? 'text-yellow-400' : 'text-white'}`}>{node.id}</span>
                                            <div className="w-4 h-4 rounded-full border border-slate-600 shadow-sm" style={{backgroundColor: colorHex}}></div>
                                        </div>

                                        {/* Previous Sets - Only show if Length > 0 */}
                                        {step.longPathLength && step.longPathLength > 0 ? (
                                            <div className={`px-4 py-2 flex flex-wrap gap-1.5 items-center border-l border-slate-800 relative ${isCurrentNeighbor ? 'bg-fuchsia-900/20 shadow-[inset_0_0_15px_rgba(162,28,175,0.2)]' : rowBg}`}>
                                                {setsPrev.length > 0 ? setsPrev.map((s, idx) => {
                                                    // Determine if this set is contributing to the current node
                                                    // Only relevant if this row is NOT the current node, but a neighbor of the current node
                                                    // Check if 'node.id' is a neighbor of 'step.currentNodeId'
                                                    
                                                    let isContributing = false;
                                                    if (step.currentNodeId && step.longPathContributingSets && step.longPathContributingSets[node.id]) {
                                                        if (step.longPathContributingSets[node.id].includes(s)) {
                                                            isContributing = true;
                                                        }
                                                    }

                                                    return (
                                                        <div key={idx} className="relative flex items-center">
                                                            {renderColorSet(s, isContributing)}
                                                        </div>
                                                    );
                                                }) : <span className="text-slate-600 italic text-xs">∅</span>}
                                            </div>
                                        ) : null}

                                        {/* Current Sets */}
                                        <div className={`px-4 py-2 flex flex-wrap gap-1.5 items-center border-l border-slate-800 ${isCurrentNode ? 'bg-indigo-900/20 shadow-[inset_0_0_15px_rgba(99,102,241,0.2)]' : rowBg}`}>
                                            {setsCurr.length > 0 ? setsCurr.map((s, idx) => {
                                                 // Check if this set 's' is one of the newly created sets from the contributing neighbor
                                                 // A set is new if it's based on a contributing set + current node color.
                                                 // However, we don't have direct linkage here.
                                                 // But we know that 'step.longPathContributingSets' contains the SOURCE sets.
                                                 
                                                 let isNewlyAdded = false;
                                                 if (isCurrentNode && step.longPathContributingSets) {
                                                     // Iterate through all contributing sets from all neighbors (though usually only 1 neighbor active per step)
                                                     Object.values(step.longPathContributingSets).forEach(sourceSets => {
                                                         sourceSets.forEach(sourceSetStr => {
                                                             // Reconstruct logic: sourceSet + myColor should equal s
                                                             // Parse source set
                                                             const cleanSource = sourceSetStr.replace(/[{}]/g, '');
                                                             const sourceNums = cleanSource ? cleanSource.split(',').map(n => parseInt(n.trim())) : [];
                                                             
                                                             const myColor = step.nodeColors?.[step.currentNodeId!] || 0;
                                                             if (myColor) {
                                                                 const expectedNums = [...sourceNums, myColor].sort((a,b) => a-b);
                                                                 // Parse current set 's'
                                                                 const cleanCurr = s.replace(/[{}]/g, '');
                                                                 const currNums = cleanCurr ? cleanCurr.split(',').map(n => parseInt(n.trim())) : [];
                                                                 
                                                                 // Compare
                                                                 if (expectedNums.length === currNums.length && expectedNums.every((val, index) => val === currNums[index])) {
                                                                     isNewlyAdded = true;
                                                                 }
                                                             }
                                                         });
                                                     });
                                                 }

                                                 return (
                                                    <React.Fragment key={idx}>
                                                        {renderColorSet(s, isNewlyAdded)}
                                                    </React.Fragment>
                                                 );
                                            }) : <span className="text-slate-600 italic text-xs">∅</span>}
                                        </div>
                                    </React.Fragment>
                                );
                            })}
                        </div>
                    </div>
               </div>
           </div>
        ) : algorithm === AlgorithmType.HAMILTON_PATH ? (
              <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden w-full min-h-[450px]">
                <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
                    <div className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                         DP Table
                    </div>
                </div>
                <div className="flex-1 overflow-auto p-4 flex flex-col gap-4">
                     <div className="text-xs text-slate-400 italic">
                        Store all sets S of size s such that P[S,x] is true.
                     </div>
                     <div className="bg-slate-900/30 rounded-lg border border-slate-700/50 overflow-hidden">
                         <div className={`grid ${((step.hamiltonPathSubsetSize || 2) > 2) ? 'grid-cols-[auto_1fr_1fr]' : 'grid-cols-[auto_1fr]'} gap-x-px gap-y-0 text-sm bg-slate-800`}>
                             {/* Headers */}
                             <div className="font-bold text-slate-400 bg-slate-900/80 px-4 py-2 text-xs uppercase tracking-wider">Node</div>
                             
                             {((step.hamiltonPathSubsetSize || 2) > 2) && (
                                 <div className="font-bold text-slate-400 bg-slate-900/80 px-4 py-2 text-xs uppercase tracking-wider border-l border-slate-800">
                                     Previous (Size {Math.max(2, (step.hamiltonPathSubsetSize || 2) - 1)})
                                 </div>
                             )}

                             <div className="font-bold text-slate-400 bg-slate-900/80 px-4 py-2 text-xs uppercase tracking-wider border-l border-slate-800">
                                 Current (Size {step.hamiltonPathSubsetSize || 2})
                             </div>
                             
                             {/* Nodes Sorted Safely */}
                             {[...graph.nodes].sort((a, b) => {
                                 const aVal = parseInt(a.id) || 0;
                                 const bVal = parseInt(b.id) || 0;
                                 return aVal - bVal;
                             }).map((node, i) => {
                                 const setsPrev = step.hamiltonPathDPPrev?.[node.id] || [];
                                 const setsCurr = step.hamiltonPathDP?.[node.id] || [];
                                 const isCurrentNode = step.currentNodeId === node.id;
                                 const showPrevious = (step.hamiltonPathSubsetSize || 2) > 2;
                                 
                                 // Base row background (striped)
                                 const rowBg = i % 2 === 0 ? 'bg-slate-900' : 'bg-slate-900/50';
                                 
                                 return (
                                     <React.Fragment key={node.id}>
                                         <div className={`flex items-center gap-3 px-4 py-2 ${rowBg} ${isCurrentNode ? 'bg-indigo-900/40 border-l-4 border-indigo-500' : ''}`}>
                                             <span className={`font-bold w-4 text-white`}>{node.id}</span>
                                         </div>

                                         {showPrevious && (
                                             <div className={`px-4 py-2 flex flex-wrap gap-1.5 items-center border-l border-slate-800 ${rowBg}`}>
                                                 {setsPrev.length > 0 ? setsPrev.map((s, idx) => {
                                                     const isPurple = step.hamiltonPathPrevActiveSets?.[node.id]?.includes(s);
                                                     const style = isPurple 
                                                        ? "bg-fuchsia-900/40 text-fuchsia-300 border border-fuchsia-500 shadow-[0_0_8px_rgba(232,121,249,0.3)]" 
                                                        : "bg-slate-700 text-slate-200 border border-transparent";
                                                     return <span key={idx} className={`${style} px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap transition-colors`}>{s}</span>;
                                                 }) : <span className="text-slate-600 italic text-xs">-</span>}
                                             </div>
                                         )}

                                         <div className={`px-4 py-2 flex flex-wrap gap-1.5 items-center border-l border-slate-800 ${isCurrentNode ? 'bg-indigo-900/20 shadow-[inset_0_0_15px_rgba(99,102,241,0.2)]' : rowBg}`}>
                                             {setsCurr.length > 0 ? setsCurr.map((s, idx) => {
                                                 const isPurple = step.hamiltonPathActiveSets?.[node.id]?.includes(s);
                                                 // Current sets are usually indigo unless highlighted
                                                 const style = isPurple
                                                    ? "bg-fuchsia-900/40 text-fuchsia-300 border border-fuchsia-500 shadow-[0_0_8px_rgba(232,121,249,0.3)] font-medium"
                                                    : "bg-indigo-900 text-indigo-200 border border-indigo-700 font-medium";
                                                 return <span key={idx} className={`${style} px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap transition-colors`}>{s}</span>;
                                             }) : <span className="text-slate-600 italic text-xs">-</span>}
                                         </div>
                                     </React.Fragment>
                                 );
                             })}
                         </div>
                     </div>
                </div>
           </div>
        ) : (
        /* STANDARD PANELS FOR OTHER ALGORITHMS */
        <>
            {isEuler ? (
           // EULER VIEWS
           <>
              <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden w-full">
                  <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-amber-500 uppercase tracking-wider">
                      Tour Construction (W)
                  </div>
                  <div className="p-3 overflow-auto flex-1 font-mono text-sm">
                      {step.eulerTour && step.eulerTour.length > 0 ? (
                        <div className={`flex flex-wrap items-center gap-1 ${algorithm === AlgorithmType.EULER_AD ? 'pt-4 gap-y-5' : ''}`}>
                            {step.eulerTour.map((node, i) => {
                                const isTurtleHere = algorithm === AlgorithmType.EULER_AD && step.eulerTurtleIndex === i;
                                const isHighlighted = algorithm === AlgorithmType.EULER_AD ? isTurtleHere : node === step.currentNodeId;
                                return (
                                    <React.Fragment key={i}>
                                        <span className={`relative inline-block ${isHighlighted ? (isLight ? 'text-amber-800 font-extrabold underline decoration-2' : 'text-yellow-400 font-bold underline') : (isLight ? 'text-slate-900 font-semibold' : 'text-slate-300')}`}>
                                            {isTurtleHere && (
                                                <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-xs leading-none select-none pointer-events-none">
                                                    🐢
                                                </span>
                                            )}
                                            {node}
                                        </span>
                                        {i < step.eulerTour!.length - 1 && <span className={isLight ? "text-slate-500 font-bold" : "text-slate-600"}>→</span>}
                                    </React.Fragment>
                                );
                            })}
                        </div>
                      ) : <span className="text-slate-600 italic">Starting...</span>}
                  </div>
              </div>
              
              {step.eulerSubTour && (
                  <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden w-full">
                      <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-cyan-400 uppercase tracking-wider">
                          {algorithm === AlgorithmType.EULER_AD ? 'Sub-Tour (Z)' : <>Sub-Tour (W&apos;)</>}
                      </div>
                      <div className="p-3 overflow-auto flex-1 font-mono text-sm">
                          <div className="flex flex-wrap items-center gap-1">
                              {step.eulerSubTour.map((node, i) => (
                                  <React.Fragment key={i}>
                                      <span className={isLight ? "bg-cyan-100 border border-cyan-400 text-cyan-950 font-bold px-2 py-0.5 rounded shadow-sm" : "text-cyan-200"}>{node}</span>
                                      {i < step.eulerSubTour!.length - 1 && <span className={isLight ? "text-cyan-800 font-bold" : "text-cyan-700"}>→</span>}
                                  </React.Fragment>
                              ))}
                          </div>
                      </div>
                  </div>
              )}
           </>
        ) : (isGreedyMatching || isHopcroftKarp) ? (
           // MATCHING ALGORITHMS VIEWS (Greedy Matching & Hopcroft-Karp)
           <>
              <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden w-full max-h-48">
                  <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-violet-400 uppercase tracking-wider">
                      Matching Edges (M)
                  </div>
                  <div className="p-3 overflow-auto flex-1 font-mono text-sm">
                      {step.mstEdges && step.mstEdges.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {step.mstEdges.map((edge, idx) => (
                            <div 
                              key={`${edge.source}-${edge.target}-${idx}`}
                              className={isLight ? "flex items-center gap-2 bg-violet-100 border-2 border-violet-500 px-3 py-1.5 rounded-lg text-violet-950 font-extrabold shadow-sm" : "flex items-center gap-2 bg-violet-900/30 border border-violet-700/50 px-3 py-1.5 rounded text-violet-200"}
                            >
                              <span>{`{${edge.source}, ${edge.target}}`}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-slate-500 italic">M = ∅</div>
                      )}
                  </div>
              </div>
               {/* Hopcroft-Karp Layers Panel - Always show for Hopcroft-Karp */}
               {isHopcroftKarp && (
                 <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden w-full">
                   <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-cyan-400 uppercase tracking-wider">
                     BFS Layers
                   </div>
                   <div className="p-3 overflow-auto flex-1">
                     {/* Visual Layer Graph */}
                     <div className="mb-4 bg-slate-900/50 rounded-lg p-4 border border-slate-700">
                       
                         {(() => {
                           const layerNums = Object.keys(step.hopcroftLayers!)
                             .map(Number)
                             .sort((a, b) => a - b);
                           
                           const layerHeight = 130;
                           const nodeRadius = 20;
                           const startY = 40;

                           // Calculate dynamic height: start + (layers * height) + padding
                           // Ensure min-height of 400 for aesthetics
                           const contentHeight = startY + (Math.max(layerNums.length, 1) * layerHeight) + 40;
                           const viewBoxHeight = Math.max(100, contentHeight);
                           
                           // Calculate node positions
                           const nodePositions: Record<string, { x: number; y: number; layer: number }> = {};
                           
                           layerNums.forEach((layerNum) => {
                             const nodes = step.hopcroftLayers![layerNum] || [];
                             const layerY = startY + layerNum * layerHeight;
                             const totalWidth = 500;
                             const spacing = nodes.length > 1 ? totalWidth / (nodes.length - 1) : 0;
                             const offsetX = 50;
                             
                             nodes.forEach((node, idx) => {
                               nodePositions[node] = {
                                 x: offsetX + (nodes.length === 1 ? totalWidth / 2 : idx * spacing),
                                 y: layerY,
                                 layer: layerNum
                               };
                             });
                           });
                           
                           // Get edges from graph
                           const matchingEdges = new Set(
                             (step.mstEdges || []).map(e => `${e.source}-${e.target}`)
                           );
                           
                           // Draw edges between consecutive layers
                           const edges: React.JSX.Element[] = [];
                           
                           // Create set of actual graph edges
                           const graphEdges = new Set(
                             graph.edges.map(e => `${e.source}-${e.target}`)
                           );
                           
                           // Create set of augmenting path edges (for backtracking visualization)
                           const augmentingPathEdges = new Set<string>();
                           if (step.augmentingPathsSet) {
                             step.augmentingPathsSet.forEach(path => {
                               for (let i = 0; i < path.length - 1; i++) {
                                 augmentingPathEdges.add(`${path[i]}-${path[i+1]}`);
                                 augmentingPathEdges.add(`${path[i+1]}-${path[i]}`);
                               }
                             });
                           }
                           
                           layerNums.forEach((layerNum, idx) => {
                             if (idx < layerNums.length - 1) {
                               const currentLayer = step.hopcroftLayers![layerNum] || [];
                               const nextLayer = step.hopcroftLayers![layerNums[idx + 1]] || [];
                               
                               currentLayer.forEach((node1) => {
                                 nextLayer.forEach((node2) => {
                                   const pos1 = nodePositions[node1];
                                   const pos2 = nodePositions[node2];
                                   
                                   // Check if this edge exists in the graph
                                   const edgeKey1 = `${node1}-${node2}`;
                                   const edgeKey2 = `${node2}-${node1}`;
                                   const edgeExists = graphEdges.has(edgeKey1) || graphEdges.has(edgeKey2);
                                   
                                   // Only draw if edge exists in graph
                                   if (pos1 && pos2 && edgeExists) {
                                     const isMatching = matchingEdges.has(edgeKey1) || matchingEdges.has(edgeKey2);

                                     // Constraint: Edges from Odd layer (L1, L3...) to Even layer MUST be matching edges
                                     if (layerNum % 2 !== 0 && !isMatching) {
                                       return;
                                     }
                                     const isInAugmentingPath = augmentingPathEdges.has(edgeKey1) || augmentingPathEdges.has(edgeKey2);
                                     
                                     // Determine color: green for augmenting paths, purple for matching, gray for others
                                     let strokeColor = isLight ? '#cbd5e1' : '#94a3b8';
                                     let strokeWidth = 2;
                                     let strokeOpacity = isLight ? 0.9 : 0.7;
                                     
                                     if (isInAugmentingPath) {
                                       strokeColor = isLight ? '#059669' : '#10b981'; // green for augmenting paths
                                       strokeWidth = 4;
                                       strokeOpacity = 0.95;
                                     } else if (isMatching) {
                                       strokeColor = isLight ? '#9333ea' : '#a855f7'; // purple for matching
                                       strokeWidth = 2.5;
                                       strokeOpacity = 0.9;
                                     }
                                     
                                     edges.push(
                                       <line
                                         key={`${node1}-${node2}`}
                                         x1={pos1.x}
                                         y1={pos1.y}
                                         x2={pos2.x}
                                         y2={pos2.y}
                                         stroke={strokeColor}
                                         strokeWidth={strokeWidth}
                                         opacity={strokeOpacity}
                                       />
                                     );
                                   }
                                 });
                               });
                             }
                           });
                           
                           // Identify matched nodes to highlight
                           const matchedNodes = new Set<string>();
                           (step.mstEdges || []).forEach(e => {
                             matchedNodes.add(e.source);
                             matchedNodes.add(e.target);
                           });

                           // Draw nodes
                           const nodes: React.JSX.Element[] = [];
                           Object.entries(nodePositions).forEach(([node, pos]) => {
                             const isEven = pos.layer % 2 === 0;
                             const isMatched = matchedNodes.has(node);

                             const fillColor = isEven ? (isLight ? '#2563eb' : '#3b82f6') : (isLight ? '#ea580c' : '#f97316');
                             // If matched, use purple border; otherwise use lighter variant of fill
                             const strokeColor = isMatched ? (isLight ? '#9333ea' : '#a855f7') : (isEven ? '#60a5fa' : '#fb923c');
                             const strokeWidth = isMatched ? 4 : 2;
                             
                             nodes.push(
                               <g key={node}>
                                 <circle
                                   cx={pos.x}
                                   cy={pos.y}
                                   r={nodeRadius}
                                   fill={fillColor}
                                   stroke={strokeColor}
                                   strokeWidth={strokeWidth}
                                 />
                                 <text
                                   x={pos.x}
                                   y={pos.y}
                                   textAnchor="middle"
                                   dominantBaseline="middle"
                                   fill="white"
                                   fontSize="12"
                                   fontWeight="bold"
                                 >
                                   {node}
                                 </text>
                               </g>
                             );
                           });
                           
                           // Draw layer labels
                           const layerLabels: React.JSX.Element[] = [];
                           layerNums.forEach((layerNum) => {
                             const layerY = startY + layerNum * layerHeight;
                             layerLabels.push(
                               <text
                                 key={`label-${layerNum}`}
                                 x={0}
                                 y={layerY}
                                 textAnchor="start"
                                 dominantBaseline="middle"
                                 fill={layerNum % 2 === 0 ? (isLight ? '#1d4ed8' : '#3b82f6') : (isLight ? '#c2410c' : '#f97316')}
                                 fontSize="14"
                                 fontWeight="bold"
                                 fontFamily="monospace"
                               >
                                 L<tspan baselineShift="sub" fontSize="10">{layerNum}</tspan>:
                               </text>
                             );
                           });
                           
                           return (
                             <svg width="100%" height="auto" viewBox={`0 0 600 ${viewBoxHeight}`} style={{ minHeight: '5rem' }}>
                                {edges}
                                {nodes}
                                {layerLabels}
                              </svg>
                           );
                         })()}
                       
                       {/* Legend */}
                       <div className="flex items-center justify-center gap-4 mt-3 text-xs flex-wrap">
                         <div className="flex items-center gap-2">
                           <div className="w-4 h-4 rounded-full bg-blue-500 border-2 border-blue-400" />
                           <span className="text-slate-300">Even Layers</span>
                         </div>
                         <div className="flex items-center gap-2">
                           <div className="w-4 h-4 rounded-full bg-orange-500 border-2 border-orange-400" />
                           <span className="text-slate-300">Odd Layers</span>
                         </div>
                         <div className="flex items-center gap-2">
                           <div className="w-4 h-4 rounded-full bg-transparent border-3 border-purple-500" />
                           <span className="text-slate-300">Node is covered by Matching</span>
                         </div>
                         <div className="flex items-center gap-2">
                           <div className="w-8 h-1 bg-emerald-500 rounded" />
                           <span className="text-slate-300">Augmenting Path Edges</span>
                         </div>
                         <div className="flex items-center gap-2">
                           <div className="w-8 h-0.5 bg-purple-500" />
                           <span className="text-slate-300">Matching Edges</span>
                         </div>
                         <div className="flex items-center gap-2">
                           <div className="w-8 h-0.5 bg-slate-500 opacity-30" />
                           <span className="text-slate-300">Other Edges</span>
                         </div>
                       </div>
                     </div>
                   </div>
                 </div>
               )}


               {/* Hopcroft-Karp Augmenting Paths Set S - Always show */}
               {isHopcroftKarp && (
                 <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden w-full max-h-64">
                   <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-emerald-400 uppercase tracking-wider">
                     Augmenting Paths Set S
                   </div>
                   <div className="p-3 overflow-auto flex-1">
                     {step.augmentingPathsSet && step.augmentingPathsSet.length > 0 ? (
                       <div className="space-y-2">
                         {step.augmentingPathsSet.map((path, idx) => (
                           <div key={idx} className="flex items-center gap-3">
                             <span className="text-xs font-mono text-slate-500 w-8 shrink-0">
                               P{idx + 1}:
                             </span>
                             <div className={isLight ? "flex items-center gap-1 bg-emerald-100 border-2 border-emerald-500 px-3 py-1.5 rounded-lg flex-wrap shadow-sm" : "flex items-center gap-1 bg-emerald-900/20 border border-emerald-700/40 px-3 py-1.5 rounded flex-wrap"}>
                               {path.map((node, nodeIdx) => (
                                 <React.Fragment key={nodeIdx}>
                                   <span className={isLight ? "text-emerald-950 font-mono text-sm font-extrabold" : "text-emerald-200 font-mono text-sm font-bold"}>{node}</span>
                                   {nodeIdx < path.length - 1 && (
                                     <span className={isLight ? "text-emerald-700 font-extrabold mx-1" : "text-emerald-600 mx-1"}>→</span>
                                   )}
                                 </React.Fragment>
                               ))}
                             </div>
                           </div>
                         ))}
                       </div>
                     ) : (
                       <div className="text-slate-500 italic">S = ∅</div>
                     )}
                   </div>
                 </div>
               )}
           </>

         ) : (algorithm !== AlgorithmType.BELLMAN_FORD && algorithm !== AlgorithmType.TARJAN && algorithm !== AlgorithmType.SMALLEST_ENCLOSING_DISK && algorithm !== AlgorithmType.JARVIS_WRAP && algorithm !== AlgorithmType.LOCAL_REPAIR && algorithm !== AlgorithmType.FINDING_DUPLICATES_HASH && algorithm !== AlgorithmType.BLOOM_FILTER && algorithm !== AlgorithmType.FINDING_DUPLICATES_FLOYD && algorithm !== AlgorithmType.METRIC_TSP && algorithm !== AlgorithmType.METRIC_TSP_15) && (
           <>
              {/* PANEL 1: Queue / Stack / Set F */}
              <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden">
                <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-purple-400 uppercase tracking-wider">
                  {getLeftPanelTitle()}
                </div>
                {isMinHeapAlgo ? (
                  <div className="flex-1 flex flex-col overflow-hidden">
                    {step.queue.length === 0 ? (
                      <div className="text-slate-600 text-center text-xs py-4 italic flex-1 flex items-center justify-center">
                        Empty
                      </div>
                    ) : (
                      (() => {
                        const maxLevel = Math.floor(Math.log2(step.queue.length));
                        const isEdgeHeap = step.queue.some(item => !!item.edge || !!item.label);
                        const PADDING_PCT = maxLevel >= 4 ? 4 : 7;
                        const usableWidth = 100 - 2 * PADDING_PCT;
                        const topY = maxLevel >= 4 ? 18 : maxLevel >= 3 ? 22 : 28;
                        const levelGap = maxLevel >= 4 ? 38 : maxLevel >= 3 ? 42 : maxLevel === 2 ? 52 : 58;

                        const getHighlightStyle = (nodeId: string) => {
                          const isHighlighted = step.heapHighlights?.nodeIds.includes(nodeId);
                          const hType = isHighlighted ? step.heapHighlights?.type : undefined;

                          if (hType === 'insert' || hType === 'update') {
                            return {
                              isHighlighted: true,
                              bgClass: isLight ? 'bg-blue-100' : 'bg-blue-600/40',
                              borderClass: isLight ? 'border-blue-600 ring-2 ring-blue-400/50' : 'border-blue-400 ring-2 ring-blue-400/50',
                              textClass: isLight ? 'text-blue-950' : 'text-white',
                              distTextClass: isLight ? 'text-blue-800' : 'text-blue-200',
                            };
                          }
                          if (hType === 'compare') {
                            return {
                              isHighlighted: true,
                              bgClass: isLight ? 'bg-amber-100' : 'bg-amber-500/35',
                              borderClass: isLight ? 'border-amber-500 ring-2 ring-amber-400/50' : 'border-amber-400 ring-2 ring-amber-400/50',
                              textClass: isLight ? 'text-amber-950' : 'text-amber-100',
                              distTextClass: isLight ? 'text-amber-800' : 'text-amber-200',
                            };
                          }
                          if (hType === 'swap') {
                            return {
                              isHighlighted: true,
                              bgClass: isLight ? 'bg-orange-100' : 'bg-orange-500/40',
                              borderClass: isLight ? 'border-orange-500 ring-2 ring-orange-400/60' : 'border-orange-400 ring-2 ring-orange-400/60',
                              textClass: isLight ? 'text-orange-950' : 'text-orange-100',
                              distTextClass: isLight ? 'text-orange-800' : 'text-orange-200',
                            };
                          }
                          if (hType === 'extract' || hType === 'settled') {
                            return {
                              isHighlighted: true,
                              bgClass: isLight ? 'bg-emerald-100' : 'bg-emerald-500/35',
                              borderClass: isLight ? 'border-emerald-600 ring-2 ring-emerald-400/50' : 'border-emerald-400 ring-2 ring-emerald-400/50',
                              textClass: isLight ? 'text-emerald-950' : 'text-emerald-100',
                              distTextClass: isLight ? 'text-emerald-800' : 'text-emerald-200',
                            };
                          }
                          return {
                            isHighlighted: false,
                            bgClass: isLight ? 'bg-white' : 'bg-slate-700',
                            borderClass: isLight ? 'border-purple-500' : 'border-purple-500/70',
                            textClass: isLight ? 'text-slate-900' : 'text-slate-100',
                            distTextClass: isLight ? 'text-purple-700' : 'text-purple-300',
                          };
                        };

                        const nodes = step.queue.map((item, idx) => {
                          const level = Math.floor(Math.log2(idx + 1));
                          const levelWidth = Math.pow(2, level);
                          const positionInLevel = idx + 1 - levelWidth;
                          const x = PADDING_PCT + (positionInLevel + 0.5) * (usableWidth / levelWidth);
                          const y = topY + level * levelGap;
                          return {
                            ...item,
                            idx,
                            x,
                            y,
                            ...getHighlightStyle(item.nodeId),
                          };
                        });

                        return (
                          <>
                            <div className="relative flex-1 w-full overflow-x-auto overflow-y-hidden">
                              <div className="relative h-full" style={{ minWidth: maxLevel >= 4 ? (isEdgeHeap ? '680px' : '560px') : '100%' }}>
                              <svg className="absolute inset-0 w-full h-full pointer-events-none">
                                {nodes.map(node => {
                                  const leftChildIdx = 2 * node.idx + 1;
                                  const rightChildIdx = 2 * node.idx + 2;
                                  const lines = [];

                                  const getEdgeStyle = (childNodeId: string) => {
                                    const hIds = step.heapHighlights?.nodeIds || [];
                                    const isActiveEdge = hIds.includes(node.nodeId) && hIds.includes(childNodeId);
                                    if (!isActiveEdge) {
                                      return { stroke: isLight ? '#94a3b8' : '#475569', strokeWidth: 2 };
                                    }
                                    const hType = step.heapHighlights?.type;
                                    if (hType === 'swap') return { stroke: '#f97316', strokeWidth: 3 };
                                    if (hType === 'compare') return { stroke: '#f59e0b', strokeWidth: 3 };
                                    return { stroke: '#10b981', strokeWidth: 2.5 };
                                  };

                                  if (leftChildIdx < nodes.length) {
                                    const child = nodes[leftChildIdx];
                                    const style = getEdgeStyle(child.nodeId);
                                    lines.push(
                                      <line
                                        key={`l-${node.nodeId}-${child.nodeId}`}
                                        x1={`${node.x}%`}
                                        y1={node.y}
                                        x2={`${child.x}%`}
                                        y2={child.y}
                                        stroke={style.stroke}
                                        strokeWidth={style.strokeWidth}
                                      />
                                    );
                                  }
                                  if (rightChildIdx < nodes.length) {
                                    const child = nodes[rightChildIdx];
                                    const style = getEdgeStyle(child.nodeId);
                                    lines.push(
                                      <line
                                        key={`r-${node.nodeId}-${child.nodeId}`}
                                        x1={`${node.x}%`}
                                        y1={node.y}
                                        x2={`${child.x}%`}
                                        y2={child.y}
                                        stroke={style.stroke}
                                        strokeWidth={style.strokeWidth}
                                      />
                                    );
                                  }
                                  return lines;
                                })}
                              </svg>

                              {[...nodes]
                                .sort((a, b) => a.nodeId.localeCompare(b.nodeId))
                                .map(node => (
                                  <div
                                    key={node.nodeId}
                                    style={{
                                      left: `${node.x}%`,
                                      top: `${node.y}px`,
                                      transform: `translate(-50%, -50%) scale(${node.isHighlighted ? 1.12 : 1})`,
                                    }}
                                    className={clsx(
                                      'absolute rounded-full flex flex-col items-center justify-center border-2 shadow-sm select-none z-10 transition-all duration-300 ease-in-out',
                                      isEdgeHeap ? (maxLevel >= 4 ? 'w-10 h-8 px-1' : 'w-11 h-9 px-1') : 'w-9 h-9',
                                      node.bgClass,
                                      node.borderClass,
                                      node.textClass
                                    )}
                                  >
                                    <span className={clsx('font-extrabold leading-none', isEdgeHeap ? 'text-[9.5px]' : 'text-[11px]')}>
                                      {node.label || node.nodeId}
                                    </span>
                                    <span className={clsx('text-[9px] font-mono font-bold leading-none mt-0.5', node.distTextClass)}>
                                      {node.distance === Infinity ? '∞' : node.distance}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Compact Heap Array Representation */}
                            <div
                              className={clsx(
                                'px-2.5 py-1.5 border-t flex items-center gap-1.5 overflow-x-auto shrink-0',
                                isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900/60 border-slate-700/70'
                              )}
                            >
                              <span
                                className={clsx(
                                  'text-[10px] font-mono uppercase tracking-wider shrink-0 mr-0.5',
                                  isLight ? 'text-slate-600 font-bold' : 'text-slate-500'
                                )}
                              >
                                Array-Representation:
                              </span>
                              {nodes.map(node => (
                                <div
                                  key={`arr-${node.nodeId}`}
                                  className={clsx(
                                    'flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-mono shrink-0 transition-colors duration-200',
                                    node.bgClass,
                                    node.borderClass,
                                    node.textClass
                                  )}
                                >
                                  <span className="font-extrabold">{node.label || node.nodeId}</span>
                                  <span className={clsx('text-[10px]', node.distTextClass)}>
                                    ({node.distance === Infinity ? '∞' : node.distance})
                                  </span>
                                </div>
                              ))}
                            </div>
                          </>
                        );
                      })()
                    )}
                  </div>
                ) : (
                <div 
                  ref={listRef}
                  className={`p-2 overflow-auto flex-1 gap-1 flex flex-col`}
                >
                  <AnimatePresence initial={false}>
                    {/* DFS Stack View */}
                    {algorithm === AlgorithmType.DFS && (
                      step.stack.length === 0 ? <div className="text-slate-600 text-center text-xs py-4 italic">Empty</div> :
                      [...step.stack].reverse().map((nodeId, idx) => (
                        <motion.div
                          key={`${nodeId}-${step.stack.length - 1 - idx}`}
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          className={isLight ? "bg-purple-100 border-l-4 border-purple-600 px-3 py-2 rounded text-sm text-purple-950 font-bold font-mono shrink-0 shadow-sm" : "bg-purple-900/30 border-l-2 border-purple-500 px-3 py-2 rounded text-sm text-purple-200 font-mono shrink-0"}
                        >
                          {dfsMode === 'TOPOLOGICAL_SORT' ? `VISIT(${nodeId})` : `DFS-VISIT(${nodeId})`}
                        </motion.div>
                      ))
                    )}

                    {/* Kruskal MST View */}
                    {algorithm === AlgorithmType.KRUSKAL && (
                      step.mstEdges.length === 0 ? <div className="text-slate-600 text-center text-xs py-4 italic">Empty</div> :
                      step.mstEdges.map((edge, idx) => (
                        <motion.div
                          key={`${edge.source}-${edge.target}-${idx}`}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          className={isLight ? "flex items-center justify-between bg-amber-100 border-2 border-amber-500 px-3 py-2 rounded text-sm text-amber-950 font-bold font-mono shrink-0 shadow-sm" : "flex items-center justify-between bg-amber-900/30 border border-amber-700/50 px-3 py-2 rounded text-sm text-amber-200 font-mono shrink-0"}
                        >
                          <span>&#123;{edge.source}, {edge.target}&#125;</span>
                        </motion.div>
                      ))
                    )}

                    {/* BFS Queue View */}
                    {algorithm === AlgorithmType.BFS && (
                      step.queue.length === 0 ? <div className="text-slate-600 text-center text-xs py-4 italic">Empty</div> :
                      step.queue.map((item, idx) => (
                        <motion.div
                          key={`${item.nodeId}-${item.distance}-${idx}`} 
                          layout
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          className={isLight ? "flex justify-between items-center bg-slate-100 border border-slate-300 px-3 py-2 rounded text-sm shrink-0 shadow-sm" : "flex justify-between items-center bg-slate-700/50 px-3 py-2 rounded text-sm shrink-0"}
                        >
                          <span className={isLight ? "font-extrabold text-slate-900" : "font-bold text-slate-200"}>{item.nodeId}</span>
                          <span className={isLight ? "bg-blue-100 border border-blue-400 text-blue-950 px-2 py-0.5 rounded text-xs font-mono font-bold" : "bg-slate-900 text-slate-400 px-2 py-0.5 rounded text-xs font-mono"}>
                              {item.distance === Infinity ? '∞' : item.distance}
                          </span>
                        </motion.div>
                      ))
                    )}
                  </AnimatePresence>
                </div>
                )}
              </div>
             
             {/* PANEL 2 (New for Kruskal): Sorted Edges */}
             {isKruskal && (
                 <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden">
                     <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-blue-400 uppercase tracking-wider">
                         Sorted Edges
                     </div>
                     <div ref={sortedListRef} className="p-2 overflow-auto flex-1 relative">
                         {kruskalSortedEdges.map((edge, idx) => {
                             const isActive = step.activeEdge?.source === edge.source && step.activeEdge?.target === edge.target;
                             
                             const isInMST = step.mstEdges.some(e => 
                                 (e.source === edge.source && e.target === edge.target) || 
                                 (e.source === edge.target && e.target === edge.source)
                             );

                             return (
                                 <div 
                                     key={`${edge.source}-${edge.target}-${idx}`} 
                                     ref={isActive ? activeSortedEdgeRef : null}
                                     className={`flex justify-between items-center px-3 py-2 mb-1 rounded text-xs font-mono transition-colors border ${
                                         isActive 
                                             ? 'bg-blue-600/30 border-blue-500 text-white' 
                                             : (isInMST 
                                                 ? 'bg-amber-900/20 border-amber-700/40 text-amber-300' 
                                                 : 'bg-slate-700/20 border-transparent text-slate-500')
                                     }`}
                                 >
                                     <span>&#123;{edge.source}, {edge.target}&#125;</span>
                                     <span className="font-bold">{edge.weight}</span>
                                 </div>
                             );
                         })}
                     </div>
                 </div>
             )}

             {/* PANEL 3: Processed/Visited / Level Sets / Set S / Components (hidden for Kruskal Detailed since UF visualizer replaces it) */}
             {!(isKruskal && kruskalMode === 'DETAILED') && (
             <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden">
               <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-green-500 uppercase tracking-wider">
                 {getRightPanelTitle()}
               </div>
               <div ref={rightPanelRef} className="p-2 overflow-auto flex-1 relative">
                 {/* ... (Existing logic for BFS/Kruskal/Standard panels) ... */}
                 {algorithm === AlgorithmType.BFS ? (
                   <div className="space-y-2">
                     {Object.keys(levelSets).sort((a,b) => Number(a)-Number(b)).map((distStr) => {
                       const dist = Number(distStr);
                       return (
                         <div key={dist} className="flex items-center gap-2">
                           <span className={isLight ? "text-xs font-mono text-slate-700 font-bold w-14" : "text-xs font-mono text-slate-500 w-12"}>Dist {dist}:</span>
                           <div className="flex gap-1">
                             {levelSets[dist].sort().map(node => (
                               <span key={node} className={isLight ? "flex items-center justify-center w-7 h-7 bg-emerald-100 border-2 border-emerald-600 text-emerald-950 rounded text-xs font-extrabold shadow-sm" : "flex items-center justify-center w-6 h-6 bg-green-900/30 border border-green-700 text-green-300 rounded text-xs font-bold"}>
                                 {node}
                               </span>
                             ))}
                           </div>
                         </div>
                       )
                     })}
                   </div>
                 ) : algorithm === AlgorithmType.KRUSKAL ? (
                     // KRUSKAL
                     <div className="space-y-2">
                         {Object.values(componentSets).map((set, i) => (
                             <div key={i} className={clsx("flex items-center gap-2 flex-wrap p-2 rounded-lg border", isLight ? "bg-slate-100 border-slate-300" : "bg-slate-700/30 border-slate-700/50")}>
                                 <span className={clsx("text-xs font-bold mr-1", isLight ? "text-slate-700" : "text-slate-500")}>{`Set ${i+1}:`}</span>
                                 {set.sort().map(node => (
                                     <span key={node} className={isLight ? "flex items-center justify-center w-7 h-7 bg-indigo-100 border-2 border-indigo-500 text-indigo-950 rounded text-xs font-extrabold shadow-sm" : "flex items-center justify-center w-6 h-6 bg-indigo-900/40 border border-indigo-500/50 text-indigo-300 rounded text-xs font-bold"}>
                                         {node}
                                     </span>
                                 ))}
                             </div>
                         ))}
                     </div>
                 ) : (
                   // Standard Visited Set View
                   <div className="flex flex-wrap content-start gap-2">
                       {step.processedSet.map((id) => (
                         <span key={id} className={isLight ? "flex items-center justify-center w-8 h-8 bg-emerald-100 border-2 border-emerald-600 text-emerald-950 rounded-full text-sm font-extrabold shadow-sm" : "flex items-center justify-center w-8 h-8 bg-green-900/30 border border-green-700 text-green-300 rounded-full text-sm font-bold"}>
                             {id}
                         </span>
                       ))}
                   </div>
                 )}
               </div>
             </div>
             )}
           </>
         )}
      </>
    )}
      </div>

      {/* --- UNION-FIND VISUALIZER (KRUSKAL DETAILED Only) --- */}
      {isKruskal && kruskalMode === 'DETAILED' && (
          <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden w-full min-h-[280px]">
              <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-purple-400 uppercase tracking-wider">
                  {kruskalUFType === 'TREES'
                    ? 'Union-Find Structure: Trees (Forest)'
                    : 'Union-Find Structure: Array S[·] & Doubly Linked Lists'}
              </div>
              <div className="flex-1 relative bg-slate-900/30">
                  {kruskalUFType === 'TREES' ? (
                      <UnionFindForestVisualizer step={step} />
                  ) : (
                      <UnionFindArrayListsVisualizer step={step} />
                  )}
              </div>
          </div>
      )}

      {/* --- TOPOLOGICAL SORTING PANEL (DFS TOPOLOGICAL SORT Only) --- */}
      {algorithm === AlgorithmType.DFS && dfsMode === 'TOPOLOGICAL_SORT' && (
          <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden w-full">
              <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-amber-500 uppercase tracking-wider">
                  Topological Sorting
              </div>
              <div className="p-4 overflow-auto flex-1 font-mono text-sm">
                  {step.topologicalOrder && step.topologicalOrder.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-2">
                          <AnimatePresence initial={false}>
                              {step.topologicalOrder.map((node, i) => {
                                  const isNewest = i === 0 && step.lineNumber === 10 && step.currentNodeId === node;
                                  return (
                                      <motion.div
                                          key={node}
                                          layout
                                          initial={{ opacity: 0, scale: 0.8, x: -12 }}
                                          animate={{ opacity: 1, scale: 1, x: 0 }}
                                          className="flex items-center gap-2"
                                      >
                                          <span
                                              className={clsx(
                                                  "flex items-center justify-center w-8 h-8 rounded-lg text-sm font-bold transition-colors",
                                                  isNewest
                                                      ? (isLight
                                                          ? "bg-amber-100 border-2 border-amber-500 text-amber-950 font-extrabold shadow-sm ring-2 ring-amber-400/50"
                                                          : "bg-amber-500/20 border-2 border-amber-400 text-amber-200 shadow-sm")
                                                      : (isLight
                                                          ? "bg-indigo-100 border-2 border-indigo-500 text-indigo-950 font-extrabold shadow-sm"
                                                          : "bg-indigo-900/40 border border-indigo-500/50 text-indigo-200")
                                              )}
                                          >
                                              {node}
                                          </span>
                                          {i < step.topologicalOrder!.length - 1 && (
                                              <span className={isLight ? "text-slate-500 font-bold" : "text-slate-600"}>→</span>
                                          )}
                                      </motion.div>
                                  );
                              })}
                          </AnimatePresence>
                      </div>
                  ) : (
                      <div className="text-slate-500 italic text-xs py-1">Empty list</div>
                  )}
              </div>
          </div>
      )}

      {/* --- MST EDGES PANEL (PRIM Only) --- */}
      {algorithm === AlgorithmType.PRIM && (
          <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden w-full">
              <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-amber-500 uppercase tracking-wider">
                  MST Edges (F)
              </div>
              <div className="p-3 overflow-auto flex-1 font-mono text-sm">
                  {step.mstEdges && step.mstEdges.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-2">
                          {step.mstEdges.map((edge, idx) => (
                              <div
                                  key={`${edge.source}-${edge.target}-${idx}`}
                                  className={isLight ? "flex items-center gap-2 bg-amber-100 border-2 border-amber-500 px-3 py-1 rounded-lg text-amber-950 font-extrabold shadow-sm text-xs" : "flex items-center gap-2 bg-amber-900/30 border border-amber-700/50 px-3 py-1 rounded text-amber-200 text-xs"}
                              >
                                  <span>&#123;{edge.source}, {edge.target}&#125;</span>
                              </div>
                          ))}
                      </div>
                  ) : (
                      <div className="text-slate-500 italic text-xs">F = ∅</div>
                  )}
              </div>
          </div>
      )}

      {/* --- MIDDLE SECTION: SEARCH TREE / SPANNING TREE (DFS/BFS/DIJKSTRA/BELLMAN-FORD/PRIM Only) --- */}
      {((algorithm === AlgorithmType.DFS && dfsMode !== 'TOPOLOGICAL_SORT') || algorithm === AlgorithmType.BFS || algorithm === AlgorithmType.DIJKSTRA || algorithm === AlgorithmType.BELLMAN_FORD || algorithm === AlgorithmType.PRIM) && (
          <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden h-auto min-h-[300px]">
              <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-sky-400 uppercase tracking-wider">
                  {algorithm === AlgorithmType.PRIM ? 'Spanning Tree' : (algorithm === AlgorithmType.DIJKSTRA || algorithm === AlgorithmType.BELLMAN_FORD ? 'Shortest Path Tree' : 'Search Tree')}
              </div>
              <div className="flex-1 relative bg-slate-900/30">
                  <SearchTreeVisualizer step={step} algorithm={algorithm} />
              </div>
          </div>
      )}

      {/* --- BOTTOM SECTION: TABLE (Hidden for Prim, Kruskal, and select A&W algorithms) --- */}
      {!(algorithm === AlgorithmType.DFS && dfsMode === 'TOPOLOGICAL_SORT') && algorithm !== AlgorithmType.PRIM && algorithm !== AlgorithmType.KRUSKAL && algorithm !== AlgorithmType.EULER && algorithm !== AlgorithmType.EULER_AD && algorithm !== AlgorithmType.GREEDY_MATCHING && algorithm !== AlgorithmType.HOPCROFT_KARP && algorithm !== AlgorithmType.GREEDY_COLORING && algorithm !== AlgorithmType.SMALLEST_LAST_COLORING && algorithm !== AlgorithmType.FORD_FULKERSON && algorithm !== AlgorithmType.LONG_PATH && algorithm !== AlgorithmType.HAMILTON_PATH && algorithm !== AlgorithmType.TARJAN && algorithm !== AlgorithmType.SMALLEST_ENCLOSING_DISK && algorithm !== AlgorithmType.JARVIS_WRAP && algorithm !== AlgorithmType.LOCAL_REPAIR && algorithm !== AlgorithmType.MINIMUM_EDGE_CUT && algorithm !== AlgorithmType.FINDING_DUPLICATES_HASH && algorithm !== AlgorithmType.BLOOM_FILTER && algorithm !== AlgorithmType.FINDING_DUPLICATES_FLOYD && algorithm !== AlgorithmType.METRIC_TSP && algorithm !== AlgorithmType.METRIC_TSP_15 && (
        <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden h-[26rem]">
          <div className="px-3 py-2 bg-slate-900 border-b border-slate-700 text-xs font-bold text-slate-300 uppercase tracking-wider">
              Tracking Table
          </div>
          <div className="overflow-auto flex-1">
            <table className="w-full text-sm text-left text-slate-400">
              <thead className={clsx("text-xs uppercase sticky top-0 backdrop-blur-sm", isLight ? "bg-slate-100 text-slate-900 font-extrabold border-b-2 border-slate-300" : "bg-slate-900/50 text-slate-500")}>
                <tr>
                  <th className="px-4 py-2">Node</th>
                  <th className={`px-4 py-2 ${(algorithm === AlgorithmType.DIJKSTRA || algorithm === AlgorithmType.BELLMAN_FORD) ? 'normal-case' : ''}`}>
                    {algorithm === AlgorithmType.DFS ? 'Pre / Post' : (algorithm === AlgorithmType.BFS ? 'Distance' : (algorithm === AlgorithmType.BELLMAN_FORD ? 'T[v]' : 'd[v]'))}
                  </th>
                  {algorithm === AlgorithmType.BFS && (
                    <th className="px-4 py-2">Enter / Leave</th>
                  )}
                  <th className={`px-4 py-2 ${(algorithm === AlgorithmType.DIJKSTRA || algorithm === AlgorithmType.BELLMAN_FORD) ? 'normal-case' : ''}`}>
                      {algorithm === AlgorithmType.DIJKSTRA || algorithm === AlgorithmType.BELLMAN_FORD ? 'p[v]' : 'Parent'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {Object.keys(step.distances).sort().map((nodeId) => {
                  const dist = step.distances[nodeId];
                  const parent = step.parents[nodeId];
                  const isUpdated = nodeId === step.currentNeighborId || nodeId === step.currentNodeId;
                  
                  let valueDisplay: React.ReactNode = dist === Infinity ? <InfinityIcon size={14} /> : dist;
                  if (algorithm === AlgorithmType.DFS) {
                    const d = step.discoveryTimes[nodeId];
                    const f = step.finishTimes[nodeId];
                    valueDisplay = (
                      <span className="font-mono">
                        {d || '-'} / {f || '-'}
                      </span>
                    );
                  }
                  return (
                    <tr key={nodeId} className={isUpdated ? (isLight ? "bg-blue-100 border-l-4 border-blue-600 font-semibold" : "bg-blue-900/20 transition-colors") : (isLight ? "border-b border-slate-200" : "border-b border-slate-700/50")}>
                      <td className={clsx("px-4 py-2 font-bold", isLight ? "text-slate-950 font-extrabold" : "text-slate-200")}>{nodeId}</td>
                      <td className="px-4 py-2 font-mono">
                        {valueDisplay}
                      </td>
                      {algorithm === AlgorithmType.BFS && (
                        <td className="px-4 py-2 font-mono">
                           {step.discoveryTimes[nodeId] || '-'}/{step.finishTimes[nodeId] || '-'}
                        </td>
                      )}
                      <td className="px-4 py-2 font-mono text-slate-500">
                        {parent || <span className="text-slate-700">null</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      
    </div>
  );
};

export default DataPanel;
