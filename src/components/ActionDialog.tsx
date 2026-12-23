import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type Action = {
  title: string;
  message?: string;
  label?: string;
};

const ActionDialogContext = createContext<{
  ask: (action: Action) => Promise<boolean>;
  showing: boolean;
} | null>(null);

export function useActionDialog() {
  const dialog = useContext(ActionDialogContext);
  if (!dialog) throw Error("Action dialog is unavailable");
  return dialog;
}

export function ActionDialogProvider({ children }: { children: ReactNode }) {
  const [action, setAction] = useState<Action | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const resolveAction = useRef<((accepted: boolean) => void) | null>(null);

  function ask(next: Action) {
    if (resolveAction.current) return Promise.resolve(false);
    return new Promise<boolean>((resolve) => {
      resolveAction.current = resolve;
      setAction(next);
    });
  }

  function finish(accepted: boolean) {
    dialog.current?.close();
    const resolve = resolveAction.current;
    resolveAction.current = null;
    setAction(null);
    resolve?.(accepted);
  }

  useEffect(() => {
    const element = dialog.current;
    if (!action || !element) return;
    element.showModal();
    return () => element.close();
  }, [action]);

  useEffect(() => () => {
    resolveAction.current?.(false);
    resolveAction.current = null;
  }, []);

  return (
    <ActionDialogContext.Provider value={{ ask, showing: action !== null }}>
      {children}
      {action && (
        <dialog
          ref={dialog}
          className="shade studioOverlay actionOverlay"
          aria-labelledby="action-dialog-title"
          aria-describedby={action.message ? "action-dialog-message" : undefined}
          onCancel={(event) => { event.preventDefault(); finish(false); }}
          onClick={(event) => { if (event.target === event.currentTarget) finish(false); }}
        >
          <article className="dialog studioSheet">
            <h2 id="action-dialog-title">{action.title}</h2>
            {action.message && <p id="action-dialog-message">{action.message}</p>}
            <div className="row">
              {action.label && <button type="button" autoFocus onClick={() => finish(false)}>Cancel</button>}
              <button type="button" className="primary" autoFocus={!action.label} onClick={() => finish(true)}>
                {action.label ?? "OK"}
              </button>
            </div>
          </article>
        </dialog>
      )}
    </ActionDialogContext.Provider>
  );
}
