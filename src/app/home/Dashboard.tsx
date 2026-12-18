"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, Check, ChevronLeft, ChevronRight, Columns3, Eye, EyeOff, LayoutDashboard, LogOut, ReceiptText } from "lucide-react";
import Landscape from "../Landscape";
import "./dashboard.css";

const money = new Intl.NumberFormat("pt-BR", {style:"currency", currency:"BRL"});
const states = ["A fazer", "Em andamento", "Concluídas"];
const titles = ["Conferir fatura do cartão", "Revisar orçamento mensal", "Organizar comprovantes", "Agendar pagamento da internet", "Fechar relatório do mês", "Conferir assinaturas"];
const dates = [5,10,15,19,27,28];
const initial = [2,2,1,0,0,0];

export default function Dashboard({board=false}:{board?:boolean}) {
  const [month,setMonth] = useState<number | null>(null);
  const [hidden,setHidden] = useState(false);
  const [tasks,setTasks] = useState(initial);
  const [warning,setWarning] = useState(false);
  useEffect(()=>{
    const today = new Date();
    const requested = Number(new URLSearchParams(location.search).get("mes"));
    setMonth(Number.isInteger(requested) && requested>=22800 && requested<=35999 ? requested : today.getFullYear()*12+today.getMonth());
    setHidden(sessionStorage.getItem("vt-hide")==="yes");
  },[]);
  const key = "vt-demo-tasks-"+month;
  useEffect(()=>{
    if(month===null) return;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      setTasks(Array.isArray(saved) && saved.length===initial.length && saved.every(v=>[0,1,2].includes(v)) ? saved : initial);
    } catch { setTasks(initial); setWarning(true); }
  },[key,month]);
  if(month===null) return <main className="vt-loading">Carregando…</main>;
  const year = Math.floor(month/12);
  const m = month%12;
  const date = new Date(year,m,1);
  const period = date.toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
  const last = new Date(year,m+1,0).getDate();
  const weeks = [0,1,2,3].map(i=>[1800+(month*73+i*1253)%2100,760+(month*47+i*773)%1680]);
  const sum = (i:number)=>weeks.reduce((n,w)=>n+w[i],0);
  const income = sum(0), expense = sum(1);
  const cards = [
    {label:"Faturamento",value:income+650+month%7*125,icon:ReceiptText,style:"billed",hint:"Total faturado, inclusive a receber"},
    {label:"Receitas",value:income,icon:ArrowDownLeft,style:"in",hint:"Entradas recebidas"},
    {label:"Despesas",value:expense,icon:ArrowUpRight,style:"out",hint:"Saídas pagas"},
  ];
  const format = (value:number)=>hidden ? "R$ •••••" : money.format(value);
  const done=tasks.filter(v=>v===2).length;
  const rows=titles.map((title,i)=>({title,i,status:tasks[i]}));
  const pending=rows.filter(t=>t.status!==2);
  function move(index:number,status:number){
    const next=tasks.map((v,i)=>i===index?status:v);
    setTasks(next);
    try { localStorage.setItem(key,JSON.stringify(next)); } catch { setWarning(true); }
  }
  function step(value:number){
    setMonth(value);
    window.history.replaceState(null,"","?mes="+value);
  }
  const home="/home?mes="+month, kanban="/tarefas?mes="+month;
  return <div className="vd">
    <header><div className="vd-wrap vd-nav">
      <Link className="vd-logo" href={home}><i/>Valtrenza</Link>
      <nav>
        <Link aria-current={!board?"page":undefined} href={home}><LayoutDashboard/>Visão geral</Link>
        <Link aria-current={board?"page":undefined} href={kanban}><Columns3/>Tarefas</Link>
      </nav>
      <Link className="vd-exit" href="/"><LogOut/>Sair da prévia</Link>
    </div></header>
    <main className="vd-wrap">
      <div className="vd-top">
        <div><h1>{board?"Quadro de tarefas":"Visão geral"}</h1><p>Demonstração com dados fictícios</p></div>
        <div className="vd-period">
          <button disabled={month<=22800} aria-label="Mês anterior" onClick={()=>step(month-1)}><ChevronLeft/></button>
          <span aria-live="polite"><CalendarDays/>{period}</span>
          <button disabled={month>=35999} aria-label="Próximo mês" onClick={()=>step(month+1)}><ChevronRight/></button>
        </div>
      </div>
      {warning && <p role="alert">Não foi possível salvar as tarefas neste navegador.</p>}
      {board ? <>
        <p>{done} de {tasks.length} concluídas · Alterações locais neste navegador</p>
        <div className="vd-grid vd-board">{states.map((state,s)=><section key={state}>
          <h2>{state} <small>{tasks.filter(v=>v===s).length}</small></h2>
          {rows.filter(t=>t.status===s).map(t=><article key={t.i}>
            <small>Dia {dates[t.i]}</small><h3>{t.title}</h3>
            <select aria-label={"Status de "+t.title} value={s} onChange={e=>move(t.i,Number(e.target.value))}>
              {states.map((v,i)=><option value={i} key={v}>{v}</option>)}
            </select>
          </article>)}
          {!tasks.includes(s) && <p>Sem tarefas nesta coluna.</p>}
        </section>)}</div>
      </> : <>
        <section className="vd-hero">
          <Landscape/>
          <h2>Resultado do mês <button aria-label={hidden?"Mostrar valores":"Ocultar valores"} onClick={()=>{setHidden(!hidden);sessionStorage.setItem("vt-hide",hidden?"no":"yes")}}>{hidden?<EyeOff/>:<Eye/>}</button></h2>
          <strong>{format(income-expense)}</strong><p>Receitas menos despesas</p>
        </section>
        <div className="vd-grid">{cards.map(c=><section key={c.label} className={c.style}>
          <h2><c.icon/>{c.label}</h2><strong>{format(c.value)}</strong><p>{c.hint}</p>
        </section>)}</div>
        <div className="vd-grid vd-bottom">
          <section><h2>Fluxo de caixa</h2>
            <div className="vd-legend"><span>Receitas</span><span>Despesas</span></div>
            {hidden ? <p>Valores ocultos</p> : <div className="vd-chart">
              {weeks.map((w,i)=><div key={i}>
                <div className="vd-bars">{w.map((v,j)=><div key={j} style={{height:v/42+"%"}}><small aria-label={cards[j+1].label+" "+money.format(v)}>{v.toLocaleString("pt-BR")}</small></div>)}</div>
                <small>{i*7+1}–{i===3?last:i*7+7}</small>
              </div>)}
            </div>}
          </section>
          <section><div className="vd-between"><h2>Tarefas do mês</h2><Link href={kanban}>Ver quadro ↗</Link></div>
            <p aria-live="polite">{done} de {tasks.length} concluídas</p>
            <progress value={done} max={tasks.length} aria-label="Tarefas concluídas"/>
            {pending.slice(0,4).map(t=><button className="vd-task" key={t.i} onClick={()=>move(t.i,2)} aria-label={"Concluir "+t.title}><span><Check/></span>{t.title}<small>Dia {dates[t.i]}</small></button>)}
            {!pending.length && <p>Todas as tarefas foram concluídas.</p>}
          </section>
        </div>
      </>}
    </main>
  </div>;
}
