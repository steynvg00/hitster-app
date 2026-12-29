<script lang="ts">
	let { deel }: { deel: number } = $props();
</script>

<span class="balk"><i style:width="{Math.max(0, Math.min(1, deel || 0)) * 100}%"></i></span>

<style>
	.balk {
		display: block;
		height: 8px;
		border-radius: 0 4px 4px 0;
		background: rgba(229, 242, 255, 0.08);
	}
	i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--acc);
		transition: width 0.5s var(--ease-con);
	}
</style>
