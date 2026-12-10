<script lang="ts">
	import Avatar from "./Avatar.svelte";
	import {
		activeToday,
		suspendedUntil,
		when,
		type AdminUserRow
	} from "$lib/admin";
	import { adminFilters } from "$lib/adminFilters.svelte";

	let {
		users,
		selectedId = null
	}: { users: AdminUserRow[]; selectedId?: string | null } = $props();

	const WEEK = 7 * 86_400_000;
	const shown = $derived.by(() => {
		const q = adminFilters.query.trim().toLowerCase();
		const now = Date.now();
		return users.filter((u) => {
			if (
				q &&
				!u.username.toLowerCase().includes(q) &&
				!(u.email ?? "").toLowerCase().includes(q)
			)
				return false;
			if (adminFilters.show === "suspended") return !!u.banned_until;
			if (adminFilters.show === "flagged") return !!u.flagged;
			if (adminFilters.show === "duplicates") return !!u.duplicates;
			if (adminFilters.show === "week")
				return (
					!!u.last_active_at &&
					now - new Date(u.last_active_at).getTime() < WEEK
				);
			return true;
		});
	});
</script>

<ul class="users">
	{#each shown as u (u.id)}
		<li>
			<a
				href="/admin/users/{u.id}"
				class="user"
				aria-current={u.id === selectedId ? "page" : undefined}
			>
				<Avatar name={u.username} path={u.avatar_path} size={34} />
				<span class="who">
					<span class="name-row">
						<strong class="name">{u.username}</strong>
						{#if u.banned_until}<span class="tag tag-bad"
								>{suspendedUntil(u.banned_until)}</span
							>{:else if u.is_admin}<span class="tag">Admin</span
							>{/if}{#if u.flagged}<span class="tag tag-bad">Flagged name</span
							>{/if}{#if u.duplicates}<span class="tag">Duplicates</span>{/if}
					</span>
					<span class="seen muted">
						<span
							class="dot"
							class:on={activeToday(u.last_active_at)}
							aria-hidden="true"
						></span>{when(u.last_active_at)}
					</span>
				</span>
			</a>
		</li>
	{:else}
		<li class="none muted">No users match.</li>
	{/each}
</ul>

<style>
	.users {
		list-style: none;
		margin: 0;
		padding: 6px;
		display: grid;
		gap: 2px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.user {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 12px;
		border-radius: var(--radius-small);
		color: inherit;
		text-decoration: none;
	}
	@media (hover: hover) {
		.user:hover {
			background: var(--surface-2);
		}
	}
	.user[aria-current="page"] {
		background: #2c2d34;
		box-shadow: inset 3px 0 0 var(--accent);
	}
	.who {
		flex: 1;
		min-width: 0;
		display: grid;
	}
	.name-row {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.seen {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 0.8125rem;
	}
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--surface-3);
		flex: none;
	}
	.dot.on {
		background: var(--success);
	}
	.tag {
		flex: none;
		padding: 1px 8px;
		border-radius: 999px;
		background: #1e2a4a;
		color: var(--info);
		font-size: 0.75rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.tag-bad {
		background: rgb(255 138 138 / 0.14);
		color: var(--danger);
	}
	.none {
		padding: 16px 12px;
	}
</style>
