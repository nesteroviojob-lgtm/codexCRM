import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Clock,
  Plus,
  Wallet,
} from "@phosphor-icons/react";
import {
  dateLabel,
  entries,
  findEntry,
  incomeForMonth,
  money,
  monthOf,
  monthLabel,
  nextPaymentPlan,
  paidFor,
  remaining,
  round,
  shiftMonth,
} from "./domain";
import type { Data, Entry, IncomeMode } from "./domain";
import type { PayoutFilter } from "./payouts";

export type OpenPayments = (
  month: string,
  tab?: "expected" | "history",
  filter?: PayoutFilter,
) => void;
interface Props {
  data: Data;
  month: string;
  currentDate: string;
  monthControl: ReactNode;
  onMonth: (month: string) => void;
  onPayments: OpenPayments;
  onNew: () => void;
  projectTable: ReactNode;
  overdue: Entry[];
}

function Drill({ label, action }: { label: string; action: () => void }) {
  return (
    <button
      className="circle drill"
      aria-label={label}
      title={label}
      onClick={action}
    >
      <ArrowUpRight size={19} />
    </button>
  );
}

function Engraving() {
  return (
    <svg
      className="engraving"
      viewBox="0 0 360 200"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      {Array.from({ length: 42 }, (_, i) => (
        <path
          key={i}
          d={
            "M " +
            (64 + i * 3) +
            " 225 C 208 " +
            (94 - i * 1.6) +
            ", 282 " +
            (241 - i * 4) +
            ", 390 " +
            (32 - i * 2.7)
          }
          stroke="currentColor"
          strokeWidth=".85"
        />
      ))}
    </svg>
  );
}

const shortMonth = (m: string) => monthLabel(m).slice(0, 3);
const axisNumber = new Intl.NumberFormat("ru-RU", {
  notation: "compact",
  maximumFractionDigits: 2,
});

function IncomeChart({
  data,
  month,
  currentDate,
  onMonth,
}: Pick<Props, "data" | "month" | "currentDate" | "onMonth">) {
  const current = monthOf(currentDate);
  const [mode, setMode] = useState<IncomeMode>(
    data.payments.length && month <= current ? "received" : "plan",
  );
  const [hover, setHover] = useState("");
  const [start, setStart] = useState(() => {
    const first = data.settings.startMonth;
    return mode === "plan" && first <= month && first > shiftMonth(month, -5)
      ? first
      : shiftMonth(month, -5);
  });
  const end = shiftMonth(start, 5);
  // Keep the selected month visible even when changed with the date picker.
  useEffect(() => {
    setStart((first) =>
      month < first
        ? month
        : month > shiftMonth(first, 5)
          ? shiftMonth(month, -5)
          : first,
    );
    if (month > current) setMode("plan");
  }, [month, current]);
  const series = Array.from({ length: 6 }, (_, i) =>
    incomeForMonth(data, shiftMonth(start, i), mode),
  );
  const projected = series.some((p) => p.projectedBonus > 0);
  const peak = Math.max(1, ...series.map((p) => p.total));
  const unit = Math.pow(10, Math.floor(Math.log10(peak / 4)));
  const max = 2 * Math.ceil(peak / 2 / unit) * unit;
  const percentage = (n: number) => (100 * n) / max + "%";
  const active = series.some((p) => p.month === hover) ? hover : month;
  function move(direction: number) {
    const target = shiftMonth(month, direction);
    setStart(shiftMonth(start, direction));
    onMonth(target);
  }
  return (
    <section className="panel trend" aria-label="Динамика дохода">
      <div className="section-header">
        <h2>Динамика дохода</h2>
        <div
          className="tabs chart-tabs"
          role="group"
          aria-label="Режим графика"
        >
          {(["received", "plan"] as const).map((value) => (
            <button
              key={value}
              className={value === mode ? "active" : ""}
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
            >
              {value === "plan" ? "План" : "Получено"}
            </button>
          ))}
        </div>
      </div>
      <div className="legend">
        <span>
          <i className="dot" />
          Оклад
        </span>
        <span>
          <i className="dot dark" />
          Бонусы
        </span>
        {projected && (
          <span>
            <i className="dot striped" />
            Прогноз
          </span>
        )}
      </div>
      <div
        className="plot"
        role="group"
        aria-label={
          mode === "plan"
            ? "План по месяцам"
            : "Фактические поступления по месяцам"
        }
      >
        {[4, 3, 2, 1, 0].map((tick) => (
          <span
            key={tick}
            className="gridline"
            style={{ bottom: tick * 25 + "%" }}
          >
            {axisNumber.format((max * tick) / 4)}
          </span>
        ))}
        {series.map((item) => {
          const { month: m, salary, bonus, projectedBonus, total } = item;
          const description =
            monthLabel(m) +
            ", " +
            money(total) +
            ". Оклад " +
            money(salary) +
            ", бонусы " +
            money(bonus) +
            (projectedBonus ? ", из них прогноз " + money(projectedBonus) : "");
          return (
            <button
              key={m}
              className={"column" + (active === m ? " highlighted" : "")}
              aria-label={description}
              aria-pressed={m === month}
              title={description}
              onPointerEnter={() => setHover(m)}
              onPointerLeave={() => setHover("")}
              onFocus={() => setHover(m)}
              onBlur={() => setHover("")}
              onClick={() => onMonth(m)}
            >
              {active === m && (
                <span
                  aria-hidden="true"
                  className="amount-tip"
                  style={{ bottom: percentage(total) }}
                >
                  {money(total)}
                </span>
              )}
              <span className="bar" style={{ height: percentage(total) }}>
                {projectedBonus > 0 && (
                  <i className="striped" style={{ flex: projectedBonus }} />
                )}
                {bonus > projectedBonus && (
                  <i
                    className="dark"
                    style={{ flex: round(bonus - projectedBonus) }}
                  />
                )}
                {salary > 0 && <i style={{ flex: salary }} />}
              </span>
              <span className="tick">{shortMonth(m)}</span>
            </button>
          );
        })}
      </div>
      <div className="chart-period">
        <button
          className="icon-button"
          aria-label="Сдвинуть график назад"
          onClick={() => move(-1)}
        >
          <CaretLeft size={15} />
        </button>
        <span>
          {shortMonth(start)}{" "}
          {start.slice(0, 4) !== end.slice(0, 4) && start.slice(0, 4)} —{" "}
          {shortMonth(end)} {end.slice(0, 4)}
        </span>
        <button
          className="icon-button"
          aria-label="Сдвинуть график вперёд"
          onClick={() => move(1)}
        >
          <CaretRight size={15} />
        </button>
      </div>
    </section>
  );
}

function Progress({
  data,
  month,
  onPayments,
}: Pick<Props, "data" | "month" | "onPayments">) {
  const plan = incomeForMonth(data, month, "plan");
  const paid = round(
    entries(data, month).reduce((a, e) => a + paidFor(data, e.id), 0),
  );
  const actual = incomeForMonth(data, month, "received").total;
  const segments = [
    { label: "Получено", value: paid, color: "" },
    {
      label: "К получению",
      value: round(plan.total - paid - plan.projectedBonus),
      color: "pale",
    },
    { label: "Прогноз", value: plan.projectedBonus, color: "dark" },
  ];
  const pct = plan.total ? (100 * paid) / plan.total : 0;
  let offset = 0;
  const gap = segments.filter((s) => s.value > 0).length > 1 ? 0.75 : 0;
  return (
    <section className="panel progress">
      <div className="section-header">
        <h2>Выполнение плана</h2>
        <Drill
          label="Выплаты за выбранный месяц"
          action={() => onPayments(month)}
        />
      </div>
      <div className="ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          {!plan.total && (
            <circle
              cx="60"
              cy="60"
              r="51"
              pathLength="100"
              className="empty-ring"
            />
          )}
          {segments.map((s) => {
            if (!s.value || !plan.total) return null;
            const size = (100 * s.value) / plan.total;
            const from = offset;
            offset += size;
            const length = size - Math.min(gap, size / 3);
            return (
              <circle
                key={s.label}
                className={s.color}
                cx="60"
                cy="60"
                r="51"
                pathLength="100"
                strokeDasharray={length + " " + (100 - length)}
                strokeDashoffset={-from}
              />
            );
          })}
        </svg>
        <strong>
          {plan.total
            ? (paid < plan.total ? Math.min(99, Math.round(pct)) : 100) + "%"
            : "—"}
        </strong>
        <small>{plan.total ? "получено" : "нет плана"}</small>
      </div>
      <dl>
        {segments.map((s) => (
          <div key={s.label}>
            <dt>
              <i className={"dot " + s.color} />
              {s.label}
            </dt>
            <dd>{money(s.value)}</dd>
          </div>
        ))}
      </dl>
      {actual !== paid && (
        <button
          className="text-button actual"
          onClick={() => onPayments(month, "history")}
        >
          По дате поступления {money(actual)} <ArrowRight />
        </button>
      )}
    </section>
  );
}

function Receipts({
  data,
  month,
  onPayments,
}: Pick<Props, "data" | "month" | "onPayments">) {
  const recent = [...data.payments]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);
  return (
    <section className="panel receipts">
      <div className="section-header">
        <h2>Последние поступления</h2>
        <Drill
          label="История поступлений"
          action={() =>
            onPayments(
              recent.length ? monthOf(recent[0].date) : month,
              "history",
            )
          }
        />
      </div>
      {recent.length ? (
        recent.map((payment) => {
          const entry = findEntry(data, payment.entryId);
          return (
            <button
              className="receipt"
              key={payment.id}
              onClick={() => onPayments(monthOf(payment.date), "history")}
            >
              <span className="in-icon">
                <ArrowDownLeft size={18} />
              </span>
              <span>
                <strong>
                  {entry?.type === "salary"
                    ? "Оклад"
                    : (entry?.title ?? "Бонус")}
                </strong>
                <small>
                  {dateLabel(payment.date, true)} {payment.date.slice(0, 4)}
                </small>
              </span>
              <b>+{money(payment.amount)}</b>
            </button>
          );
        })
      ) : (
        <div className="empty">
          <ArrowDownLeft size={30} />
          <h3>Поступлений пока нет</h3>
          <button className="text-button" onClick={() => onPayments(month)}>
            Отметить получение <ArrowRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}

export default function Overview({
  data,
  month,
  currentDate,
  monthControl,
  onMonth,
  onNew,
  onPayments,
  projectTable,
  overdue,
}: Props) {
  const current = monthOf(currentDate);
  const plan = incomeForMonth(data, month, "plan");
  const next = nextPaymentPlan(data, currentDate);
  const overdueSum = round(
    overdue.reduce((sum, e) => sum + remaining(data, e), 0),
  );
  const activeCount = data.projects.filter((p) => !p.archived).length;
  return (
    <>
      <div className="page-heading overview-heading">
        <h1>Обзор доходов</h1>
        <div className="heading-actions">
          {month !== current && (
            <button
              className="text-button reset-month"
              onClick={() => onMonth(current)}
            >
              Текущий месяц
            </button>
          )}
          {monthControl}
          <button className="button primary" onClick={onNew}>
            <Plus size={19} />
            Новый проект
          </button>
        </div>
      </div>
      <div className="dashboard">
        <section className="panel plan-card">
          <Engraving />
          <div className="section-header">
            <h2>
              <Wallet size={22} />
              План на месяц
            </h2>
            <Drill
              label="Открыть план выплат"
              action={() => onPayments(month)}
            />
          </div>
          <strong className="hero-amount">{money(plan.total)}</strong>
          <dl>
            <div>
              <dt>Оклад</dt>
              <dd>{money(plan.salary)}</dd>
            </div>
            <div>
              <dt>Бонусы</dt>
              <dd>{money(plan.bonus)}</dd>
            </div>
          </dl>
        </section>
        <section className="panel upcoming">
          <div className="section-header">
            <h2>Ближайшая выплата</h2>
            <Drill
              label="Перейти к предстоящим выплатам"
              action={() =>
                onPayments(
                  next.date ? monthOf(next.date) : month,
                  "expected",
                  "unpaid",
                )
              }
            />
          </div>
          {next.date ? (
            <>
              <strong className="next-amount">{money(next.amount)}</strong>
              <div className="next-date">
                <CalendarBlank size={16} />
                {dateLabel(next.date, true)} {next.date.slice(0, 4)}
              </div>
              <p>
                Оклад {money(next.salary)} · Бонусы {money(next.bonus)}
                {next.projectedBonus > 0 && (
                  <small>Из них прогноз {money(next.projectedBonus)}</small>
                )}
              </p>
            </>
          ) : (
            <p>Предстоящих выплат нет</p>
          )}
        </section>
        <IncomeChart
          data={data}
          month={month}
          currentDate={currentDate}
          onMonth={onMonth}
        />
        <Progress data={data} month={month} onPayments={onPayments} />
        {overdueSum > 0 && (
          <button
            className="overdue"
            onClick={() => onPayments(month, "expected", "overdue")}
          >
            <Clock size={19} />
            Ожидают получения за все месяцы <b>{money(overdueSum)}</b>
            <ArrowRight size={17} />
          </button>
        )}
        <section className="panel my-projects">
          <div className="section-header">
            <h2>
              Мои проекты <span className="count">{activeCount}</span>
            </h2>
            <a className="text-button" href="#projects">
              Все проекты <ArrowRight size={16} />
            </a>
          </div>
          {projectTable}
        </section>
        <Receipts data={data} month={month} onPayments={onPayments} />
      </div>
    </>
  );
}
