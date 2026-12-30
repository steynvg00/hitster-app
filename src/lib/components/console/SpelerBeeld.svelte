<script lang="ts">
	// De foto die een speler maakte bij het meedoen; zonder foto een vaste avatar bij de naam.
	import VriendAvatar from './VriendAvatar.svelte';
	let { naam, foto }: { naam: string; foto: string | null } = $props();
</script>

<span class="beeld">
	{#if foto}<img src={foto} alt="" loading="lazy" />{:else}<VriendAvatar {naam} />{/if}
</span>

<style>
	.beeld {
		display: block;
		overflow: hidden;
		aspect-ratio: 1;
		border-radius: 50%;
	}
	.beeld :global(*) {
		display: block;
		width: 100% !important;
		height: 100% !important;
		border-radius: 50%;
		object-fit: cover;
	}
</style>
