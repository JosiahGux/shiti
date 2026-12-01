import React from "react";
import { FileText, CircleCheck, CircleX } from "lucide-react";
import type { Question, Answer } from "../lib/engine";
export function QuestionSource({q,compact=false}:{q:Question;compact?:boolean}){return <div className={`question-source ${compact?"compact":""}`}><div className="source-project"><FileText size={16}/><strong>{q.project||q.category.split(" · ")[0]}</strong><span>资料来源</span></div><div className="source-documents">{q.sources?.length?q.sources.map((source,i)=><span key={`${source.file}-${source.page}-${i}`}>《{source.file}》 · 第 {source.page} 页{source.section?` · ${source.section}`:""}</span>):<span>{q.source}</span>}</div></div>;}

export function QuestionReview({q,answer,last,onNext}:{q:Question;answer:Answer;last:boolean;onNext:()=>void}){
 return <section className="panel explanation-card" aria-label="本题完整解析">
  <div className={`answer-result ${answer.correct?"result-right":"result-wrong"}`}>
   {answer.correct?<CircleCheck size={25}/>:<CircleX size={25}/>}
   <div><h2>{answer.correct?"回答正确，继续保持！":"这道题再记牢一点"}</h2><p>你的答案：{answer.selected.join("、")}<span>正确答案：<b>{q.answer.join("、")}</b></span></p></div>
  </div>
  <div className="review-question"><span>本题回顾</span><h3>{q.title}</h3><QuestionSource q={q}/></div>
  <h3>答案解析</h3><p className="summary-explanation">{q.explanation}</p>
  <h3>逐项解析</h3><div className="option-explanations">{q.options.map(option=>{
   const right=q.answer.includes(option.id),selected=answer.selected.includes(option.id);
   return <div key={option.id} className={right?"explanation-right":""}>
    <span className="explanation-letter">{option.id}</span><div>
     <div className="review-option-heading"><strong>{right?"正确选项":"错误选项"}</strong>{selected&&<span className="your-choice">你的选择</span>}{right&&!selected&&<span className="missed-choice">未选中</span>}</div>
     <h4 className="review-option-text">{option.text}</h4>
     <p className="review-option-reason"><b>{right?"正确原因：":"错误原因："}</b>{option.explanation}</p>
    </div>
   </div>;
  })}</div>
  <div className="review-next"><button className="button primary" onClick={onNext}>{last?"完成本轮练习":"下一题"}</button></div>
 </section>;
}
