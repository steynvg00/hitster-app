/**
 * Familie-editie · de kaart (graph.json) en welke zetten een team kan doen.
 *
 * Puur en zonder I/O: dezelfde functies draaien in de console (wat tonen we)
 * en op de server (wat staan we toe). Relatieve imports, zodat de
 * bots:verify-scripts dit met tsx kunnen laden.
 */
import graphData from './graph.json';
import {
	FAMILIE_CONFIG,
	CONNECTION_TYPES,
	type ConnectionType,
	type FamilieConfig
} from './config.ts';

export type NodeKind = 'dorp' | 'top';
export type GraphNode = { id: string; label: string; kind: NodeKind };
export type GraphEdge = {
	id: string;
	from: string;
	to: string;
	type: ConnectionType;
	oneWay?: boolean;
};
export type Graph = { nodes: GraphNode[]; edges: GraphEdge[] };

export const GRAPH: Graph = {
	nodes: graphData.nodes as GraphNode[],
	edges: graphData.edges as GraphEdge[]
};

const LABELS = new Map(GRAPH.nodes.map((n) => [n.id, n.label]));
export function nodeLabel(id: string, graph: Graph = GRAPH): string {
	if (graph === GRAPH) return LABELS.get(id) ?? id;
	return graph.nodes.find((n) => n.id === id)?.label ?? id;
}

export const CONNECTION_LABEL: Record<ConnectionType, string> = {
	lift: 'Lift',
	bus: 'Bus',
	piste: 'Piste'
};

/** Eén mogelijke verplaatsing vanaf een positie. */
export type MoveOption = {
	edgeId: string;
	to: string;
	toLabel: string;
	type: ConnectionType;
	cost: number;
	affordable: boolean;
	/** Munten tekort (0 als betaalbaar). */
	short: number;
};

export function costOf(type: ConnectionType, config: FamilieConfig = FAMILIE_CONFIG): number {
	return config.kosten[type];
}

/** Waar kom je via deze verbinding vanaf `from`? null = niet vanaf hier. */
export function destination(edge: GraphEdge, from: string): string | null {
	if (edge.from === from) return edge.to;
	if (!edge.oneWay && edge.to === from) return edge.from;
	return null;
}

/** Alle verbindingen vanaf `position`, met kosten en of het team ze kan betalen. */
export function movesFrom(
	position: string,
	coins: number,
	graph: Graph = GRAPH,
	config: FamilieConfig = FAMILIE_CONFIG
): MoveOption[] {
	const out: MoveOption[] = [];
	for (const edge of graph.edges) {
		const to = destination(edge, position);
		if (to === null) continue;
		const cost = costOf(edge.type, config);
		out.push({
			edgeId: edge.id,
			to,
			toLabel: nodeLabel(to, graph),
			type: edge.type,
			cost,
			affordable: coins >= cost,
			short: Math.max(0, cost - coins)
		});
	}
	// goedkoopste eerst, dan op naam
	return out.sort((a, b) => a.cost - b.cost || a.toLabel.localeCompare(b.toLabel, 'nl'));
}

/** Kan het team vanaf hier geen enkele zet betalen? (en zijn er wel zetten) */
export function mustEarn(moves: MoveOption[]): boolean {
	return moves.length > 0 && moves.every((m) => !m.affordable);
}

/** Zoek de verbinding die de console gekozen heeft, vanaf de huidige positie. */
export function resolveMove(
	position: string,
	edgeId: string,
	graph: Graph = GRAPH,
	config: FamilieConfig = FAMILIE_CONFIG
): { to: string; type: ConnectionType; cost: number } | null {
	const edge = graph.edges.find((e) => e.id === edgeId);
	if (!edge) return null;
	const to = destination(edge, position);
	if (to === null) return null;
	return { to, type: edge.type, cost: costOf(edge.type, config) };
}

/**
 * Structurele controle van de kaart. Lege lijst = in orde.
 * Gebruikt door bots:verify-familie-beurten; handig na het aanpassen van graph.json.
 */
export function validateGraph(
	graph: Graph = GRAPH,
	config: FamilieConfig = FAMILIE_CONFIG
): string[] {
	const problems: string[] = [];
	const ids = new Set(graph.nodes.map((n) => n.id));
	if (ids.size !== graph.nodes.length) problems.push('dubbele knooppunt-id');
	if (!ids.has(config.startNode)) problems.push(`startNode '${config.startNode}' bestaat niet`);
	const edgeIds = new Set<string>();
	for (const e of graph.edges) {
		if (edgeIds.has(e.id)) problems.push(`dubbele verbinding-id '${e.id}'`);
		edgeIds.add(e.id);
		if (!ids.has(e.from)) problems.push(`${e.id}: from '${e.from}' bestaat niet`);
		if (!ids.has(e.to)) problems.push(`${e.id}: to '${e.to}' bestaat niet`);
		if (!CONNECTION_TYPES.includes(e.type)) problems.push(`${e.id}: onbekend type '${e.type}'`);
		if (e.from === e.to) problems.push(`${e.id}: lus naar zichzelf`);
	}
	// elk knooppunt bereikbaar vanaf de start, en nergens vast (minstens één uitgang)
	const seen = new Set<string>([config.startNode]);
	const queue: string[] = [config.startNode];
	while (queue.length) {
		const at = queue.shift()!;
		for (const e of graph.edges) {
			const to = destination(e, at);
			if (to && !seen.has(to)) {
				seen.add(to);
				queue.push(to);
			}
		}
	}
	for (const n of graph.nodes) {
		if (!seen.has(n.id)) problems.push(`'${n.id}' is niet bereikbaar vanaf ${config.startNode}`);
		if (!graph.edges.some((e) => destination(e, n.id) !== null))
			problems.push(`'${n.id}' heeft geen uitgaande verbinding`);
	}
	return problems;
}
