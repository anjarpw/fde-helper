import { create } from "zustand";

interface NavStore {
  /** The last FDE page that was open (a case, its alternatives, or the list). */
  fdePath: string;
  setFdePath: (path: string) => void;
}

/** Lives for the whole session, so leaving /fde and coming back reopens the case. */
export const useNavStore = create<NavStore>((set) => ({
  fdePath: "/fde",
  setFdePath: (fdePath) => set({ fdePath }),
}));
