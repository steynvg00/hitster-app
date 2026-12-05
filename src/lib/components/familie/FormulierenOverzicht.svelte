<script lang="ts">
	/**
	 * Spelleider: wie heeft het formulier ingevuld. Per persoon alleen naam,
	 * team, ingevuld ja/nee en "Kopieer link". NOOIT een antwoord: de data
	 * (familie_form_overview, 0085) bevat ze niet eens, ook niet die van de
	 * spelleider zelf.
	 */
	import { Check, Copy } from 'lucide-svelte';
	import Shield from './Shield.svelte';
	import { TEAM_NAMES, type TeamSlug } from '$lib/familie/types';

	type Person = {
		name: string;
		team_slug: TeamSlug | null;
		token: string | null;
		ingevuld: boolean;
	};
	type Props = { people: Person[]; origin: string; open: boolean };
	let { people, origin, open }: Props = $props();

	const done = $derived(people.filter((p) => p.ingevuld).length);
	let copied = $state<string | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy(p: Person) {
		if (!p.token) return;
		const link = `${origin}/familie/formulier/${p.token}`;
		try {
			await navigator.clipboard.writeText(link);
		} catch {
			// Geen klembord (http, oude browser): laat de link selecteren.
			window.prompt(`Link voor ${p.name}`, link);
		}
		copied = p.name;
		clearTimeout(timer);
		timer = setTimeout(() => (copied = null), 1800);
	}
</script>

<div class="fo">
	<div class="fo__head">
		<h3 class="fo__title">Formulieren</h3>
		<span class="fo__count"><strong>{done}</strong> van {people.length} ingevuld</span>
	</div>
	<p class="fo__note">
		{open
			? 'Stuur iedereen zijn eigen link. Wat er is ingevuld, zie je hier niet, ook je eigen antwoorden niet.'
			: 'De formulieren zijn gesloten.'}
	</p>
	<ul class="fo__list">
		{#each people as p (p.name)}
			<li class="fo__row" class:fo__row--done={p.ingevuld}>
				{#if p.team_slug}
					<Shield team={p.team_slug} label={TEAM_NAMES[p.team_slug]} size={26} />
				{:else}
					<span class="fo__loose" title="Los (bij geen team)">–</span>
				{/if}
				<span class="fo__name">{p.name}</span>
				<span class="fo__state">
					{#if p.ingevuld}
						<Check size={16} strokeWidth={3.5} aria-hidden="true" /> Ingevuld
					{:else}
						Nog niet
					{/if}
				</span>
				{#if open && p.token}
					<button class="wbu-chip wbu-chip--small fo__copy" type="button" onclick={() => copy(p)}>
						{#if copied === p.name}
							<Check size={15} strokeWidth={3} aria-hidden="true" /> Gekopieerd
						{:else}
							<Copy size={15} strokeWidth={2.5} aria-hidden="true" /> Kopieer link
						{/if}
					</button>
				{/if}
			</li>
		{/each}
	</ul>
</div>

<style>
	.fo {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding-top: 10px;
		border-top: 2px solid var(--wbu-gold);
	}
	.fo__head {
		display: flex;
		align-items: baseline;
		gap: 12px;
	}
	.fo__title {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 20px;
	}
	.fo__count {
		font-weight: 800;
		color: var(--wbu-ink-2);
	}
	.fo__note {
		font-size: 14px;
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.fo__list {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
		gap: 4px 14px;
	}
	.fo__row {
		display: grid;
		grid-template-columns: 26px 1fr auto auto;
		align-items: center;
		gap: 8px;
		min-height: 40px;
		padding: 2px 6px;
		border-radius: 6px;
	}
	.fo__row:nth-child(odd) {
		background: rgba(176, 138, 62, 0.12);
	}
	.fo__loose {
		text-align: center;
		font-weight: 900;
		color: var(--wbu-ink-2);
	}
	.fo__name {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 18px;
	}
	.fo__state {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 14px;
		font-weight: 800;
		color: var(--wbu-red);
	}
	.fo__row--done .fo__state {
		color: var(--wbu-green-2);
	}
	.fo__copy {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		white-space: nowrap;
	}
</style>
