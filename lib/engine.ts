export type Option = { id: string; text: string; explanation: string };
export type Question = { id: string; title: string; category: string; type: "single" | "multiple"; options: Option[]; answer: string[]; explanation: string; source: string; project?: string; sources?: { file: string; page: number; section?: string }[]; revision?: number; demo?: boolean };
export type Stat = { total: number; correct: number; wrong: number; lastAt: string; mistake: boolean };
export type Answer = { selected: string[]; correct: boolean; at: string };
export type Session = { id: string; mode: string; ids: string[]; index: number; draft: string[]; answers: Record<string, Answer>; date: string; createdAt: string };
export type State = { settings: { dailyCount: number; reviewPercent: number }; stats: Record<string, Stat>; favorites: string[]; sessions: Record<string, Session>; activeId: string | null; daily: Record<string, string>; activity: Record<string, { total: number; correct: number }> };
export type Action = { type: string; [key: string]: unknown };
export const emptyState = (): State => ({ settings: { dailyCount: 20, reviewPercent: 20 }, stats: {}, favorites: [], sessions: {}, activeId: null, daily: {}, activity: {} });
export const chinaDate = (date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
export function shuffle<T>(items: T[], random = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
  return result;
}
export function plan(bank: Question[], state: State, random = Math.random) {
  const wanted = state.settings.dailyCount;
  const fresh = shuffle(bank.filter(q => !state.stats[q.id]?.total), random);
  const wrong = shuffle(bank.filter(q => state.stats[q.id]?.mistake), random);
  let reviews = Math.min(Math.round(wanted * state.settings.reviewPercent / 100), wrong.length);
  const freshCount = Math.min(wanted - reviews, fresh.length);
  reviews = Math.min(wanted - freshCount, wrong.length);
  const ids = [...fresh.slice(0, freshCount), ...wrong.slice(0, reviews)].map(q => q.id);
  // 已刷完且没有错题时，允许用已做题复习；始终不重复。
  const used = new Set(ids);
  const fill = shuffle(bank.filter(q => !used.has(q.id)), random).slice(0, wanted - ids.length).map(q => q.id);
  return shuffle([...ids, ...fill], random);
}
export function estimate(bank: Question[], state: State) {
  const remaining = bank.filter(q => !state.stats[q.id]?.total).length;
  const newPerDay = state.settings.dailyCount - Math.round(state.settings.dailyCount * state.settings.reviewPercent / 100);
  return { remaining, newPerDay, days: remaining === 0 ? 0 : newPerDay > 0 ? Math.ceil(remaining / newPerDay) : null };
}
function requireString(value: unknown): string { if (typeof value !== "string" || !value || value.length > 200) throw new Error("无效的记录标识"); return value; }
export function applyAction(previous: State, action: Action, bank: Question[], now = new Date().toISOString()): State {
  const state = structuredClone(previous);
  const date = chinaDate(new Date(now));
  const find = (id: string) => { const q = bank.find(q => q.id === id); if (!q) throw new Error("这道题已从题库移除，请刷新题库"); return q; };
  if (action.type === "settings") {
    const dailyCount = Number(action.dailyCount), reviewPercent = Number(action.reviewPercent);
    if (!Number.isInteger(dailyCount) || dailyCount < 1 || dailyCount > 500 || !Number.isInteger(reviewPercent) || reviewPercent < 0 || reviewPercent > 100) throw new Error("每日题量为 1–500，错题比例为 0–100%");
    state.settings = { dailyCount, reviewPercent };
  } else if (action.type === "favorite") {
    const id = requireString(action.qid); find(id);
    state.favorites = state.favorites.filter(x => x !== id);
    if (action.value === true) state.favorites.push(id);
  } else if (action.type === "mastered") {
    const id = requireString(action.qid); find(id);
    if (state.stats[id]) state.stats[id].mistake = false;
  } else if (action.type === "start") {
    const mode = String(action.mode);
    if (!["daily", "all", "wrong", "favorite", "single"].includes(mode)) throw new Error("无效的练习模式");
    if (mode === "daily" && state.daily[date] && state.sessions[state.daily[date]]) { state.activeId = state.daily[date]; return state; }
    const id = requireString(action.sessionId);
    if (state.sessions[id]) { state.activeId = id; return state; }
    let seed = 2166136261; for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
    const random = () => { seed = Math.imul(seed,1664525)+1013904223 | 0; return (seed >>> 0)/4294967296; };
    let ids: string[];
    if (mode === "daily") ids = plan(bank, state, random);
    else if (mode === "single") ids = [find(requireString(action.qid)).id];
    else ids = shuffle(bank.filter(q => mode === "all" || mode === "wrong" && state.stats[q.id]?.mistake || mode === "favorite" && state.favorites.includes(q.id)).map(q => q.id), random);
    if (!ids.length) throw new Error("这里暂时没有可练习的题目");
    state.sessions[id] = { id, mode, ids, index: 0, draft: [], answers: {}, date, createdAt: now };
    state.activeId = id;
    if (mode === "daily") state.daily[date] = id;
    // 仅保留最近 60 次普通练习；每日计划保留，答题流水另存 mutations 表。
    const ordinary = Object.values(state.sessions).filter(s => s.mode !== "daily").sort((a,b) => b.createdAt.localeCompare(a.createdAt));
    for (const old of ordinary.slice(60)) if (old.id !== id) delete state.sessions[old.id];
  } else if (action.type === "resume") {
    const id = requireString(action.sessionId);
    if (!state.sessions[id]) throw new Error("练习记录不存在");
    state.activeId = id;
  } else {
    const session = state.sessions[requireString(action.sessionId)];
    if (!session) throw new Error("练习已过期，请重新开始");
    const qid = requireString(action.qid);
    if (session.ids[session.index] !== qid) {
      if (action.type === "answer" && session.answers[qid]) return state;
      throw new Error("另一台设备已推进练习，已刷新到最新进度");
    }
    const q = find(qid);
    if (action.type === "draft" || action.type === "answer") {
      if (session.answers[qid]) return state;
      if (!Array.isArray(action.selected) || action.selected.some(x => typeof x !== "string" || !q.options.some(o => o.id === x))) throw new Error("无效的选项");
      const selected = [...new Set(action.selected as string[])];
      if (q.type === "single" && selected.length > 1) throw new Error("单选题只能选择一个选项");
      session.draft = selected;
      if (action.type === "answer") {
        if (!selected.length) throw new Error("请先选择答案");
        const correct = selected.length === q.answer.length && selected.every(x => q.answer.includes(x));
        session.answers[qid] = { selected, correct, at: now };
        const stat = state.stats[qid] ?? { total: 0, correct: 0, wrong: 0, lastAt: now, mistake: false };
        stat.total++; stat.correct += Number(correct); stat.wrong += Number(!correct); stat.lastAt = now; if (!correct) stat.mistake = true;
        state.stats[qid] = stat;
        const activity = state.activity[date] ?? { total: 0, correct: 0 }; activity.total++; activity.correct += Number(correct); state.activity[date] = activity;
      }
    } else if (action.type === "next") {
      if (!session.answers[qid]) throw new Error("提交答案后再进入下一题");
      session.index = Math.min(session.index + 1, session.ids.length); session.draft = [];
    } else throw new Error("不支持的操作");
  }
  return state;
}
