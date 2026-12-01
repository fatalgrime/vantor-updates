"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

type NameUpdate = { accountId: string; name: string; version: number };
const PreferredNames = createContext<{
  names: Record<string, NameUpdate>;
  publish: (update: NameUpdate) => void;
}>({ names: {}, publish: () => {} });

export function PreferredNamesProvider({ children }: { children: ReactNode }) {
  const [names, setNames] = useState<Record<string, NameUpdate>>({});
  const channel = useRef<BroadcastChannel | null>(null);
  function receive(update: NameUpdate) {
    setNames((current) =>
      (current[update.accountId]?.version ?? -1) > update.version
        ? current
        : { ...current, [update.accountId]: update },
    );
  }
  useEffect(() => {
    try {
      const listener = new BroadcastChannel("vantor-preferred-name");
      channel.current = listener;
      listener.onmessage = ({ data }: MessageEvent<NameUpdate>) => {
        if (
          typeof data?.accountId === "string" &&
          typeof data.name === "string" &&
          Number.isFinite(data.version)
        )
          receive(data);
      };
      return () => {
        channel.current = null;
        listener.close();
      };
    } catch {
      // Name updates still reach other views in this tab.
    }
  }, []);
  return (
    <PreferredNames.Provider
      value={{
        names,
        publish(update) {
          receive(update);
          channel.current?.postMessage(update);
        },
      }}
    >
      {children}
    </PreferredNames.Provider>
  );
}

export const usePreferredNames = () => useContext(PreferredNames);
