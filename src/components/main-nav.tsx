"use client";

import Link from "next/link";
import { Suspense, useEffect } from "react";
import { useNavStore } from "@/store/nav-store";
import { usePathname } from "next/navigation";

const SECTIONS = [
  {
    href: "/fde",
    label: "FDE Helper",
    isCurrent: (path: string) => path === "/" || path.startsWith("/fde"),
  },
  {
    href: "/cases",
    label: "Cases",
    isCurrent: (path: string) => path.startsWith("/cases"),
  },
];

const base =
  "shrink-0 rounded-md px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";
const current =
  "border-2 border-blue-600 bg-blue-100 text-blue-950 dark:border-blue-400 dark:bg-blue-950 dark:text-blue-50";
const other =
  "border border-zinc-300 bg-white hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:bg-zinc-800";

/** The path is only known at runtime, so read it inside a Suspense boundary. */
function CurrentMainNav() {
  const path = usePathname();
  const setFdePath = useNavStore((state) => state.setFdePath);
  useEffect(() => {
    if (path.startsWith("/fde")) setFdePath(path);
  }, [path, setFdePath]);
  return <NavButtons path={path} />;
}

/** The app's two sections, as buttons, the one you are in filled. */
export function MainNav() {
  return (
    // Until the path is known, both buttons show, with none highlighted.
    <Suspense fallback={<NavButtons path="" />}>
      <CurrentMainNav />
    </Suspense>
  );
}

function NavButtons({ path }: { path: string }) {
  const fdePath = useNavStore((state) => state.fdePath);
  return (
    <nav aria-label="Main" className="flex items-center gap-2">
      {SECTIONS.map((section) => {
        const isCurrent = section.isCurrent(path);
        return (
          <Link
            key={section.href}
            // Away from FDE, go back to the case that was open; on it, go to the list.
            href={
              section.href === "/fde" && !isCurrent ? fdePath : section.href
            }
            aria-current={isCurrent ? "page" : undefined}
            className={`${base} ${isCurrent ? current : other}`}
          >
            {section.label}
          </Link>
        );
      })}
    </nav>
  );
}
