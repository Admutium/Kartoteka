import { useEffect, useState } from "react";

type Runtime = {
  WindowIsMaximised(): Promise<boolean>;
  WindowToggleMaximise(): void;
  WindowMinimise(): void;
  Quit(): void;
};
const win = (window as unknown as { runtime?: Runtime }).runtime;
export default function WindowBar() {
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (!win) return;
    let alive = true;
    let timer = 0;
    function sync() {
      clearTimeout(timer);
      timer = window.setTimeout(
        () =>
          win?.WindowIsMaximised().then((v) => {
            if (alive) setFull(v);
          }),
        65,
      );
    }
    sync();
    window.addEventListener("resize", sync);
    window.addEventListener("focus", sync);
    return () => {
      alive = false;
      clearTimeout(timer);
      window.removeEventListener("resize", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);
  if (!win) return null;
  const name = full ? "Восстановить" : "Развернуть";
  return (
    <div className="caption" role="group" aria-label="Управление окном">
      <div
        className="dragArea"
        onDoubleClick={() => win.WindowToggleMaximise()}
      />
      <button
        aria-label="Свернуть"
        title="Свернуть"
        onClick={() => win.WindowMinimise()}
      >
        &#xE921;
      </button>
      <button
        aria-label={name}
        title={name}
        onClick={() => win.WindowToggleMaximise()}
      >
        {full ? "\uE923" : "\uE922"}
      </button>
      <button
        aria-label="Закрыть окно"
        title="Закрыть окно"
        className="closeWindow"
        onClick={() => win.Quit()}
      >
        &#xE8BB;
      </button>
    </div>
  );
}
