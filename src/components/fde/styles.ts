export const control =
  "w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 " +
  "dark:border-zinc-700 dark:bg-zinc-900";

const button =
  "shrink-0 rounded-md px-4 py-2 text-sm font-medium focus-visible:outline-2 " +
  "focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60";

export const primaryButton = `${button} bg-blue-600 text-white hover:bg-blue-700`;

export const secondaryButton =
  `${button} border border-zinc-300 hover:bg-zinc-100 ` +
  "dark:border-zinc-700 dark:hover:bg-zinc-800";

export const muted = "text-zinc-600 dark:text-zinc-400";
export const errorText = "text-sm text-red-700 dark:text-red-400";
