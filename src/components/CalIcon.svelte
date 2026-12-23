<!--
  The calendar's small line icons, in one place and one weight.

  Drawn here rather than taken from a package (CLAUDE.md: no icon packages), in
  the same 24-unit box and 1.8 stroke as the tab bar's. They always sit beside a
  word, so they are hidden from screen readers.
-->
<script lang="ts" module>
  export type CalIconName =
    | 'bell' | 'ask' | 'repeat' | 'place' | 'note' | 'share' | 'copy' | 'edit' | 'bin'
    | 'search' | 'close' | 'chevron' | 'plus'

  const PATHS: Record<CalIconName, string> = {
    bell: 'M6 10a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 20a2.2 2.2 0 0 0 4 0',
    ask: 'M4 5h16v11H10l-5 4v-4H4zM9 10.5l2 2 4-4',
    repeat: 'M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3',
    place: 'M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
    note: 'M5 4h14v16H5zM9 9h6M9 13h6M9 17h3',
    share: 'M12 15V3M8 7l4-4 4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
    bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M16 16l4 4',
    close: 'M6 6l12 12M18 6 6 18',
    chevron: 'M7 10l5 5 5-5',
    plus: 'M12 5v14M5 12h14',
  }
</script>

<script lang="ts">
  let { name }: { name: CalIconName } = $props()
</script>

<svg
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={PATHS[name]} />
</svg>

<style>
  svg {
    flex: none;
    width: 1.25rem;
    height: 1.25rem;
  }
</style>
