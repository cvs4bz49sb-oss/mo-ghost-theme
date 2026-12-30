// MOOS module: Analytics, the Mere O Daily section. How many people get the weekday morning email, who joins and leaves,
// who they are, how it compares with the Weekly Digest, and how each send did. Data: meta/analytics-daily, which mo-admin writes itself from Kit at five past
// every hour (workers admin/lib/moos-daily-stats.js has the shape), so it does not wait for the sync.
// Registers as M.analyticsDaily; parts/analytics.js lists the section and lends its card helpers as M.an.
const M = window.MOOS;
const { h, fmt, lineChart, asDate } = M;

const pct = n => n == null ? "" : `${Number(n).toFixed(1).replace(/\.0$/, "")}%`;
const longDay = d => asDate(d).toLocaleDateString("en-US", { month: "long", day: "numeric" });
const shortDay = d => asDate(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const DAY = 0, SIZE = 1, JOINED = 2, LEFT = 3;                      // a row of days
const SENT_ON = 1, SUBJECT = 2, DELIVERED = 3, OPEN = 4, CLICK = 5, UNSUBS = 6;  // a row of sends
let limit = 15;

// A rate over several sends, each counted by how many people it reached; null when none has one
function rate(sends, i) {
  const known = sends.filter(s => s[i] != null && s[DELIVERED]), n = known.reduce((a, s) => a + s[DELIVERED], 0);
  return n ? known.reduce((a, s) => a + s[i] * s[DELIVERED], 0) / n : null;
}
const shown = (A, value, label, show, prev) => value == null
  ? h("div", {}, h("span", { class: "big md" }, "–"), h("span", { class: "lbl" }, label)) : A.figure(value, label, show, prev);

// Daily to Weekly with the smaller side as 1. No ratio when either side has nobody.
function ratio(daily, weekly) {
  if (!daily || !weekly) return "None yet";
  const n = x => x >= 10 ? fmt(Math.round(x)) : x.toFixed(1).replace(/\.0$/, "");
  return daily > weekly ? `${n(daily / weekly)} to 1` : `1 to ${n(weekly / daily)}`;
}
// The Daily against the Weekly Digest three ways: the whole lists, what people pick when they sign up, and who goes on to pay
function versus(A, active, { list, picks } = {}) {
  if (list == null && !picks) return null;
  const top = [], rows = [];
  const row = (name, note, daily, weekly, r) => rows.push([h("div", {}, name, note ? h("div", { class: "lbl" }, note) : null), daily, weekly, r]);
  const add = (name, note, daily, weekly, r) => { top.push(h("div", {}, h("span", { class: "big md" }, r), h("span", { class: "lbl" }, name))); row(name, note, daily, weekly, r); };
  if (list != null) add("Total Ratio", "Everyone on each list now", fmt(active), fmt(list), ratio(active, list));
  if (picks) {
    const { daily: d, weekly: w } = picks, dAll = d.fresh + d.already, wAll = w.fresh + w.already, all = dAll + wAll;
    const share = n => all ? `${fmt(n)} (${Math.round(n / all * 100)}%)` : "0";
    add("Conversion Ratio", `Picked at signup since ${longDay(picks.since)} and still subscribed`, share(dAll), share(wAll), ratio(dAll, wAll));
    row("Conversion, new subscribers", "", fmt(d.fresh), fmt(w.fresh), ratio(d.fresh, w.fresh));
    row("Conversion, already on the list", "Includes picks on the email preferences page", fmt(d.already), fmt(w.already), ratio(d.already, w.already));
    const paid = s => s.could ? s.became / s.could : 0, said = s => `${pct(paid(s) * 100)} (${fmt(s.became)} of ${fmt(s.could)})`;
    add("Member Conversion Ratio", d.became && w.became ? "Picked one without a membership, and is a paid member now"
      : "Picked one without a membership, and is a paid member now. The ratio needs a new member on both sides", said(d), said(w), ratio(paid(d), paid(w)));
  }
  return h("section", { class: "card site s12 rise" }, h("h2", {}, "Daily to Weekly"), h("div", { class: "figures" }, top),
    A.table(["", "Daily", "Weekly", "Daily to Weekly"], rows, { widths: ["minmax(0, 1fr)", "120px", "120px", "120px"], phone: [0, 1, 2] }));
}

M.analyticsDaily = function (P, range) {
  const A = M.an, D = A?.doc("analytics-daily", "days");
  if (!A) return null;
  if (!D?.now) return [A.scard("s12", "Mere O Daily", A.none("No numbers yet. MOOS reads them from Kit at five past every hour."))];

  const { now } = D, days = A.inRange(D.days, range), sized = days.filter(r => r[SIZE] != null);
  const joined = A.tot(days, JOINED), wasJoined = A.prevSum(D.days, range, JOINED);
  const wholly = D.since <= range[0], left = A.tot(days, LEFT), wasLeft = wholly ? A.prevSum(D.days, range, LEFT, D.since) : null;
  const size = h("section", { class: "card site s12 rise" }, h("div", { class: "figures" },
      A.figure(now.active, "Subscribers now", fmt, A.startOf(D.days.map(r => [r[DAY], r[SIZE]]), range[0])),
      A.figure(joined, "Signed up this period", fmt, wasJoined),
      sized.length ? A.figure(left, wholly ? "Left this period" : `Left since ${longDay(D.since)}`, fmt, wasLeft) : null,
      now.off ? A.figure(now.off, "Signed up, but off all email now") : null),
    lineChart(sized.map(r => r[DAY]), sized.map(r => r[SIZE]), fmt, { fit: true })
      || A.none(D.since > range[1] ? "No list size on record for this period" : `List size is recorded from ${longDay(D.since)}. The line needs two days.`));

  const signups = A.scard("s12", days.length > 45 ? "Signups by week" : "Signups by day", A.bars(days, [["Signups", r => r[JOINED], "var(--accent)"]], "Mere O Daily signups"));

  const of = { total: now.active }, some = rows => rows.filter(r => r[1]);
  const people = now.free == null ? [] : [
    A.scard("s6", "Who gets it", A.ranked(some([["Free subscribers", now.free], ["Paid members", now.paid], ["Complimentary and gift members", now.comped]]), of)),
    A.scard("s6", "Other newsletters they get", A.ranked(some([["Weekly Digest", now.weekly], ["Daily Liturgy", now.liturgy], ["Neither", now.only]]), of)),
    A.scard("s6", "New or already on the list", A.ranked(some([["New to Mere O", now.fresh], ["Already on the list", now.already]]), of)),
    A.scard("s6", "Where the new ones signed up", A.ranked(D.sources, { total: now.fresh, empty: "No new readers yet" })),
  ];

  const host = h("section", { class: "card site s12 rise" });
  const mail = [...A.inRange(D.sends.map(s => [s[SENT_ON], s]), range)].map(r => r[1]).reverse();
  const paint = () => M.put(host, h("h2", {}, "Sends"),
    mail.length ? [h("div", { class: "figures" }, A.figure(mail.length, "Sends"), A.figure(A.tot(mail, DELIVERED), "Emails delivered"),
        shown(A, rate(mail, OPEN), "Open rate", pct), shown(A, rate(mail, CLICK), "Click rate", pct), A.figure(A.tot(mail, UNSUBS), "Unsubscribes")),
      A.table(["Subject", "Date", "Delivered", "Opened", "Clicked", "Unsubscribed"],
        mail.slice(0, limit).map(s => [h("span", { class: "t" }, s[SUBJECT]), shortDay(s[SENT_ON]), fmt(s[DELIVERED]), pct(s[OPEN]), pct(s[CLICK]), fmt(s[UNSUBS])]),
        { widths: ["minmax(0, 1fr)", "72px", "92px", "84px", "84px", "116px"], phone: [0, 1, 3] }),
      A.moreButton(mail.length - limit, () => { limit += 30; paint(); })]
      : A.none(D.first ? "No sends in this period" : "None yet. Each one shows here within the hour after it goes out."));
  paint();
  return [size, versus(A, now.active, D.versus), signups, ...people, host];
};
