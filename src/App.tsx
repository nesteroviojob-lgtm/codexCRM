import { useEffect, useRef, useState, useDeferredValue } from "react";
import Navigation from "./Navigation";
import Overview, { type OpenPayments } from "./Overview";
import PaymentsView from "./PaymentsView";
import type { PayoutFilter } from "./payouts";
import type { FormEvent, ReactNode } from "react";
import {
  FolderSimple,
  Plus,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  CaretLeft,
  CaretRight,
  Check,
  CheckCircle,
  X,
  MagnifyingGlass,
  CalendarBlank,
  DownloadSimple,
  UploadSimple,
  ArrowDownLeft,
  ArrowCounterClockwise,
  ArrowSquareOut,
  FileText,
  Info,
  ShieldCheck,
  Trash,
  PencilSimple,
  BellRinging,
} from "@phosphor-icons/react";
import {
  COLORS,
  bonus,
  stageExtrasTotal,
  stageReward,
  dateLabel,
  emptyData,
  findEntry,
  id,
  money,
  monthLabel,
  monthOf,
  nextPayday,
  paidFor,
  overdueEntries,
  parseBackup,
  paymentReminders,
  registerPayment,
  removeLegacyDemo,
  removeProject,
  restoreDeleted,
  remaining,
  round,
  safeUrl,
  shiftMonth,
  today,
} from "./domain";
import type {
  Data,
  DeletedItem,
  Entry,
  Payment,
  Project,
  Stage,
  StageStatus,
} from "./domain";

const STORAGE_KEY = "dolya-crm-v1";
const REDESIGN_KEY = "dolya-crm-before-redesign-v1";
const LEGACY_BACKUP_KEY = "dolya-crm-before-demo-removal-v1";
function prepareData(data: Data, raw: string): Data {
  if (data.demo && !localStorage.getItem(LEGACY_BACKUP_KEY))
    localStorage.setItem(LEGACY_BACKUP_KEY, raw);
  return removeLegacyDemo(data);
}
const statusLabels: Record<StageStatus, string> = {
  planned: "Запланирован",
  active: "В работе",
  closed: "Закрыт",
};
const sum = (values: number[]) => round(values.reduce((a, b) => a + b, 0));
function readInitial(): {
  data: Data;
  error: string;
  persisted?: boolean;
  snapshot?: boolean;
  snapshotFailed?: boolean;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? parseBackup(raw) : emptyData();
    const data = raw ? prepareData(parsed, raw) : parsed;
    // Keep an untouched copy on upgrade only. A clean install gets a marker.
    let snapshot = false;
    let snapshotFailed = false;
    try {
      if (localStorage.getItem(REDESIGN_KEY) === null)
        localStorage.setItem(REDESIGN_KEY, raw || "");
      snapshot = Boolean(localStorage.getItem(REDESIGN_KEY));
    } catch {
      snapshotFailed = !!raw;
    }
    return {
      data,
      error: "",
      persisted: !!raw && !parsed.demo,
      snapshot,
      snapshotFailed,
    };
  } catch {
    return {
      data: emptyData(),
      error:
        "Не удалось прочитать сохранённые данные. Исходная копия сохранена в браузере. Экспортируйте её перед продолжением.",
    };
  }
}
function navigate(route: string) {
  window.location.hash = route;
}
function Avatar({
  project,
  small = false,
}: {
  project: Pick<Project, "code" | "color">;
  small?: boolean;
}) {
  return (
    <span
      className={`project-avatar ${small ? "small" : ""}`}
      style={{ background: project.color }}
    >
      {project.code}
    </span>
  );
}
function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <FolderSimple size={30} weight="light" />
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}
function Modal({
  title,
  description,
  children,
  onClose,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="modal-title"
    >
      <div className="modal-inner">
        <div className="modal-heading">
          <div>
            <h2 id="modal-title">{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button
            className="icon-button"
            aria-label="Закрыть окно"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function ProjectForm({
  existing,
  onSave,
  onClose,
}: {
  existing?: Project;
  onSave: (p: Project) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(existing?.name ?? "");
  const [client, setClient] = useState(existing?.client ?? "");
  const [sheetUrl, setSheetUrl] = useState(existing?.sheetUrl ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [color, setColor] = useState(existing?.color ?? COLORS[0]);
  const [error, setError] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (sheetUrl && !safeUrl(sheetUrl)) {
      setError("Укажите полную ссылку, начинающуюся с https://");
      return;
    }
    onSave({
      id: existing?.id ?? id(),
      name: name.trim(),
      client: client.trim(),
      sheetUrl,
      note,
      color,
      code: name.trim().slice(0, 2),
      archived: existing?.archived ?? false,
      stages: existing?.stages ?? [],
    });
  }
  return (
    <Modal
      title={existing ? "Редактировать проект" : "Новый проект"}
      description="Сначала проект, затем его этапы и ваш бонус."
      onClose={onClose}
    >
      <form onSubmit={submit} className="form">
        <label>
          Название проекта
          <input
            required
            autoFocus
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например, сайт для архитектурного бюро"
          />
        </label>
        <label>
          Клиент
          <input
            value={client}
            maxLength={100}
            onChange={(e) => setClient(e.target.value)}
            placeholder="Компания или имя клиента"
          />
        </label>
        <label>
          Бюджет в Google Таблицах{" "}
          <span className="optional">необязательно</span>
          <input
            type="url"
            value={sheetUrl}
            onChange={(e) => setSheetUrl(e.target.value)}
            placeholder="https://docs.google.com/spreadsheets/…"
          />
          <span className="field-hint">
            Ссылка для быстрого перехода. Автоматической синхронизации пока нет.
          </span>
        </label>
        <label>
          Заметка
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Договорённости и всё, что важно помнить"
          />
        </label>
        <fieldset className="color-picker">
          <legend>Метка проекта</legend>
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              style={{ background: c }}
              className={c === color ? "selected" : ""}
              aria-label={`Метка ${COLORS.indexOf(c) + 1}`}
              aria-pressed={c === color}
              onClick={() => setColor(c)}
            >
              {color === c && <Check size={18} />}
            </button>
          ))}
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-footer">
          <button type="button" className="button" onClick={onClose}>
            Отмена
          </button>
          <button className="button primary" disabled={!name.trim()}>
            {existing ? "Сохранить" : "Создать проект"}
            <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </Modal>
  );
}
function StageForm({
  project,
  existing,
  rate,
  paid,
  onSave,
  onClose,
}: {
  project: Project;
  existing?: Stage;
  rate: number;
  paid: number;
  onSave: (s: Stage) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(existing?.name ?? "");
  const [amount, setAmount] = useState(existing?.amount.toString() ?? "");
  const [percent, setPercent] = useState(
    existing?.rate.toString() ?? rate.toString(),
  );
  const [dueDate, setDueDate] = useState(existing?.dueDate ?? today());
  const [status, setStatus] = useState<StageStatus>(
    existing?.status ?? "active",
  );
  const [closedDate, setClosedDate] = useState(existing?.closedDate || today());
  const [extras, setExtras] = useState(() =>
    (existing?.extras ?? []).map((extra) => ({
      ...extra,
      amount: String(extra.amount),
      key: id(),
    })),
  );
  const [error, setError] = useState("");
  const reward = bonus({ amount: Number(amount), rate: Number(percent) });
  const items = extras.map((extra) => ({
    name: extra.name.trim(),
    amount: Number(extra.amount),
  }));
  const additional = stageExtrasTotal({ extras: items });
  const total = round(reward + additional);
  const locked = paid > 0;
  function changeExtra(
    key: string,
    change: { name?: string; amount?: string },
  ) {
    setExtras((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );
    setError("");
  }
  return (
    <Modal
      title={existing ? "Редактировать этап" : "Новый этап"}
      description={project.name}
      onClose={onClose}
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (items.some((extra) => !extra.name)) {
            setError("Укажите название каждой доплаты.");
            return;
          }
          if (total < paid) {
            setError(
              "Итог по этапу не может быть меньше уже полученной суммы.",
            );
            return;
          }
          if (total > 1e12) {
            setError("Итог по этапу превышает допустимую сумму.");
            return;
          }
          onSave({
            id: existing?.id ?? id(),
            name: name.trim(),
            amount: Number(amount),
            rate: Number(percent),
            dueDate,
            status,
            closedDate: status === "closed" ? closedDate : "",
            ...(items.length && { extras: items }),
          });
        }}
      >
        <label>
          Название этапа
          <input
            disabled={locked}
            required
            autoFocus
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например, дизайн-концепция"
          />
        </label>
        <div className="form-grid">
          <label>
            Бюджет этапа, ₽
            <input
              disabled={locked}
              required
              type="number"
              min="0.01"
              max="1000000000"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="180000"
            />
          </label>
          <label>
            Ваша доля, %
            <input
              disabled={locked}
              required
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
            />
          </label>
        </div>
        <fieldset className="stage-extras">
          <legend>Доплаты и компенсации</legend>
          {extras.map((extra, index) => (
            <div className="extra-row" key={extra.key}>
              <label>
                Название
                <input
                  required
                  autoFocus={!extra.name}
                  maxLength={100}
                  aria-label={`Название доплаты ${index + 1}`}
                  placeholder="Например, подписка или тестирование"
                  value={extra.name}
                  onChange={(e) =>
                    changeExtra(extra.key, { name: e.target.value })
                  }
                />
              </label>
              <label>
                Сумма, ₽
                <input
                  required
                  type="number"
                  min="0.01"
                  max="1000000000"
                  step="0.01"
                  aria-label={`Сумма доплаты ${index + 1}, ₽`}
                  value={extra.amount}
                  onChange={(e) =>
                    changeExtra(extra.key, { amount: e.target.value })
                  }
                />
              </label>
              <button
                type="button"
                className="icon-button danger-button"
                aria-label={`Удалить доплату ${index + 1}`}
                onClick={() => {
                  setExtras((rows) =>
                    rows.filter((row) => row.key !== extra.key),
                  );
                  setError("");
                }}
              >
                <Trash size={17} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="button compact"
            onClick={() =>
              setExtras((rows) => [
                ...rows,
                { name: "", amount: "", key: id() },
              ])
            }
          >
            <Plus size={16} />
            Добавить доплату
          </button>
        </fieldset>
        <div className="bonus-preview">
          <div>
            <span>
              {extras.length ? "Итого к начислению" : "Ваш бонус с этапа"}
            </span>
            {extras.length > 0 && (
              <small>
                Бонус {money(reward)} + доплаты {money(additional)}
              </small>
            )}
            {locked && <small>Уже получено {money(paid)}</small>}
          </div>
          <strong>{money(total)}</strong>
        </div>
        {locked && (
          <p className="field-hint">
            По этому этапу уже есть поступления. Можно менять доплаты.
          </p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-grid">
          <label>
            Плановое закрытие
            <input
              disabled={locked}
              required
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </label>
          <label>
            Статус
            <select
              disabled={locked}
              value={status}
              onChange={(e) => setStatus(e.target.value as StageStatus)}
            >
              <option value="planned">Запланирован</option>
              <option value="active">В работе</option>
              <option value="closed">Закрыт</option>
            </select>
          </label>
        </div>
        {status === "closed" && (
          <label>
            Фактическая дата закрытия
            <input
              disabled={locked}
              required
              type="date"
              max={today()}
              value={closedDate}
              onChange={(e) => setClosedDate(e.target.value)}
            />
            <span className="field-hint">
              Выплата ожидается{" "}
              {closedDate
                ? dateLabel(nextPayday(closedDate), true)
                : "после выбора даты"}{" "}
              — в ближайшую выплату после закрытия.
            </span>
          </label>
        )}
        <div className="form-footer">
          <button type="button" className="button" onClick={onClose}>
            Отмена
          </button>
          <button className="button primary" disabled={!name.trim()}>
            Сохранить этап
            <Check size={16} />
          </button>
        </div>
      </form>
    </Modal>
  );
}
function PaymentForm({
  data,
  entry,
  onSave,
  onClose,
}: {
  data: Data;
  entry: Entry;
  onSave: (d: Data) => void;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(String(remaining(data, entry)));
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  return (
    <Modal
      title="Отметить получение"
      description={`${entry.title} · ${entry.subtitle}`}
      onClose={onClose}
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            onSave(registerPayment(data, entry, Number(amount), date, note));
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        <div className="bonus-preview">
          <span>Осталось получить</span>
          <strong>{money(remaining(data, entry))}</strong>
        </div>
        <label>
          Полученная сумма, ₽
          <input
            autoFocus
            type="number"
            required
            min="0.01"
            max={remaining(data, entry)}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <span className="field-hint">
            Можно указать часть суммы — остаток останется к выплате.
          </span>
        </label>
        <label>
          Дата получения
          <input
            required
            type="date"
            max={today()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          Комментарий <span className="optional">необязательно</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Например, перевод на карту"
          />
        </label>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="form-footer">
          <button type="button" className="button" onClick={onClose}>
            Отмена
          </button>
          <button className="button primary">
            Подтвердить получение
            <Check size={16} />
          </button>
        </div>
      </form>
    </Modal>
  );
}
export default function App() {
  const [initial] = useState(readInitial);
  const [data, setData] = useState(initial.data);
  const saved = useRef(initial.persisted ? initial.data : null);
  const [storageError, setStorageError] = useState(initial.error);
  const [storageLocked, setStorageLocked] = useState(Boolean(initial.error));
  const [route, setRoute] = useState(
    window.location.hash.slice(1) || "overview",
  );
  const [month, setMonth] = useState(monthOf(today()));
  const [projectModal, setProjectModal] = useState<Project | "new" | null>(
    null,
  );
  const [stageModal, setStageModal] = useState<{
    project: Project;
    stage?: Stage;
  } | null>(null);
  const [paymentModal, setPaymentModal] = useState<Entry | null>(null);
  const [toast, setToast] = useState("");
  const [deletedItems, setDeletedItems] = useState<DeletedItem[]>([]);
  const lastDeleted = deletedItems.at(-1);
  const [hasLegacyBackup, setHasLegacyBackup] = useState(() => {
    try {
      return Boolean(localStorage.getItem(LEGACY_BACKUP_KEY));
    } catch {
      return false;
    }
  });
  const [currentDate, setCurrentDate] = useState(today);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [projectFilter, setProjectFilter] = useState("active");
  const [paymentViewId, setPaymentViewId] = useState(0);
  const [paymentTab, setPaymentTab] = useState("expected");
  const [paymentFilter, setPaymentFilter] = useState<PayoutFilter>("all");
  const [confirmation, setConfirmation] = useState<{
    title: string;
    description: string;
    action: () => void;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const refreshDate = () => setCurrentDate(today());
    const timer = window.setInterval(refreshDate, 60_000);
    window.addEventListener("focus", refreshDate);
    document.addEventListener("visibilitychange", refreshDate);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshDate);
      document.removeEventListener("visibilitychange", refreshDate);
    };
  }, []);
  useEffect(() => {
    const listener = () => {
      setRoute(window.location.hash.slice(1) || "overview");
      setSearch("");
    };
    window.addEventListener("hashchange", listener);
    return () => window.removeEventListener("hashchange", listener);
  }, []);
  useEffect(() => {
    mainRef.current?.focus();
  }, [route]);
  useEffect(() => {
    if (storageLocked || saved.current === data) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      saved.current = data;
      setStorageError("");
    } catch {
      setStorageError(
        "Изменения не удалось сохранить в браузере. Скачайте резервную копию, чтобы не потерять данные.",
      );
    }
  }, [data, storageLocked]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const view = route.split("/")[0];
  const selectedProject = data.projects.find(
    (p) => p.id === route.split("/")[1],
  );
  const overdue = overdueEntries(data);
  const reminders = paymentReminders(data, currentDate);
  const reminderDate = reminders[0]?.date;
  const reminderAmount = sum(
    reminders
      .filter((e) => e.date === reminderDate)
      .map((e) => remaining(data, e)),
  );
  const reminderDays = reminderDate
    ? Math.round(
        (Date.parse(reminderDate) - Date.parse(currentDate)) / 86400000,
      )
    : 0;
  const openPayments: OpenPayments = (
    target,
    tab = "expected",
    filter = "all",
  ) => {
    setMonth(target);
    setPaymentViewId((id) => id + 1);
    setPaymentTab(tab);
    setPaymentFilter(filter);
    navigate("payments");
  };
  const projectList = data.projects.filter(
    (p) =>
      (projectFilter === "all" ||
        (projectFilter === "archive" ? p.archived : !p.archived)) &&
      `${p.name} ${p.client}`
        .toLocaleLowerCase("ru")
        .includes(deferredSearch.toLocaleLowerCase("ru")),
  );
  const notify = (message: string) => setToast(message);
  function deleteProject(project: Project) {
    const stageIds = new Set(project.stages.map((s) => s.id));
    setDeletedItems((items) => [
      ...items,
      {
        kind: "project",
        project,
        index: data.projects.findIndex((p) => p.id === project.id),
        payments: data.payments.filter((p) => stageIds.has(p.entryId)),
      },
    ]);
    setData((d) => removeProject(d, project.id));
    if (selectedProject?.id === project.id) navigate("projects");
  }
  function deletePayment(payment: Payment) {
    setDeletedItems((items) => [
      ...items,
      {
        kind: "payment",
        payment,
        index: data.payments.findIndex((p) => p.id === payment.id),
      },
    ]);
    setData((d) => ({
      ...d,
      payments: d.payments.filter((p) => p.id !== payment.id),
    }));
  }
  function undoDeletion() {
    const item = deletedItems.at(-1);
    if (!item) return;
    try {
      setData(restoreDeleted(data, item));
      setDeletedItems((items) => items.slice(0, -1));
      notify("Запись возвращена");
    } catch {
      notify(
        "Не удалось вернуть запись: связанные данные уже изменились. Отмените новую выплату и попробуйте снова.",
      );
    }
  }
  function updateProject(project: Project) {
    setData((d) => ({
      ...d,
      projects: d.projects.some((p) => p.id === project.id)
        ? d.projects.map((p) => (p.id === project.id ? project : p))
        : [...d.projects, project],
    }));
    setProjectModal(null);
    notify("Проект сохранён");
    navigate(`projects/${project.id}`);
  }
  function updateStage(stage: Stage) {
    if (!stageModal) return;
    setData((d) => ({
      ...d,
      projects: d.projects.map((p) =>
        p.id === stageModal.project.id
          ? {
              ...p,
              stages: p.stages.some((s) => s.id === stage.id)
                ? p.stages.map((s) => (s.id === stage.id ? stage : s))
                : [...p.stages, stage],
            }
          : p,
      ),
    }));
    setStageModal(null);
    notify(
      stage.status === "closed"
        ? "Этап закрыт, вознаграждение добавлено к выплате"
        : "Этап сохранён",
    );
  }
  function exportBackup(key?: string) {
    let content;
    try {
      content = key ? localStorage.getItem(key) : JSON.stringify(data, null, 2);
    } catch {
      notify("Хранилище браузера недоступно");
      return;
    }
    if (!content) {
      notify("Копия недоступна в этом браузере");
      return;
    }
    const url = URL.createObjectURL(
      new Blob([content], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download =
      key === REDESIGN_KEY
        ? "dolya-before-redesign.json"
        : `dolya-backup-${today()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Резервная копия скачана");
  }
  async function importBackup(file: File) {
    try {
      if (file.size > 5_000_000)
        throw new Error("Файл слишком большой. Максимум — 5 МБ.");
      const raw = await file.text();
      const imported = parseBackup(raw);
      setConfirmation({
        title: "Восстановить резервную копию?",
        description: `В копии ${imported.projects.length} проектов и ${imported.payments.length} поступлений. Текущие данные будут заменены. Перед этим можно отменить и скачать их копию.`,
        action: () => {
          setData(prepareData(imported, raw));
          setHasLegacyBackup(Boolean(localStorage.getItem(LEGACY_BACKUP_KEY)));
          setDeletedItems([]);
          setStorageLocked(false);
          setMonth(monthOf(today()));
          notify("Данные восстановлены");
        },
      });
    } catch (e) {
      notify((e as Error).message);
    }
  }
  const monthControl = (
    <div className="month-control">
      <button
        className="icon-button"
        aria-label="Предыдущий месяц"
        onClick={() => setMonth(shiftMonth(month, -1))}
      >
        <CaretLeft size={16} />
      </button>
      <label>
        <CalendarBlank size={16} />
        <span>{monthLabel(month)}</span>
        <input
          aria-label="Выбрать месяц"
          type="month"
          value={month}
          onChange={(e) => {
            if (/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value))
              setMonth(e.target.value);
          }}
        />
      </label>
      <button
        className="icon-button"
        aria-label="Следующий месяц"
        onClick={() => setMonth(shiftMonth(month, 1))}
      >
        <CaretRight size={16} />
      </button>
    </div>
  );
  function projectTable(list: Project[], compact = false) {
    return list.length ? (
      <div className="table-scroll">
        <table className="projects-table">
          <thead>
            <tr>
              <th>Проект</th>
              <th className="numeric">Бюджет этапов</th>
              <th className="numeric">Моя доля</th>
              <th>Этапы</th>
              <th className="numeric">Получено</th>
              <th>
                <span className="sr-only">Действия с проектом</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {list.slice(0, compact ? 4 : undefined).map((p) => {
              const budget = sum(p.stages.map((s) => s.amount));
              const total = sum(p.stages.map(stageReward));
              const paid = sum(p.stages.map((s) => paidFor(data, s.id)));
              const closed = p.stages.filter(
                (s) => s.status === "closed",
              ).length;
              return (
                <tr key={p.id}>
                  <td>
                    <button
                      className="project-name"
                      onClick={() => navigate(`projects/${p.id}`)}
                    >
                      <Avatar project={p} />
                      <span>
                        <strong>{p.name}</strong>
                        <small>{p.client || "Клиент не указан"}</small>
                      </span>
                    </button>
                  </td>
                  <td className="numeric">{money(budget)}</td>
                  <td className="numeric">
                    {money(total)}
                    {!compact && (
                      <small>
                        {p.stages.length
                          ? "с учётом доплат"
                          : `${data.settings.rate}% по умолчанию`}
                      </small>
                    )}
                  </td>
                  <td>
                    <div className="stage-meter">
                      <span>
                        {closed} из {p.stages.length} закрыто
                      </span>
                      <div>
                        {p.stages.map((s) => (
                          <i
                            key={s.id}
                            className={
                              s.status === "closed"
                                ? "done"
                                : s.status === "active"
                                  ? "working"
                                  : ""
                            }
                          />
                        ))}
                      </div>
                    </div>
                  </td>
                  <td className="numeric">{money(paid)}</td>
                  <td>
                    <div className="row-actions">
                      <button
                        className="icon-button"
                        aria-label={`Открыть ${p.name}`}
                        onClick={() => navigate(`projects/${p.id}`)}
                      >
                        <ArrowUpRight size={18} />
                      </button>
                      {!compact && (
                        <button
                          className="icon-button danger-button"
                          aria-label={`Удалить проект ${p.name}`}
                          title="Удалить проект вместе с этапами и поступлениями"
                          onClick={() => deleteProject(p)}
                        >
                          <Trash size={18} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    ) : (
      <Empty
        title="Здесь будут ваши проекты"
        action={
          <button className="button" onClick={() => setProjectModal("new")}>
            <Plus size={16} />
            Добавить проект
          </button>
        }
      >
        Добавьте проект и разбейте его бюджет на этапы.
      </Empty>
    );
  }

  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current?.focus();
        }}
      >
        К содержимому
      </a>
      <Navigation
        data={data}
        view={view}
        overdue={overdue}
        reminders={reminders}
        storageError={storageError}
        onExport={() => exportBackup(storageLocked ? STORAGE_KEY : undefined)}
        onPayments={openPayments}
      />
      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className="main-content"
      >
        {(storageError || initial.snapshotFailed) && (
          <div className="error-banner" role="alert">
            <Info size={20} />
            <span>
              {storageError ||
                "Браузер не смог создать дополнительную копию. Скачайте данные перед изменениями."}
            </span>
            <button
              className="text-button"
              onClick={() =>
                exportBackup(storageLocked ? STORAGE_KEY : undefined)
              }
            >
              Скачать копию
            </button>
          </div>
        )}
        {reminderDate && (
          <section
            className="payment-reminder"
            aria-label="Напоминание о выплате"
          >
            <BellRinging size={24} aria-hidden="true" />
            <div aria-live="polite" aria-atomic="true">
              <strong>
                {reminderDays === 0
                  ? "Сегодня"
                  : reminderDays === 1
                    ? "Завтра"
                    : "Через 2 дня"}{" "}
                — выплата {money(reminderAmount)}
              </strong>
              <p>
                По плану {dateLabel(reminderDate, true)}. Проверьте поступление
                и отметьте получение в CRM.
              </p>
            </div>
            <button
              className="text-button"
              onClick={() =>
                openPayments(monthOf(reminderDate), "expected", "unpaid")
              }
            >
              Посмотреть выплаты <ArrowRight size={16} aria-hidden="true" />
            </button>
          </section>
        )}

        {view === "overview" && (
          <Overview
            data={data}
            month={month}
            currentDate={currentDate}
            monthControl={monthControl}
            onMonth={setMonth}
            overdue={overdue}
            onPayments={openPayments}
            onNew={() => setProjectModal("new")}
            projectTable={projectTable(
              data.projects.filter((p) => !p.archived),
              true,
            )}
          />
        )}
        {view === "projects" && !selectedProject && (
          <>
            <div className="page-heading">
              <h1>Мои проекты</h1>
              <button
                className="button primary"
                onClick={() => setProjectModal("new")}
              >
                <Plus size={17} />
                Новый проект
              </button>
            </div>
            <div className="list-toolbar">
              <div className="tabs">
                {[
                  ["active", "Активные"],
                  ["archive", "Архив"],
                  ["all", "Все проекты"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={projectFilter === value ? "active" : ""}
                    onClick={() => setProjectFilter(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label className="search-input">
                <MagnifyingGlass size={17} />
                <input
                  aria-label="Поиск проектов"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Найти проект или клиента"
                />
              </label>
            </div>
            <section className="panel">
              <div className="section-header">
                <h2>
                  {projectList.length}{" "}
                  {projectList.length === 1 ? "проект" : "проектов"}
                </h2>
                <span className="subtle">Суммы по всем этапам проекта</span>
              </div>
              {projectList.length ? (
                projectTable(projectList)
              ) : (
                <Empty
                  title={
                    search
                      ? "Проекты не найдены"
                      : projectFilter === "archive"
                        ? "В архиве пока пусто"
                        : "Добавим первый проект?"
                  }
                  action={
                    projectFilter !== "archive" && !search ? (
                      <button
                        className="button primary"
                        onClick={() => setProjectModal("new")}
                      >
                        <Plus size={16} />
                        Добавить проект
                      </button>
                    ) : undefined
                  }
                >
                  {search
                    ? "Попробуйте другое название или имя клиента."
                    : "Все бюджеты и этапы будут собраны здесь."}
                </Empty>
              )}
            </section>
          </>
        )}

        {view === "projects" && selectedProject && (
          <>
            <button
              className="back-button"
              onClick={() => navigate("projects")}
            >
              <ArrowLeft size={16} />
              Все проекты
            </button>
            <div className="page-heading project-heading">
              <div className="project-title">
                <Avatar project={selectedProject} />
                <div>
                  <div className="eyebrow">
                    {selectedProject.client || "Мой проект"}
                    {selectedProject.archived && " · В архиве"}
                  </div>
                  <h1>{selectedProject.name}</h1>
                </div>
              </div>
              <div className="heading-actions">
                <button
                  className="button"
                  onClick={() => setProjectModal(selectedProject)}
                >
                  <PencilSimple size={16} />
                  Редактировать
                </button>
                <button
                  className="button danger-button"
                  aria-label={`Удалить проект ${selectedProject.name}`}
                  title="Удалить проект вместе с этапами и поступлениями"
                  onClick={() => deleteProject(selectedProject)}
                >
                  <Trash size={16} />
                  Удалить проект
                </button>
                <button
                  className="button primary"
                  onClick={() => setStageModal({ project: selectedProject })}
                >
                  <Plus size={16} />
                  Добавить этап
                </button>
              </div>
            </div>
            <div className="project-meta">
              {selectedProject.sheetUrl ? (
                <a
                  href={selectedProject.sheetUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <FileText size={17} />
                  Открыть бюджет в Google Таблицах
                  <ArrowSquareOut size={15} />
                </a>
              ) : (
                <button
                  className="text-button"
                  onClick={() => setProjectModal(selectedProject)}
                >
                  <Plus size={15} />
                  Прикрепить Google-таблицу
                </button>
              )}
              <span>Бонус начисляется после закрытия этапа</span>
            </div>
            {selectedProject.note && (
              <p className="project-note">{selectedProject.note}</p>
            )}
            <section className="metrics project-metrics">
              <div className="metric lead">
                <span>Бюджет проекта</span>
                <strong>
                  {money(sum(selectedProject.stages.map((s) => s.amount)))}
                </strong>
                <small>Сумма бюджетов всех этапов</small>
              </div>
              <div className="metric">
                <span>Моя доля за проект</span>
                <strong>
                  {money(sum(selectedProject.stages.map(stageReward)))}
                </strong>
                <small>Бонусы и доплаты за этапы</small>
              </div>
              <div className="metric">
                <span>Получено бонусов</span>
                <strong>
                  {money(
                    sum(selectedProject.stages.map((s) => paidFor(data, s.id))),
                  )}
                </strong>
                <small>Фактические поступления</small>
              </div>
            </section>
            <section className="panel">
              <div className="section-header">
                <h2>
                  Этапы проекта{" "}
                  <span className="count">{selectedProject.stages.length}</span>
                </h2>
                <span className="subtle">
                  Закройте этап, чтобы начислить бонус
                </span>
              </div>
              {selectedProject.stages.length ? (
                <div className="table-scroll">
                  <table className="stages-table">
                    <thead>
                      <tr>
                        <th>Этап</th>
                        <th className="numeric">Бюджет</th>
                        <th className="numeric">Вознаграждение</th>
                        <th>Статус</th>
                        <th>Дата выплаты</th>
                        <th>Действие</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedProject.stages.map((s, i) => {
                        const e = findEntry(data, s.id)!;
                        const paid = paidFor(data, s.id);
                        return (
                          <tr key={s.id}>
                            <td>
                              <span className="stage-name">
                                <span className="stage-index">
                                  {String(i + 1).padStart(2, "0")}
                                </span>
                                <span>
                                  <strong>{s.name}</strong>
                                  <small>
                                    Плановое закрытие: {dateLabel(s.dueDate)}
                                  </small>
                                </span>
                              </span>
                            </td>
                            <td className="numeric">{money(s.amount)}</td>
                            <td className="numeric">
                              {money(stageReward(s))}
                              <small>{s.rate}% от бюджета</small>
                              {s.extras?.map((extra, i) => (
                                <small className="stage-extra" key={i}>
                                  {extra.name} +{money(extra.amount)}
                                </small>
                              ))}
                            </td>
                            <td>
                              <span
                                className={`badge ${s.status === "closed" ? "success" : "neutral"}`}
                              >
                                {s.status === "closed" ? (
                                  <Check size={12} />
                                ) : (
                                  <span />
                                )}
                                {statusLabels[s.status]}
                              </span>
                            </td>
                            <td>
                              {dateLabel(e.date)}
                              <small>
                                {e.eligible
                                  ? paid
                                    ? `Получено ${money(paid)}`
                                    : "Бонус начислен"
                                  : "Предварительно"}
                              </small>
                            </td>
                            <td>
                              <div className="row-actions">
                                {s.status !== "closed" ? (
                                  <button
                                    className="button compact"
                                    onClick={() =>
                                      setStageModal({
                                        project: selectedProject,
                                        stage: {
                                          ...s,
                                          status: "closed",
                                          closedDate: today(),
                                        },
                                      })
                                    }
                                  >
                                    Закрыть этап
                                    <Check size={14} />
                                  </button>
                                ) : remaining(data, e) > 0 ? (
                                  <button
                                    className="button compact"
                                    onClick={() => setPaymentModal(e)}
                                  >
                                    Получить
                                    <ArrowDownLeft size={14} />
                                  </button>
                                ) : (
                                  <span className="received-label">
                                    <CheckCircle size={16} />
                                    Получено
                                  </span>
                                )}
                                <button
                                  className="icon-button"
                                  aria-label={`Редактировать этап ${s.name}`}
                                  onClick={() =>
                                    setStageModal({
                                      project: selectedProject,
                                      stage: s,
                                    })
                                  }
                                >
                                  <PencilSimple size={16} />
                                </button>
                                {!paid && (
                                  <button
                                    className="icon-button"
                                    aria-label={`Удалить этап ${s.name}`}
                                    onClick={() =>
                                      setConfirmation({
                                        title: `Удалить этап «${s.name}»?`,
                                        description:
                                          "Бюджет и бонус этого этапа будут исключены из проекта. Полученных выплат у этапа нет.",
                                        action: () => {
                                          setData((d) => ({
                                            ...d,
                                            projects: d.projects.map((p) =>
                                              p.id === selectedProject.id
                                                ? {
                                                    ...p,
                                                    stages: p.stages.filter(
                                                      (stage) =>
                                                        stage.id !== s.id,
                                                    ),
                                                  }
                                                : p,
                                            ),
                                          }));
                                          notify("Этап удалён");
                                        },
                                      })
                                    }
                                  >
                                    <Trash size={16} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty
                  title="Из каких этапов состоит проект?"
                  action={
                    <button
                      className="button"
                      onClick={() =>
                        setStageModal({ project: selectedProject })
                      }
                    >
                      <Plus size={16} />
                      Добавить первый этап
                    </button>
                  }
                >
                  Укажите бюджет этапа — ваша доля посчитается автоматически.
                </Empty>
              )}
            </section>
            <div className="project-footer">
              <p>
                <Info size={16} />
                После первого поступления в этапе можно менять только доплаты.
              </p>
              <button
                className="text-button"
                onClick={() =>
                  setConfirmation({
                    title: selectedProject.archived
                      ? "Вернуть проект в работу?"
                      : "Перенести проект в архив?",
                    description:
                      "Этапы, бонусы и история выплат сохранятся. Архивные проекты доступны во вкладке «Архив».",
                    action: () => {
                      updateProject({
                        ...selectedProject,
                        archived: !selectedProject.archived,
                      });
                    },
                  })
                }
              >
                {selectedProject.archived ? "Вернуть в работу" : "В архив"}
                <FolderSimple size={16} />
              </button>
            </div>
          </>
        )}

        {view === "payments" && (
          <PaymentsView
            key={paymentViewId}
            data={data}
            month={month}
            currentDate={currentDate}
            monthControl={monthControl}
            onMonth={setMonth}
            tab={paymentTab}
            onTab={setPaymentTab}
            filter={paymentFilter}
            onFilter={setPaymentFilter}
            onReceive={setPaymentModal}
            onDelete={deletePayment}
          />
        )}

        {view === "settings" && (
          <>
            <div className="page-heading">
              <h1>Настройки</h1>
            </div>
            <SettingsView
              data={data}
              onSave={(d) => {
                setData(d);
                notify("Настройки сохранены");
              }}
            />
            <div className="settings-section">
              <div>
                <h2>Резервная копия</h2>
                <p>
                  Данные хранятся только в этом браузере. Скачивайте копию,
                  чтобы перенести их на другой компьютер или восстановить после
                  очистки браузера.
                </p>
              </div>
              <div className="settings-card">
                <div className="backup-illustration">
                  <ShieldCheck size={27} />
                  <div>
                    <strong>Ваши данные принадлежат вам</strong>
                    <p>Проекты, этапы и история выплат в одном JSON-файле.</p>
                  </div>
                </div>
                <div className="backup-actions">
                  <button
                    className="button"
                    onClick={() =>
                      exportBackup(storageLocked ? STORAGE_KEY : undefined)
                    }
                  >
                    <DownloadSimple size={17} />
                    Скачать копию
                  </button>
                  <button
                    className="button"
                    onClick={() => fileRef.current?.click()}
                  >
                    <UploadSimple size={17} />
                    Восстановить
                  </button>
                  {initial.snapshot && (
                    <button
                      className="button"
                      onClick={() => exportBackup(REDESIGN_KEY)}
                    >
                      <DownloadSimple size={17} />
                      Копия до редизайна
                    </button>
                  )}
                  {hasLegacyBackup && (
                    <button
                      className="button"
                      onClick={() => exportBackup(LEGACY_BACKUP_KEY)}
                    >
                      <DownloadSimple size={17} />
                      Копия до обновления
                    </button>
                  )}
                </div>
                <input
                  hidden
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void importBackup(file);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>
            <div className="settings-section">
              <div>
                <h2>Как считается доход</h2>
              </div>
              <div className="settings-card rules-list">
                <div>
                  <span>01</span>
                  <p>
                    <strong>Оклад — дважды в месяц</strong>Первая часть 1-го,
                    вторая 15-го числа. Факт получения отмечается вручную.
                  </p>
                </div>
                <div>
                  <span>02</span>
                  <p>
                    <strong>Бонус — за закрытый этап</strong>Бюджет этапа × ваша
                    ставка. Плановая выплата — ближайшее 1-е или 15-е, включая
                    день закрытия.
                  </p>
                </div>
                <div>
                  <span>03</span>
                  <p>
                    <strong>Google Таблицы — по ссылке</strong>Прикрепите бюджет
                    к проекту. Этапы и суммы пока вносятся вручную.
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
        {!["overview", "projects", "payments", "settings"].includes(view) && (
          <Empty
            title="Страница не найдена"
            action={
              <button className="button" onClick={() => navigate("overview")}>
                Перейти к обзору
              </button>
            }
          >
            Откройте нужный раздел в меню.
          </Empty>
        )}
      </main>
      {projectModal && (
        <ProjectForm
          existing={projectModal === "new" ? undefined : projectModal}
          onSave={updateProject}
          onClose={() => setProjectModal(null)}
        />
      )}
      {stageModal && (
        <StageForm
          project={stageModal.project}
          existing={stageModal.stage}
          rate={data.settings.rate}
          paid={stageModal.stage ? paidFor(data, stageModal.stage.id) : 0}
          onSave={updateStage}
          onClose={() => setStageModal(null)}
        />
      )}
      {paymentModal && (
        <PaymentForm
          data={data}
          entry={paymentModal}
          onSave={(d) => {
            setData(d);
            setPaymentModal(null);
            notify("Получение записано. Доход обновлён.");
          }}
          onClose={() => setPaymentModal(null)}
        />
      )}
      {confirmation && (
        <Modal title={confirmation.title} onClose={() => setConfirmation(null)}>
          <p className="confirm-description">{confirmation.description}</p>
          <div className="form-footer">
            <button className="button" onClick={() => setConfirmation(null)}>
              Отмена
            </button>
            <button
              className="button primary"
              onClick={() => {
                confirmation.action();
                setConfirmation(null);
              }}
            >
              Подтвердить
            </button>
          </div>
        </Modal>
      )}
      {lastDeleted && (
        <div
          className="undo-notice"
          role="region"
          aria-label="Удалённые записи"
        >
          <span role="status" aria-live="polite" aria-atomic="true">
            {lastDeleted.kind === "project"
              ? `Проект «${lastDeleted.project.name}» удалён вместе с этапами и поступлениями.`
              : `Выплата ${money(lastDeleted.payment.amount)} удалена. Остаток пересчитан.`}
          </span>
          <button className="text-button" onClick={undoDeletion}>
            <ArrowCounterClockwise size={17} aria-hidden="true" />
            Вернуть
          </button>
          <button
            className="icon-button"
            aria-label="Закрыть сообщение об удалении"
            onClick={() => setDeletedItems([])}
          >
            <X size={18} />
          </button>
        </div>
      )}
      <div
        className={`toast ${toast ? "visible" : ""} ${deletedItems.length ? "above-undo" : ""}`}
        role="status"
        aria-live="polite"
      >
        {toast && (
          <>
            <CheckCircle size={20} />
            <span>{toast}</span>
          </>
        )}
      </div>
    </div>
  );
}

function SettingsView({
  data,
  onSave,
}: {
  data: Data;
  onSave: (d: Data) => void;
}) {
  const current = monthOf(today());
  const plan =
    [...data.settings.salaryPlans]
      .sort((a, b) => b.from.localeCompare(a.from))
      .find((p) => p.from <= current) ?? data.settings.salaryPlans[0];
  const [name, setName] = useState(data.settings.name);
  const [rate, setRate] = useState(String(data.settings.rate));
  const [first, setFirst] = useState(String(plan.first));
  const [second, setSecond] = useState(String(plan.second));
  const [effectiveMonth, setEffectiveMonth] = useState(shiftMonth(current, 1));
  const [salaryError, setSalaryError] = useState("");
  return (
    <>
      <div className="settings-section">
        <div>
          <h2>Личное пространство</h2>
          <p>
            Название и ставка для новых этапов. Ставки уже созданных этапов
            сохранятся.
          </p>
        </div>
        <form
          className="settings-card form"
          onSubmit={(e) => {
            e.preventDefault();
            onSave({
              ...data,
              settings: {
                ...data.settings,
                name: name.trim(),
                rate: Number(rate),
              },
            });
          }}
        >
          <label>
            Название пространства
            <input
              required
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Бонус по умолчанию, %
            <input
              required
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
            />
          </label>
          <div className="bonus-preview">
            <span>При бюджете этапа 100 000 ₽</span>
            <strong>{money(1000 * (Number(rate) || 0))}</strong>
          </div>
          <button className="button primary" disabled={!name.trim()}>
            Сохранить настройки
            <Check size={16} />
          </button>
        </form>
      </div>
      <div className="settings-section">
        <div>
          <h2>Фиксированная часть</h2>
          <p>
            Сейчас {money(plan.first + plan.second)} в месяц. Изменения
            действуют с будущего месяца и сохраняют историю уже начисленных
            выплат.
          </p>
        </div>
        <form
          className="settings-card form"
          onSubmit={(e) => {
            e.preventDefault();
            if (
              data.payments.some(
                (payment) =>
                  payment.entryId.startsWith("salary-") &&
                  payment.entryId.slice(7, 14) >= effectiveMonth,
              )
            ) {
              setSalaryError(
                "На этот или последующие месяцы уже записаны поступления оклада. Сначала отмените их в истории выплат или выберите более поздний месяц.",
              );
              return;
            }
            setSalaryError("");
            onSave({
              ...data,
              settings: {
                ...data.settings,
                salaryPlans: [
                  ...data.settings.salaryPlans.filter(
                    (p) => p.from !== effectiveMonth,
                  ),
                  {
                    from: effectiveMonth,
                    first: Number(first),
                    second: Number(second),
                  },
                ],
              },
            });
          }}
        >
          <div className="form-grid">
            <label>
              1-го числа, ₽
              <input
                required
                type="number"
                min="0"
                max="100000000"
                step="0.01"
                value={first}
                onChange={(e) => setFirst(e.target.value)}
              />
            </label>
            <label>
              15-го числа, ₽
              <input
                required
                type="number"
                min="0"
                max="100000000"
                step="0.01"
                value={second}
                onChange={(e) => setSecond(e.target.value)}
              />
            </label>
          </div>
          <label>
            Применить с месяца
            <input
              required
              type="month"
              min={shiftMonth(current, 1)}
              value={effectiveMonth}
              onChange={(e) => setEffectiveMonth(e.target.value)}
            />
          </label>
          <div className="bonus-preview">
            <span>Всего в месяц</span>
            <strong>
              {money((Number(first) || 0) + (Number(second) || 0))}
            </strong>
          </div>
          {data.settings.salaryPlans
            .filter((p) => p.from > current)
            .map((p) => (
              <p key={p.from} className="field-hint">
                С {monthLabel(p.from).toLocaleLowerCase("ru")}: {money(p.first)}{" "}
                + {money(p.second)}
              </p>
            ))}
          {salaryError && (
            <p className="form-error" role="alert">
              {salaryError}
            </p>
          )}
          <button className="button primary">
            Сохранить условия
            <Check size={16} />
          </button>
        </form>
      </div>
    </>
  );
}
