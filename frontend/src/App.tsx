import WindowBar from "./WindowBar";
import { useEffect, useRef, useState } from "react";
import {
  Moon,
  Sun,
  Files,
  Inbox,
  Building2,
  FileStack,
  Settings2,
  Search,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Plus,
  ArrowDown,
  ArrowUp,
  X,
  FolderOpen,
  Pencil,
  Check,
  Paperclip,
  Trash2,
  ChevronRight,
  ChevronDown,
  Tags,
} from "lucide-react";
import {
  api,
  base,
  blank,
  load,
  save,
  initial,
  sub,
  format,
  type Doc,
  type Mode,
  type Library,
} from "./data";
const tones = [
  ["#2074df", "#60a5ff"],
  ["#cd5908", "#ff9f4b"],
  ["#00826e", "#31d4b0"],
  ["#8446ce", "#ba8cff"],
  ["#ce3959", "#ff7992"],
  ["#9b7802", "#e9ce42"],
  ["#04849f", "#41d4ee"],
  ["#639225", "#9bd451"],
  ["#c23aae", "#f48cdd"],
  ["#795542", "#dda986"],
];
const firmKey = (s: string) =>
  s
    .toLocaleLowerCase("ru")
    .replace(/["«»“”]/g, "")
    .replace(/\s+/g, " ")
    .trim();
function colorMap(lib: Library) {
  const own = new Set(
    [...lib.own, ...lib.docs.map((d) => d.own)].map(firmKey).filter(Boolean),
  );
  const map = new Map(
    Object.entries(lib.firmColors ?? {}).filter(([name]) => own.has(name)),
  );
  const used = new Set(map.values());
  let next = 0;
  for (const k of own) {
    if (map.has(k)) continue;
    while (used.has(next)) next++;
    map.set(k, next);
    used.add(next);
  }
  return map;
}
const palette = [
  "#7964db",
  "#e89c38",
  "#2fa58c",
  "#e97478",
  "#5596e5",
  "#a47758",
];
const all = "Все документы",
  inbox = "Неразобранные";
const uniq = (l: string[]) => [...new Set(l.filter(Boolean))];
const dicts = {
  own: "Наши организации",
  org: "Контрагенты",
  kinds: "Виды документов",
  categories: "Виды договоров",
};
type Key = keyof typeof dicts;
const fd = (d: Doc) =>
  [d.date, sub(d), d.own, d.org, d.title]
    .filter(Boolean)
    .join(" — ")
    .replace(/[<>:"/\\|?*]/g, "-") + (d.ext ? "." + d.ext.toLowerCase() : "");
function Icon({ ext }: { ext: string }) {
  return (
    <span className={"paper " + ext.slice(0, 3)}>{ext.slice(0, 3) || "—"}</span>
  );
}
function ThemeButton() {
  const [dark, setDark] = useState(
    () => localStorage.getItem("kartoteka-theme") === "dark",
  );
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("kartoteka-theme", dark ? "dark" : "light");
  }, [dark]);
  const label = dark ? "Светлая тема" : "Тёмная тема";
  return (
    <button
      className="theme outline"
      title={label}
      aria-label={label}
      onClick={() => setDark(!dark)}
    >
      {dark ? <Sun /> : <Moon />}
      <span>{label}</span>
    </button>
  );
}
function App() {
  const [mode, M] = useState<Mode>(() =>
      localStorage.getItem("kartoteka-demo-enabled") === "yes"
        ? "demo"
        : "personal",
    ),
    [lib, L] = useState<Library>(() => initial("personal")),
    [ready, R] = useState(false);
  const [page, P] = useState(all),
    [dialog, B] = useState(""),
    [draft, D] = useState<Doc>(blank),
    [q, Q] = useState(""),
    [org, O] = useState(""),
    [kind, K] = useState(""),
    [year, Y] = useState(""),
    [cat, C] = useState(""),
    [own, W] = useState(""),
    [tag, T] = useState(""),
    [grid, G] = useState(false),
    [desc, S] = useState(true),
    [msg, N] = useState(""),
    [busy, H] = useState(false),
    [key, A] = useState<Key>("own"),
    [entry, E] = useState("");
  const [dragging, setDragging] = useState(false);
  const storage = lib.storage || ({ mode: "link", folder: "" } as const);
  const original = lib.docs.find((x) => x.id === draft.id);
  const shouldCopy =
    storage.mode === "copy" && !!draft.file && original?.file !== draft.file;
  const fileStem = (d: Doc) =>
    fd({ ...d, ext: "" })
      .replace(/[\r\n]+/g, " ")
      .slice(0, 145)
      .trim()
      .replace(/[. ]+$/, "");
  async function changeStorage(copy: boolean, choose = false) {
    let folder = storage.folder;
    if (copy && (!folder || choose)) {
      if (!api?.ChooseFolder) {
        N("Выбор папки доступен в приложении Windows");
        return;
      }
      try {
        folder = await api.ChooseFolder();
        if (!folder) return;
      } catch {
        N("Папка не выбрана");
        return;
      }
    }
    if (
      await commit(
        { ...lib, storage: { mode: copy ? "copy" : "link", folder } },
        false,
      )
    )
      N(
        copy
          ? "Новые файлы будут копироваться"
          : "Сохраняются только путь и метки",
      );
  }
  const search = useRef<HTMLInputElement>(null);
  const docs = lib.docs,
    tags = uniq(docs.flatMap((d) => d.tags)),
    years = uniq(docs.map((d) => d.date.slice(0, 4)))
      .sort()
      .reverse();
  const reset = () => {
    Q("");
    O("");
    K("");
    Y("");
    C("");
    W("");
    T("");
  };
  function nav(p: string) {
    P(p);
    reset();
    B("");
  }
  function directory(k: Key) {
    A(k);
    E("");
    B("directory");
  }
  useEffect(() => {
    let mounted = true;
    R(false);
    load(mode)
      .then((l) => {
        if (mounted) {
          localStorage.setItem(
            "kartoteka-demo-enabled",
            mode === "demo" ? "yes" : "no",
          );
          L({ ...l, firmColors: Object.fromEntries(colorMap(l)) });
          R(true);
        }
      })
      .catch(() => N("Не удалось прочитать библиотеку"));
    return () => {
      mounted = false;
    };
  }, [mode]);
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (busy) return;
      if (e.key === "Escape") {
        B("");
      }
      if (e.ctrlKey && e.code === "KeyK") {
        e.preventDefault();
        search.current?.focus();
      }
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [busy]);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => N(""), 3600);
    return () => clearTimeout(t);
  }, [msg]);
  async function commit(l: Library, close = true) {
    if (!ready || busy) return;
    H(true);
    try {
      l = { ...l, firmColors: Object.fromEntries(colorMap(l)) };
      await save(mode, l);
      L(l);
      if (close) B("");
      return true;
    } catch {
      N("Не удалось записать изменения");
    } finally {
      H(false);
    }
  }
  function detail(d: Doc) {
    D(d);
    B("detail");
  }
  function add() {
    D(blank());
    B("edit");
  }
  async function submit() {
    const d = {
      ...draft,
      title: draft.title.trim(),
      own: draft.own.trim(),
      org: draft.org.trim(),
      tags: uniq(draft.tags.map((t) => t.trim())),
    };
    if (!d.title) return;
    const l = {
      ...lib,
      firmColors: Object.fromEntries(colorMap(lib)),
      docs: [d, ...docs.filter((x) => x.id !== d.id)],
      own: uniq([...lib.own, d.own]),
      org: uniq([...lib.org, d.org]),
    };
    if (busy || !ready) return;
    if (shouldCopy) {
      if (!api?.ImportCopy || !storage.folder) {
        N("Выберите папку для копий в настройках");
        return;
      }
      H(true);
      try {
        const saved = await api.ImportCopy(
          mode,
          JSON.stringify(l),
          fileStem(d),
        );
        L(JSON.parse(saved));
        nav(all);
        N("Копия и карточка сохранены");
      } catch (e) {
        N(String(e));
      } finally {
        H(false);
      }
      return;
    }
    if (await commit(l)) {
      nav(all);
      N("Карточка сохранена");
    }
  }

  async function attach(files: string[], fromPicker = false) {
    if (busy || !ready || !files.length) return;
    if (files.length !== 1) {
      N("Для одной карточки перетащите один файл");
      return;
    }
    const file = files[0],
      name = base(file);
    if (!file || !name) return;
    try {
      if (api?.CheckFile) await api.CheckFile(file);
    } catch (e) {
      N(String(e));
      return;
    }
    const d =
      fromPicker || dialog === "edit" || dialog === "detail" ? draft : blank();
    const same = d.file === file;
    const old = base(d.file).replace(/\.[^.]+$/, "");
    D({
      ...d,
      file,
      copied: same ? d.copied : false,
      title:
        d.title && d.title !== old ? d.title : name.replace(/\.[^.]+$/, ""),
      ext: name.includes(".") ? name.split(".").pop()!.toUpperCase() : "",
    });

    B("edit");
  }
  async function pick() {
    if (!api) {
      N("Выбор файла доступен в приложении Windows");
      return;
    }
    try {
      await attach((await api.Pick()) || [], true);
    } catch {
      N("Не получилось выбрать файл");
    }
  }
  const onFiles = useRef(attach);
  useEffect(() => {
    onFiles.current = attach;
  });
  useEffect(() => {
    const host = (
      window as unknown as {
        runtime?: {
          OnFileDrop: (
            f: (x: number, y: number, paths: string[]) => void,
            target: boolean,
          ) => void;
          OnFileDropOff: () => void;
        };
      }
    ).runtime;
    let timer = 0;
    function guard(e: DragEvent) {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      clearTimeout(timer);
      if (e.type === "drop") {
        setDragging(false);
        if (!host?.OnFileDrop)
          N("Перетащите документ в окно приложения Windows");
        return;
      }
      e.dataTransfer.dropEffect = "copy";
      setDragging(true);
      timer = window.setTimeout(() => setDragging(false), 550);
    }
    window.addEventListener("dragover", guard, true);
    window.addEventListener("drop", guard, true);
    host?.OnFileDrop?.((_x, _y, paths) => {
      setDragging(false);
      if (paths?.length) void onFiles.current(paths);
    }, false);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("dragover", guard, true);
      window.removeEventListener("drop", guard, true);
      host?.OnFileDropOff?.();
    };
  }, []);
  const contains = (s: string) => s.toLowerCase().replaceAll("ё", "е");
  const shown = docs
    .filter(
      (d) =>
        (page !== inbox || !d.kind) &&
        (!tag || d.tags.includes(tag)) &&
        (!kind || d.kind === kind) &&
        (!org || d.org === org) &&
        (!year || d.date.startsWith(year)) &&
        (!cat || d.category === cat) &&
        (!own || d.own === own) &&
        contains(q.trim())
          .split(/\s+/)
          .every((t) =>
            contains(
              [
                d.title,
                d.no,
                d.own,
                d.org,
                d.kind,
                d.category,
                d.tags.join(" "),
                d.note,
                base(d.file),
                format(d.date),
              ].join(" "),
            ).includes(t),
          ),
    )
    .sort((a, b) => (desc ? -1 : 1) * a.date.localeCompare(b.date));
  const count = [kind, year, org, cat, own, tag].filter(Boolean).length;
  const suggest = (label: string, k: "own" | "org", arr: string[]) => (
    <label>
      {label}
      <input
        list={"l" + k}
        placeholder="Выбрать или ввести"
        value={draft[k]}
        onChange={(e) => D({ ...draft, [k]: e.target.value })}
      />
      <datalist id={"l" + k}>
        {arr.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </datalist>
    </label>
  );
  function select(
    label: string,
    v: string,
    set: (v: string) => void,
    items: string[],
    empty = "Все",
  ) {
    return (
      <label>
        {label}
        <select value={v} onChange={(e) => set(e.target.value)}>
          <option value="">{empty}</option>
          {items.map((i) => (
            <option key={i}>{i}</option>
          ))}
        </select>
      </label>
    );
  }
  const colors = colorMap(lib);
  function company(name: string) {
    if (!name) return "—";
    const i = colors.get(firmKey(name)) ?? 0;
    const hue = Math.round((i - 10) * 137.508 + 12) % 360;
    const [light, dark] = tones[i] ?? [
      "hsl(" + hue + " 67% 42%)",
      "hsl(" + hue + " 75% 67%)",
    ];
    return (
      <span
        className="company"
        title={name}
        style={
          {
            "--company-light": light,
            "--company-dark": dark,
          } as React.CSSProperties
        }
      >
        {name}
      </span>
    );
  }
  const rel = docs.filter(
    (d) => d.links.includes(draft.id) || draft.links.includes(d.id),
  );
  function toggleDemo() {
    const next = mode === "demo" ? "personal" : "demo";
    P(all);
    reset();
    D(blank());
    E("");
    R(false);
    L(initial("personal"));
    M(next);
  }
  return (
    <div className="shell">
      <WindowBar />
      {dragging && (
        <div className="dropHint">
          <div>
            <Paperclip size={32} />
            <b>
              {dialog === "edit" || dialog === "detail"
                ? "Прикрепить к карточке"
                : "Создать карточку"}
            </b>
            <p>
              {storage.mode === "copy"
                ? "Копия появится после сохранения"
                : "Только ссылка, без копирования"}
            </p>
          </div>
        </div>
      )}
      {busy && (
        <div className="operation" role="status">
          {shouldCopy && dialog === "edit" ? "Копирование…" : "Сохранение…"}
        </div>
      )}
      <aside>
        <div className="brand">
          <img src="/logo.svg" />
          Картотека
        </div>
        {mode === "demo" && (
          <button className="demoNotice" onClick={() => B("settings")}>
            Демо-режим
          </button>
        )}
        <h4>Библиотека</h4>
        {[all, inbox].map((p, i) => (
          <button
            key={p}
            className={p === page && !tag ? "active" : ""}
            onClick={() => nav(p)}
          >
            {[<Files />, <Inbox />][i]}
            {p}
            <small>
              {[docs.length, docs.filter((d) => !d.kind).length][i]}
            </small>
          </button>
        ))}
        <h4>Справочники</h4>
        <button onClick={() => directory("own")}>
          <Building2 />
          Организации
        </button>
        <button onClick={() => directory("kinds")}>
          <FileStack />
          Виды документов
        </button>
        {!!tags.length && (
          <>
            <h4>Метки</h4>
            <div className="tags">
              {tags.map((t, i) => (
                <button
                  key={t}
                  className={t === tag ? "active" : ""}
                  onClick={() => {
                    nav(all);
                    T(tag === t ? "" : t);
                  }}
                >
                  <i style={{ background: palette[i % 6] }} />
                  {t}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="bottom">
          <button onClick={() => B("settings")}>
            <Settings2 />
            Настройки
          </button>
        </div>
      </aside>
      <main>
        <header>
          <div>
            <h1>
              {tag || page}
              <b>{shown.length}</b>
            </h1>
          </div>
          <div className="actions">
            <ThemeButton />
            <button className="primary" disabled={!ready} onClick={add}>
              <Plus />
              Добавить документ
            </button>
          </div>
        </header>
        <section className="tools">
          <div className="search">
            <Search />
            <input
              ref={search}
              value={q}
              placeholder="Поиск по названию, номеру, организации или метке"
              onChange={(e) => Q(e.target.value)}
            />
            {q ? (
              <button aria-label="Очистить" onClick={() => Q("")}>
                <X />
              </button>
            ) : (
              <kbd>Ctrl K</kbd>
            )}
          </div>
          <button
            className={"outline " + (count ? "on" : "")}
            onClick={() => B("filters")}
          >
            <SlidersHorizontal />
            Фильтры{count ? " · " + count : ""}
          </button>
          <div className="modes">
            <button
              aria-label="Список"
              className={!grid ? "selected" : ""}
              onClick={() => G(false)}
            >
              <List />
            </button>
            <button
              aria-label="Плитка"
              className={grid ? "selected" : ""}
              onClick={() => G(true)}
            >
              <LayoutGrid />
            </button>
          </div>
        </section>
        <div className="chips">
          {[
            ["Все", ""],
            ["Договоры", "Договор"],
            ["Акты", "Акт"],
            ["Письма", "Письмо"],
            ["Приложения", "Приложение"],
          ].map(([label, v]) => (
            <button
              key={v}
              className={kind === v ? "chosen" : ""}
              onClick={() => K(v)}
            >
              {label}
            </button>
          ))}
          <button
            className={
              kind && !["Договор", "Акт", "Письмо", "Приложение"].includes(kind)
                ? "chosen"
                : ""
            }
            onClick={() => B("filters")}
          >
            Ещё
            <ChevronDown size={14} />
          </button>
          {!!(count || q) && (
            <button className="link" onClick={reset}>
              Сбросить
            </button>
          )}
        </div>
        <div className="results">
          {!grid && (
            <div className="row head">
              <span>Документ</span>
              <span>Контрагент</span>
              <span>Вид</span>
              <button onClick={() => S(!desc)}>
                Дата {desc ? <ArrowDown size={15} /> : <ArrowUp size={15} />}
              </button>
            </div>
          )}
          <div className={grid ? "cards" : ""}>
            {shown.map((d) => (
              <div
                key={d.id}
                className="row doc"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.currentTarget === e.target)
                    detail(d);
                }}
                onClick={() => detail(d)}
              >
                <div className="title">
                  <Icon ext={d.ext} />
                  <div>
                    <strong>{d.title}</strong>
                    <small>
                      {d.own ? <>{company(d.own)} · </> : ""}
                      {sub(d)}
                    </small>
                  </div>
                </div>
                <span className="partner">{d.org || "—"}</span>
                <span>
                  <em className={"kind k" + lib.kinds.indexOf(d.kind)}>
                    {d.kind || "Без разбора"}
                  </em>
                </span>
                <time>{format(d.date)}</time>
              </div>
            ))}
          </div>
          {!shown.length && (
            <div className="empty">
              <Inbox size={42} />
              <h2>
                {!docs.length
                  ? "Добавьте первый документ"
                  : "Документов не найдено"}
              </h2>
              <p>
                {!docs.length
                  ? "Начните с файла или создайте карточку вручную."
                  : "Измените запрос или вернитесь ко всем документам."}
              </p>
              <button
                className="outline"
                onClick={!docs.length ? add : () => nav(all)}
              >
                {!docs.length ? "Создать карточку" : all}
              </button>
            </div>
          )}
        </div>
      </main>
      {dialog && (
        <div
          className="shade"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && dialog !== "edit") B("");
          }}
        >
          <article role="dialog">
            <div className="dialogHead">
              <h2>
                {
                  {
                    filters: "Фильтры",
                    edit: docs.some((d) => d.id === draft.id)
                      ? "Изменить карточку"
                      : "Добавить документ",
                    detail: "Карточка документа",
                    settings: "Настройки",
                    directory: "Справочники",
                    remove: "Убрать карточку?",
                  }[dialog]
                }
              </h2>
              <button aria-label="Закрыть" onClick={() => B("")}>
                <X />
              </button>
            </div>
            {dialog === "filters" && (
              <>
                {select("Год документа", year, Y, years)}
                {select("Наша организация", own, W, lib.own)}
                {select("Контрагент", org, O, lib.org)}
                {select("Вид документа", kind, K, lib.kinds)}
                {select("Вид договора", cat, C, lib.categories)}
                {select("Метка", tag, T, tags)}
                <footer>
                  <button onClick={reset}>Сбросить</button>
                  <button className="primary" onClick={() => B("")}>
                    Показать · {shown.length}
                  </button>
                </footer>
              </>
            )}
            {dialog === "directory" && (
              <>
                {select(
                  "Раздел",
                  dicts[key],
                  (v) => {
                    const k = (Object.keys(dicts) as Key[]).find(
                      (k) => dicts[k] === v,
                    );
                    if (k) A(k);
                  },
                  Object.values(dicts),
                  "Выберите раздел",
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (
                      entry.trim() &&
                      (await commit(
                        { ...lib, [key]: uniq([...lib[key], entry.trim()]) },
                        false,
                      ))
                    )
                      E("");
                  }}
                >
                  <input
                    placeholder="Новое название"
                    value={entry}
                    onChange={(e) => E(e.target.value)}
                  />
                  <button className="primary" disabled={!entry.trim()}>
                    Добавить
                  </button>
                </form>
                {lib[key].map((v) => (
                  <div className="item" key={v}>
                    {key === "own" ? company(v) : v}
                  </div>
                ))}
                {!lib[key].length && <p>Пока нет записей</p>}
              </>
            )}
            {dialog === "settings" && (
              <>
                <button
                  role="switch"
                  aria-label="Демо-режим"
                  aria-checked={mode === "demo"}
                  className="demoToggle"
                  onClick={toggleDemo}
                  disabled={busy}
                >
                  <span>
                    <strong>Демо-режим</strong>
                    <p>Показывать примеры в отдельной библиотеке.</p>
                  </span>
                  <i />
                </button>
                <section className="storage">
                  <h3>Как добавлять файлы</h3>
                  <button
                    className={
                      storage.mode === "link" ? "method picked" : "method"
                    }
                    aria-pressed={storage.mode === "link"}
                    onClick={() => changeStorage(false)}
                  >
                    <span>
                      <strong>Запоминать путь</strong>
                      <p>
                        Файл остаётся на месте. Путь и метки хранятся в
                        карточке.
                      </p>
                    </span>
                    {storage.mode === "link" && <Check />}
                  </button>
                  <button
                    className={
                      storage.mode === "copy" ? "method picked" : "method"
                    }
                    aria-pressed={storage.mode === "copy"}
                    onClick={() => changeStorage(true)}
                  >
                    <span>
                      <strong>Копировать в папку</strong>
                      <p>
                        Оригинал останется на месте. Карточка будет ссылаться на
                        копию.
                      </p>
                    </span>
                    {storage.mode === "copy" && <Check />}
                  </button>
                  {storage.mode === "copy" && (
                    <>
                      <p className="folder">{storage.folder}</p>
                      <button
                        className="outline"
                        onClick={() => changeStorage(true, true)}
                      >
                        <FolderOpen />
                        Сменить папку
                      </button>
                    </>
                  )}
                  <p>
                    Режим действует для новых файлов. Карточки и метки хранятся
                    на этом компьютере.
                  </p>
                </section>
                <h3>Справочники</h3>
                {(Object.keys(dicts) as Key[]).map((k) => (
                  <button key={k} className="item" onClick={() => directory(k)}>
                    {dicts[k]}
                    <ChevronRight />
                  </button>
                ))}
              </>
            )}
            {dialog === "edit" && (
              <>
                <button className="attach" onClick={pick}>
                  <Paperclip />
                  {base(draft.file) || "Выбрать файл или перетащить сюда"}
                </button>
                <div className="importHint">
                  {original?.file && original.file !== draft.file && (
                    <p>
                      Вложение будет заменено. Предыдущий файл останется на
                      диске.
                    </p>
                  )}
                  {original?.file && original.file === draft.file ? (
                    <p>
                      {draft.copied
                        ? "Прикреплена копия"
                        : "Ссылка на оригинал"}
                      . Изменение меток не затронет файл.
                    </p>
                  ) : storage.mode === "link" ? (
                    <p>
                      Только ссылка · Файл остаётся на месте. Метки сохраняются
                      в карточке.
                    </p>
                  ) : (
                    <>
                      <p>Копия при сохранении · {storage.folder}</p>
                      {draft.file && (
                        <p>
                          {fileStem(draft)}
                          {draft.ext ? "." + draft.ext.toLowerCase() : ""}
                        </p>
                      )}
                    </>
                  )}
                </div>
                <label>
                  Название или предмет
                  <input
                    placeholder="Например, аренда помещения"
                    value={draft.title}
                    onChange={(e) => D({ ...draft, title: e.target.value })}
                  />
                </label>
                <div className="pair">
                  {select(
                    "Вид документа",
                    draft.kind,
                    (v) => D({ ...draft, kind: v }),
                    lib.kinds,
                    "Без разбора",
                  )}
                  <label>
                    Дата
                    <input
                      type="date"
                      value={draft.date}
                      onChange={(e) => D({ ...draft, date: e.target.value })}
                    />
                  </label>
                </div>
                <div className="pair">
                  <label>
                    Номер
                    <input
                      placeholder="Без номера"
                      value={draft.no}
                      onChange={(e) => D({ ...draft, no: e.target.value })}
                    />
                  </label>
                  {select(
                    "Вид договора",
                    draft.category,
                    (v) => D({ ...draft, category: v }),
                    lib.categories,
                    "Не указан",
                  )}
                </div>
                {suggest("Наша организация", "own", lib.own)}
                {suggest("Контрагент", "org", lib.org)}
                <label>
                  Метки через запятую
                  <input
                    value={draft.tags.join(",")}
                    onChange={(e) =>
                      D({ ...draft, tags: e.target.value.split(",") })
                    }
                  />
                </label>
                <label>
                  Заметка
                  <textarea
                    value={draft.note}
                    onChange={(e) => D({ ...draft, note: e.target.value })}
                  />
                </label>
                {docs.some(
                  (d) => d.kind === "Договор" && d.id !== draft.id,
                ) && (
                  <details>
                    <summary>
                      Связать с договорами ({draft.links.length})
                    </summary>
                    {docs
                      .filter((d) => d.kind === "Договор" && d.id !== draft.id)
                      .map((d) => (
                        <label key={d.id} className="tick">
                          <input
                            type="checkbox"
                            checked={draft.links.includes(d.id)}
                            onChange={(e) =>
                              D({
                                ...draft,
                                links: e.target.checked
                                  ? [...draft.links, d.id]
                                  : draft.links.filter((i) => i !== d.id),
                              })
                            }
                          />
                          {sub(d)} · {d.title}
                        </label>
                      ))}
                  </details>
                )}
                <footer>
                  <button onClick={() => B("")}>Отмена</button>
                  <button
                    className="primary"
                    onClick={submit}
                    disabled={!draft.title.trim() || busy || !draft.date}
                  >
                    <Check />
                    {shouldCopy ? "Скопировать и сохранить" : "Сохранить"}
                  </button>
                </footer>
              </>
            )}
            {dialog === "detail" && (
              <>
                <div className="detail">
                  <Icon ext={draft.ext} />
                  <h2>{draft.title}</h2>
                </div>
                <p>
                  {sub(draft)} от {format(draft.date)}
                </p>
                {[
                  ["Наша организация", draft.own],
                  ["Контрагент", draft.org],
                  ["Вид договора", draft.category],
                  ["Заметка", draft.note],
                ].map(
                  ([l, v]) =>
                    v && (
                      <label key={l}>
                        {l}
                        <strong>
                          {l === "Наша организация" ? company(v) : v}
                        </strong>
                      </label>
                    ),
                )}
                {!!draft.tags.length && (
                  <div className="taglist">
                    <Tags />
                    {draft.tags.map((t) => (
                      <button
                        key={t}
                        onClick={() => {
                          nav(all);
                          T(t);
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}
                <h3>
                  {draft.file
                    ? draft.copied
                      ? "Копия в библиотеке"
                      : "Ссылка на оригинал"
                    : "Предлагаемое имя файла"}
                </h3>
                <p className="path">{draft.file || fd(draft)}</p>
                {draft.file && (
                  <button
                    className="outline"
                    onClick={() =>
                      api
                        ?.Reveal(draft.file)
                        .catch(() => N("Не удалось найти файл"))
                    }
                  >
                    <FolderOpen />
                    Показать в Проводнике
                  </button>
                )}
                {!!rel.length && (
                  <>
                    <h3>Связанные документы</h3>
                    {rel.map((d) => (
                      <button
                        className="item"
                        key={d.id}
                        onClick={() => detail(d)}
                      >
                        {d.title}
                        <ChevronRight />
                      </button>
                    ))}
                  </>
                )}
                <footer>
                  <button
                    aria-label="Удалить карточку"
                    onClick={() => B("remove")}
                  >
                    <Trash2 />
                  </button>
                  <button className="primary" onClick={() => B("edit")}>
                    <Pencil />
                    Изменить
                  </button>
                </footer>
              </>
            )}
            {dialog === "remove" && (
              <>
                <p>
                  Исходный файл останется на месте. Из библиотеки исчезнет
                  только карточка «{draft.title}».
                </p>
                <footer>
                  <button onClick={() => B("detail")}>Отмена</button>
                  <button
                    className="primary"
                    onClick={() =>
                      commit({
                        ...lib,
                        docs: docs
                          .filter((d) => d.id !== draft.id)
                          .map((d) => ({
                            ...d,
                            links: d.links.filter((id) => id !== draft.id),
                          })),
                      })
                    }
                  >
                    Убрать
                  </button>
                </footer>
              </>
            )}
          </article>
        </div>
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </div>
  );
}
export default App;
