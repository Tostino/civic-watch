import Link from "next/link";

import { BodyPicker } from "@/components/browse/BodyPicker";
import { Collection } from "@/components/browse/Collection";
import { DividedSection, MoreWays } from "@/components/browse/Entryways";
import { Issues } from "@/components/browse/Issues";
import { LatestVotes } from "@/components/browse/LatestVotes";
import { TimeAxis } from "@/components/browse/TimeAxis";
import { SearchBox } from "@/components/search/SearchBox";
import { ApiError, getBodies, getHighlights, getIssues, getMeetings, getOverview } from "@/lib/api";
import { duration, isoWeekday, meetingDate } from "@/lib/format";
import type { MeetingRow as MeetingRowData } from "@/lib/types";
import s from "./browse.module.css";

/*
 *  `/` - the archive as an object, not a search box on a photo.
*/

type Props = {
  searchParams: Promise<{
    body?: string; year?: string; month?: string; axis?: string; open?: string;
  }>;
};

/** How many of the latest meetings the page opens on. Eight is what stands
 *  beside the disagreements without either column scrolling the other off. */
const LATEST = 8;

const YEAR = /^\d{4}$/;
const MONTH = /^\d{4}-\d{2}$/;

/* The one page the root layout used to speak for. See layout.tsx. */
export const metadata = {
  alternates: { canonical: "/" },
  openGraph: { url: "/" },
};

export default async function BrowsePage({ searchParams }: Props) {
  const q = await searchParams;
  const body = q.body || undefined;
  // Validated rather than trusted: these reach a LIKE pattern, and a junk
  // value should narrow to nothing visibly rather than widen silently.
  const year = q.year && YEAR.test(q.year) ? q.year : undefined;
  const month = q.month && MONTH.test(q.month) ? q.month : undefined;
  // How much of the axis is open. In the URL like everything else here, so an
  // expanded axis is a link somebody can send and it survives script being
  // off - which a disclosure widget would not, and which matters more than
  // usual on the page a stranger arrives at first.
  const axis = q.axis === "all" ? "all" : undefined;
  // Which broad subjects are showing what they narrow into. Same reasoning as
  // `axis`: in the URL, so it is a link somebody can send and it survives
  // script being off. Comma-separated because more than one may be open, and
  // capped so a hand-made URL cannot make the section unbounded.
  const open = (q.open || "")
    .split(",")
    .map((v) => v.trim())
    .filter((v) => /^[a-z0-9-]{1,60}$/.test(v))
    .slice(0, 6);
  const filtered = Boolean(year || month);

  const [bodies, overview, issues, highlights, page] = await Promise.all([
    getBodies(),
    getOverview(body),
    // Archive-wide, and so is the heading over it: these are the county's
    // subjects, not this month's. Dropped under a date filter for the same
    // reason the entryways are.
    //
    // A 404 here means the API is older than this page and has no /api/issues
    // - the UI and the Python server are deployed separately and restart
    // separately. That is a missing section, not a broken archive, and the
    // other five panels are unaffected, so it degrades rather than taking the
    // route down. Anything else is a real fault and still throws.
    filtered
      ? null
      : getIssues().catch((e: unknown) => {
          if (e instanceof ApiError && e.status === 404) return null;
          throw e;
        }),
    // Only when there is nothing narrower on screen - once a reader has picked
    // a month, three archive-wide lists are noise between them and the answer.
    filtered ? null : getHighlights(60, 60),
    // Past only. The county announces meetings months ahead, so the newest
    // rows in the raw table are events that have not happened - no agenda, no
    // minutes, no recording - and sorting by date puts every one of them above
    // the actual record. CivicClerk splits Past / Coming Up and is right to.
    getMeetings({ body, year, month, when: "past", limit: filtered ? 400 : LATEST * 5 }),
  ]);

  // The first screen lists meetings there is something to open. A third of
  // the newest rows are advisory bodies with no agenda, no minutes and no
  // recording, and each one took a row from a meeting that has all three. The
  // year view still lists every meeting, empty or not.
  const shown = filtered
    ? page.meetings
    : page.meetings.filter((m) => m.items || m.decided || m.videos).slice(0, LATEST);

  // Bodies this archive actually holds something for. The county's portal
  // lists sixteen, most of them advisory committees with nothing behind them.
  const listed = bodies.filter((b) => b.recorded > 0 || b.with_agenda > 0);

  /** Builds a URL that changes one facet and keeps the rest. */
  const href = (next: {
    body?: string; year?: string; month?: string; axis?: string; open?: string;
  }) => {
    const p = new URLSearchParams();
    // `open` arrives as ONE slug to toggle, not as the whole list: a caller
    // that had to send the full set would need to know what else is open,
    // and every row would have to be handed the others.
    const opened =
      next.open === undefined
        ? open
        : next.open === ""
          ? []
          : open.includes(next.open)
            ? open.filter((v) => v !== next.open)
            : [...open, next.open];
    const merged = { body, year, month, axis, ...next, open: opened.join(",") };
    if (merged.body) p.set("body", merged.body);
    if (merged.year) p.set("year", merged.year);
    if (merged.month) p.set("month", merged.month);
    // Carried like the rest: a reader who opened the axis and then picked a
    // body should not have it fold up underneath them.
    if (merged.axis) p.set("axis", merged.axis);
    if (merged.open) p.set("open", merged.open);
    const qs = p.toString();
    return qs ? `/?${qs}` : "/";
  };

  const years = new Map<string, typeof page.meetings>();
  for (const m of page.meetings) {
    const y = m.date.slice(0, 4);
    const bucket = years.get(y);
    if (bucket) bucket.push(m);
    else years.set(y, [m]);
  }

  /** The year the unfiltered sample came from, for the link out of it. */
  const latest = !filtered && page.total > shown.length
    ? page.meetings[0]?.date.slice(0, 4)
    : undefined;

  const listHead = (
    <div className={filtered ? s.listHead : s.cardHead}>
      <h2 className={s.listTitle}>
        {month
          ? meetingDate(`${month}-01`, "long").replace(/^\w+, /, "").replace(/ \d+,/, "")
          : year
            ? year
            : "Latest meetings"}
      </h2>
      {filtered ? (
        <p className={s.count}>
          {page.total.toLocaleString()} {page.total === 1 ? "meeting" : "meetings"}
          {body ? ` · ${body}` : ""}
        </p>
      ) : null}
      {filtered ? (
        <Link href={href({ year: undefined, month: undefined })} className={s.clear}>
          Clear the date filter
        </Link>
      ) : latest ? (
        // Eight rows is a sample, so it has to say where the rest are. The
        // calendar below reaches any month; this reaches the year the sample
        // came from.
        <Link href={href({ year: latest })} className={s.clear}>
          All of {latest} &rarr;
        </Link>
      ) : null}
    </div>
  );

  return (
    <div className={s.page}>
      <header className={s.hero}>
        {/* The picker scopes the whole page, so it sits with the page's name
            rather than inside one panel of it. */}
        <div className={s.heroTop}>
          <h1 className={s.title}>The Pasco County meeting record</h1>
          <BodyPicker bodies={listed} body={body} />
        </div>
        {/* What this is, in one sentence, before anything asks to be read. The
            full count of what is and is not here is the coverage panel
            further down. */}
        <p className={s.lede}>
          {overview.meetings.toLocaleString()} meetings of{" "}
          {body ? `the ${body}` : "the county's boards"}, {overview.first.slice(0, 4)} to{" "}
          {overview.last.slice(0, 4)}: the agendas, the minutes, and{" "}
          {Math.round(overview.seconds / 3600).toLocaleString()} hours of recordings you can
          search by what was said.
        </p>
        {/* Only where the header cannot carry one. Above 48rem the field is in
            the bar, on every page; below it the bar is a full nowrap row, so
            browse keeps its own rather than leaving a phone with nothing but a
            nav link. Both are rendered, exactly one is ever visible, and the
            ids differ because two `id="q"` in a document points the second
            label at the first field. */}
        <div className={s.find}>
          <SearchBox q="" compact id="q-browse" />
        </div>
      </header>

      {filtered ? (
        <>
          <TimeAxis
            months={overview.months}
            year={year}
            month={month}
            body={body}
            initialExpanded={axis === "all"}
          />
          {listHead}
          {[...years.entries()].map(([y, rows]) => (
            <section key={y} className={s.year}>
              {/* Redundant when the filter already names the year. */}
              {month ? null : <h3 className={s.yearHead}>{y}</h3>}
              <ul className={s.list}>
                {rows.map((m) => (
                  <MeetingRow key={m.id} m={m} />
                ))}
              </ul>
            </section>
          ))}
          {!page.meetings.length ? (
            <p className={s.none}>
              No meetings match that filter.{" "}
              <Link href={href({ year: undefined, month: undefined })}>Show all dates</Link>.
            </p>
          ) : null}
        </>
      ) : (
        <>
          {/* THE FIRST SCREEN. What a reader arriving cold can use at once:
              what just happened, and where it was argued over. This used to
              open on five totals, three coverage bars and two charts, with the
              latest meetings 2,000px down - the archive describing itself
              before showing anything it holds. The description is still here,
              below, for the reader who wants it. */}
          {highlights?.latest ? <LatestVotes m={highlights.latest} /> : null}

          <div className={s.now}>
            <section className={s.latest} aria-label="Latest meetings">
              {listHead}
              <ul className={s.list}>
                {shown.map((m) => (
                  <MeetingRow key={m.id} m={m} compact />
                ))}
              </ul>
              {!shown.length ? <p className={s.none}>No meetings yet.</p> : null}
            </section>
            {highlights ? (
              <div className={s.side}>
                <DividedSection d={highlights.divided} fill />
              </div>
            ) : null}
          </div>

          {/* What the county's business is about, then when it met: the two
              ways into the whole archive rather than its newest edge. */}
          {issues ? <Issues d={issues} initialOpen={open} /> : null}

          <TimeAxis
            months={overview.months}
            year={year}
            month={month}
            body={body}
            initialExpanded={axis === "all"}
          />

          {highlights ? <MoreWays h={highlights} /> : null}

          {/* Last, because it is about the archive rather than the county:
              how much of each meeting there is to read. Each meeting carries
              its own coverage, so nobody has to come here first. */}
          <Collection o={overview} body={body} />
        </>
      )}

      {/* "Not yet held" is gone. It rendered four rows of the same
          Metropolitan Planning Organization meeting in January 2027 with no
          agenda, no minutes and no recording, because that is all a scheduled
          meeting has. `bin/forward.sh` is the missing piece; the surface can
          come back when it has something to show. */}
    </div>
  );
}

/** One meeting, and what you will get before you click. `compact` is the
 *  first-screen card, where eight of these stand beside the disagreements. */
function MeetingRow({ m, compact }: { m: MeetingRowData; compact?: boolean }) {
  return (
    <li>
      <Link href={`/meeting/${m.id}`} className={`${s.row} ${compact ? s.rowCompact : ""}`}>
        <span className={s.day}>
          <span className={s.dow}>{isoWeekday(m.date)}</span>
          <span className={s.dnum}>{Number(m.date.slice(8, 10))}</span>
          <span className={s.mon}>{meetingDate(m.date, "short").split(" ")[0]}</span>
        </span>

        <span className={s.main}>
          <span className={s.bodyName}>{m.body}</span>
          <span className={s.cover}>
            {m.items ? <span>{m.items} items</span> : <span className={s.missing}>no agenda</span>}
            {m.decided ? (
              <span>{m.decided} decided</span>
            ) : (
              <span className={s.missing}>no minutes</span>
            )}
            {m.videos ? (
              <span className={s.has}>{duration(m.seconds)} recorded</span>
            ) : (
              <span className={s.missing}>no recording</span>
            )}
          </span>
        </span>

        <span aria-hidden className={s.go}>
          →
        </span>
      </Link>
    </li>
  );
}
