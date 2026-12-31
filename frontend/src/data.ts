export type Doc = {
  id: string;
  title: string;
  no: string;
  date: string;
  org: string;
  own: string;
  kind: string;
  category: string;
  tags: string[];
  star: boolean;
  ext: string;
  file: string;
  copied?: boolean;
  links: string[];
  note: string;
};
export type Library = {
  firmColors?: Record<string, number>;
  storage?: { mode: "link" | "copy"; folder: string };
  docs: Doc[];
  own: string[];
  org: string[];
  categories: string[];
  kinds: string[];
};
export type Mode = "demo" | "personal";
export const cats = [
  "Безвозмездное пользование",
  "Пожертвование",
  "Поставка",
  "Услуги",
  "Аренда",
];
export const types = [
  "Договор",
  "Акт",
  "Письмо",
  "Допсоглашение",
  "Приложение",
  "Счёт",
  "Справка",
  "Прочее",
];
export const blank = (): Doc => ({
  id: crypto.randomUUID(),
  date: new Date().toLocaleDateString("sv-SE"),
  title: "",
  no: "",
  kind: "",
  org: "",
  own: "",
  category: "",
  tags: [],
  star: false,
  ext: "",
  file: "",
  links: [],
  note: "",
});
const rows = [
  [
    "Передача оборудования",
    "Акт",
    "24",
    "ООО «Меридиан»",
    "2026-12-24",
    "PDF",
    "Оборудование",
    "1",
    "0",
    "3",
  ],
  [
    "Поставка офисной мебели",
    "Договор",
    "81-П",
    "ООО «Форма»",
    "2026-12-22",
    "DOCX",
    "Поставка",
    "",
    "2",
  ],
  [
    "Изменение банковских реквизитов",
    "Письмо",
    "145",
    "АО «Контур-Север»",
    "2026-12-18",
    "PDF",
    "Реквизиты",
  ],
  [
    "Безвозмездное пользование проектором",
    "Договор",
    "18-БП",
    "ООО «Меридиан»",
    "2026-12-15",
    "PDF",
    "Оборудование",
    "1",
    "0",
  ],
  [
    "Перечень передаваемого имущества",
    "Приложение",
    "2",
    "Фонд «Добрый берег»",
    "2026-12-11",
    "XLSX",
    "Пожертвование",
    "",
    "1",
    "6",
  ],
  [
    "Обслуживание системы вентиляции",
    "Договор",
    "76-У",
    "ООО «Климат»",
    "2026-12-07",
    "DOCX",
    "Обслуживание",
    "",
    "3",
  ],
  [
    "Пожертвование компьютерной техники",
    "Договор",
    "32-Д",
    "Фонд «Добрый берег»",
    "2026-12-04",
    "PDF",
    "Пожертвование,Оборудование",
    "1",
    "1",
  ],
  ["Скан от 02.12.2026", "", "", "", "2026-12-02", "PDF", ""],
  [
    "Согласование графика поставок",
    "Письмо",
    "121",
    "ООО «Форма»",
    "2026-11-28",
    "DOCX",
    "Поставка",
  ],
  [
    "Выставление счёта за ноябрь",
    "Счёт",
    "189",
    "ООО «Климат»",
    "2026-11-22",
    "PDF",
    "Обслуживание",
    "",
    "3",
    "5",
  ],
  ["Перечень материалов", "", "", "", "2026-11-15", "XLSX", ""],
  [
    "Аренда складского помещения",
    "Договор",
    "12-А",
    "ООО «Вектор»",
    "2025-09-10",
    "PDF",
    "Аренда",
    "",
    "4",
  ],
];
export function initial(mode: Mode): Library {
  const own = ["ООО «Маяк»", "АО «Линия»"];
  const docs =
    mode === "personal"
      ? []
      : rows.map(
          ([title, kind, no, org, date, ext, tags, star, cat, link], i) => ({
            ...blank(),
            id: String(i),
            title,
            kind,
            no,
            org,
            date,
            ext,
            own: org ? own[[1, 4, 6, 8].includes(i) ? 1 : 0] : "",
            tags: tags ? tags.split(",") : [],
            star: !!star,
            category: cats[Number(cat)] || "",
            links: link ? [link] : [],
          }),
        );
  return {
    docs,
    own: docs.length ? own : [],
    org: [...new Set(docs.map((d) => d.org).filter(Boolean))],
    kinds: types,
    categories: cats,
  };
}
interface Bridge {
  ChooseFolder: () => Promise<string>;
  CheckFile: (p: string) => Promise<void>;
  ImportCopy: (mode: Mode, data: string, stem: string) => Promise<string>;
  Load: (m: Mode) => Promise<string>;
  Save: (m: Mode, data: string) => Promise<void>;
  Pick: () => Promise<string[] | null>;
  Reveal: (p: string) => Promise<void>;
}
export const api = (window as unknown as { go?: { main: { App: Bridge } } }).go
  ?.main.App;
export const load = async (m: Mode) => {
  const s = api ? await api.Load(m) : localStorage.getItem("kl-" + m);
  return s ? (JSON.parse(s) as Library) : initial(m);
};
export const save = async (m: Mode, lib: Library) => {
  const s = JSON.stringify(lib);
  if (api) await api.Save(m, s);
  else localStorage.setItem("kl-" + m, s);
};
export const format = (d: string) => d.split("-").reverse().join(".");
export const sub = (d: Doc) =>
  [d.kind || "Без разбора", d.no && "№ " + d.no].filter(Boolean).join(" ");
export const base = (p: string) => p.split(/[\\/]/).pop() || "";
