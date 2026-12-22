"use client";
import { CalendarDays } from "lucide-react";
import { useState } from "react";
import Landscape from "@/components/layout/Landscape";
import PeriodFilter from "@/components/ui/PeriodFilter";
import Tasks from "@/features/tarefas/Tasks";
import { usePeriod } from "@/hooks/usePeriod";
import { useLanguage } from "@/i18n/language";
import FocusTimer from "./FocusTimer";
export default function TasksScreen() {
  const { t: tr, language: locale } = useLanguage();
  const { month, allDates, change, today } = usePeriod();
  const [selectedBoard, selectBoard] = useState("");
  if (!today) return null;
  const selectedPeriod = allDates ? "todos" : month;
  return (
    <>
      <div className="banner">
        <Landscape />
        <small>
          <CalendarDays />
          {today.toLocaleDateString(locale, { dateStyle: "full" })}
        </small>
        <h1>{tr("Atividades")}</h1>
        <p>{tr("Organize prioridades e acompanhe prazos. Distribua tarefas entre as colunas do quadro, crie subtarefas e use o Pomodoro para manter o foco.")}</p>
      </div>
      <div className="tools">
        <h2>{tr("Quadro de atividades")}</h2>
        <PeriodFilter
          month={month}
          allDates={allDates}
          change={(value) => {
            selectBoard("");
            change(value);
          }}
        />
      </div>
      <FocusTimer />
      <Tasks
        key={selectedPeriod}
        allDates={allDates}
        board
        month={month}
        initialBoard={selectedBoard}
        navigate={(date, name) => {
          change(date);
          selectBoard(name);
        }}
      />
    </>
  );
}
