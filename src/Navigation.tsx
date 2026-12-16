import { useEffect, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  CaretDown,
  CheckCircle,
  DownloadSimple,
  FolderSimple,
  GearSix,
  List,
  MagnifyingGlass,
  SquaresFour,
  User,
  Wallet,
  X,
} from "@phosphor-icons/react";
import { dateLabel, money, monthOf, remaining, round } from "./domain";
import type { Data, Entry } from "./domain";
import type { OpenPayments } from "./Overview";

const links = [
  { id: "overview", label: "Обзор", Icon: SquaresFour },
  { id: "projects", label: "Проекты", Icon: FolderSimple },
  { id: "payments", label: "Выплаты", Icon: Wallet },
  { id: "settings", label: "Настройки", Icon: GearSix },
];

interface Props {
  data: Data;
  view: string;
  storageError: string;
  overdue: Entry[];
  reminders: Entry[];
  onPayments: OpenPayments;
  onExport: () => void;
}

export default function Navigation({
  data,
  view,
  storageError,
  overdue,
  reminders,
  onPayments,
  onExport,
}: Props) {
  const [panel, setPanel] = useState<
    "search" | "profile" | "alerts" | "menu" | null
  >(null);
  const [query, setQuery] = useState("");
  const header = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  function close() {
    setPanel(null);
  }
  function show(next: typeof panel, button: HTMLButtonElement | null) {
    trigger.current = button;
    setPanel(panel === next ? null : next);
    setQuery("");
  }
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      if (event.key === "Escape" && panel) {
        close();
        trigger.current?.focus();
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        trigger.current = searchButton.current;
        setPanel("search");
        search.current?.focus();
      }
    }
    function outside(event: Event) {
      if (!header.current?.contains(event.target as Node)) close();
    }
    if (panel === "search") search.current?.focus();
    window.addEventListener("keydown", key);
    window.addEventListener("hashchange", close);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("hashchange", close);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [panel]);
  const filter = query.trim().toLocaleLowerCase("ru");
  const matches = data.projects.filter((p) =>
    [p.name, p.client, ...p.stages.map((s) => s.name)].some((x) =>
      x.toLocaleLowerCase("ru").includes(filter),
    ),
  );
  const notices = [
    { items: reminders, label: "Ближайшая выплата", filter: "unpaid" as const },
    { items: overdue, label: "Ожидают получения", filter: "overdue" as const },
  ].filter((n) => n.items.length);
  return (
    <header className="app-header" ref={header}>
      <a
        className="brand"
        href="#overview"
        aria-label="Доля — обзор"
        onClick={close}
      >
        <span aria-hidden="true" />
        Доля
      </a>
      <nav
        className={panel === "menu" ? "nav-links open" : "nav-links"}
        aria-label="Основная навигация"
      >
        {links.map(({ id, label, Icon }) => (
          <a
            href={"#" + id}
            key={id}
            onClick={close}
            aria-current={id === view ? "page" : undefined}
          >
            <Icon size={18} weight={id === view ? "fill" : "regular"} />
            {label}
          </a>
        ))}
      </nav>
      <div className="utilities">
        <button
          ref={searchButton}
          className="circle"
          aria-label="Найти проект"
          title="Поиск проектов (Ctrl+K)"
          aria-expanded={panel === "search"}
          onClick={(e) => show("search", e.currentTarget)}
        >
          <MagnifyingGlass size={20} />
        </button>
        <button
          className="circle"
          aria-label="Уведомления"
          title="Уведомления"
          aria-expanded={panel === "alerts"}
          onClick={(e) => show("alerts", e.currentTarget)}
        >
          <Bell size={20} />
          {notices.length > 0 && <i />}
        </button>
        <button
          className="profile-button"
          aria-label="Моё пространство"
          title={data.settings.name}
          aria-expanded={panel === "profile"}
          onClick={(e) => show("profile", e.currentTarget)}
        >
          <span className="user-avatar">
            <User size={21} weight="fill" />
          </span>
          <CaretDown size={14} weight="bold" />
        </button>
        <button
          className="circle menu-toggle"
          aria-label={panel === "menu" ? "Закрыть меню" : "Открыть меню"}
          aria-expanded={panel === "menu"}
          onClick={(e) => show("menu", e.currentTarget)}
        >
          {panel === "menu" ? <X size={21} /> : <List size={22} />}
        </button>
      </div>
      {panel === "profile" && (
        <section className="popover" aria-label="Моё пространство">
          <h2>{data.settings.name}</h2>
          <p>
            <CheckCircle size={16} />{" "}
            {storageError ? "Не сохранено" : "Сохранено в этом браузере"}
          </p>
          <a href="#settings" onClick={close}>
            <GearSix size={20} />
            Настройки пространства
          </a>
          <button
            onClick={() => {
              onExport();
              close();
            }}
          >
            <DownloadSimple size={20} />
            Скачать резервную копию
          </button>
        </section>
      )}
      {panel === "alerts" && (
        <section className="popover" aria-label="Уведомления">
          <h2>Уведомления</h2>
          {!notices.length && <p>Пока нет напоминаний о выплатах.</p>}
          {notices.map((n) => (
            <button
              key={n.filter}
              onClick={() => {
                onPayments(monthOf(n.items[0].date), "expected", n.filter);
                close();
              }}
            >
              <ArrowDownLeft size={18} />
              <span>
                {n.label}
                <small>
                  {money(
                    round(n.items.reduce((a, e) => a + remaining(data, e), 0)),
                  )}{" "}
                  ·{" "}
                  {n.filter === "overdue"
                    ? "за всё время"
                    : dateLabel(n.items[0].date, true)}
                </small>
              </span>
              <ArrowUpRight size={17} />
            </button>
          ))}
        </section>
      )}
      {panel === "search" && (
        <section
          className="popover search-popover"
          aria-label="Поиск по проектам"
        >
          <input
            ref={search}
            type="search"
            aria-label="Искать проект, клиента или этап"
            placeholder="Проект, клиент или этап"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {matches.map((p) => (
            <a key={p.id} href={"#projects/" + p.id} onClick={close}>
              <span className="project-avatar" style={{ background: p.color }}>
                {p.code}
              </span>
              <span>
                {p.name}
                <small>{p.archived ? "В архиве" : p.client}</small>
              </span>
              <ArrowUpRight size={18} />
            </a>
          ))}
          {!matches.length && (
            <p>
              {data.projects.length
                ? "Ничего не найдено"
                : "Здесь появятся ваши проекты."}
            </p>
          )}
        </section>
      )}
    </header>
  );
}
