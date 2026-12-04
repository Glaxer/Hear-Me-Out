<script lang="ts">
	let { size = 28 }: { size?: number } = $props();
</script>

<!-- A speech bubble ("hear me out") holding three tier rows -->
<svg
	class="logo-mark"
	viewBox="0 0 32 32"
	width={size}
	height={size}
	aria-hidden="true"
>
	<path
		d="M8 2h16a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H14l-7 6v-6.3A6 6 0 0 1 2 18V8a6 6 0 0 1 6-6z"
		fill="#ff8a4c"
	/>
	<rect x="7" y="7" width="18" height="3.6" rx="1.8" fill="#1d0e05" />
	<rect x="7" y="12.2" width="13" height="3.6" rx="1.8" fill="#1d0e05" />
	<rect x="7" y="17.4" width="8" height="3.6" rx="1.8" fill="#1d0e05" />
</svg>
