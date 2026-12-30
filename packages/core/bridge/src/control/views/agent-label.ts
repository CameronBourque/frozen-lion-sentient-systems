// Agent label: docs/design/core/bridge-window/control/views.md#agent-label

export interface NamedPlayer {
	player: number;
	playerName?: string | undefined;
}

export function agentLabel({ player, playerName }: NamedPlayer): string {
	return playerName ?? `Player ${player}`;
}
