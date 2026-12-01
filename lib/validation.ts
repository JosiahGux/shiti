import { z } from "zod";
export const questionSchema = z.object({ id: z.string().min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/), title: z.string().min(1).max(20000), category: z.string().min(1).max(100), type: z.enum(["single", "multiple"]), options: z.array(z.object({ id: z.string().min(1).max(8), text: z.string().min(1).max(10000), explanation: z.string().min(1).max(20000) })).min(2).max(10), answer: z.array(z.string()).min(1), explanation: z.string().min(1).max(20000), source: z.string().min(1).max(1000), demo: z.boolean().optional() }).superRefine((q, ctx) => {
  const optionIds = q.options.map(o => o.id);
  if (new Set(optionIds).size !== optionIds.length || new Set(q.answer).size !== q.answer.length || q.answer.some(a => !optionIds.includes(a)) || q.type === "single" && q.answer.length !== 1) ctx.addIssue({ code: "custom", message: "选项不能重复；答案必须对应选项；单选仅允许一个答案" });
});
export const bankSchema = z.array(questionSchema).min(1).max(20000).superRefine((bank, ctx) => { if (new Set(bank.map(q => q.id)).size !== bank.length) ctx.addIssue({code:"custom",message:"题目 ID 重复"}); });
