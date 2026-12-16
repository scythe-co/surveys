import { type ComponentChildren, createContext } from "preact";
import { type Dispatch, type StateUpdater, useContext, useEffect, useState } from "preact/hooks";

interface Memory {
  store: Map<string, unknown>;
  scope: string;
}

const Memory = createContext<Memory | undefined>(undefined);

export function Remember({ store, scope, children }: Memory & { children: ComponentChildren }) {
  return <Memory.Provider value={{ store, scope }}>{children}</Memory.Provider>;
}

export function useRemembered<State>(
  name: string,
  initial: State,
): [State, Dispatch<StateUpdater<State>>] {
  const memory = useContext(Memory);
  const key = `${memory?.scope ?? ""}/${name}`;
  const [state, setState] = useState<State>(() =>
    memory?.store.has(key) ? (memory.store.get(key) as State) : initial,
  );
  useEffect(() => {
    memory?.store.set(key, state);
  }, [memory, key, state]);
  return [state, setState];
}
