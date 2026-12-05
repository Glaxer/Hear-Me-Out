<script lang="ts">
	let { size = 28 }: { size?: number } = $props();
</script>

<svg
	class="logo-mark"
	viewBox="0 0 32 32"
	width={size}
	height={size}
	aria-hidden="true"
>
	<rect x="3" y="4" width="26" height="7" rx="2" fill="#ff7f7f" />
	<rect x="3" y="13" width="20" height="7" rx="2" fill="#ffbf7f" />
	<rect x="3" y="22" width="13" height="7" rx="2" fill="#ffdf7f" />
</svg>
