import { Trash2, Undo2, X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/i18n/language";
import styles from "./ConfirmAction.module.css";

type Props = { title: string; item: string; message: string; onConfirm: () => void; children: ReactNode; label?: string; className?: string; undo?: boolean };

export default function ConfirmAction({ title, item, message, onConfirm, children, label, className, undo }: Props) {
  const { t: tr } = useLanguage();

  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    if (open) {
      ref.current?.showModal();
      ref.current?.querySelector<HTMLButtonElement>("[data-cancel]")?.focus();
    }
  }, [open]);

  function close() {
    ref.current?.close();
    setOpen(false);
  }

  return (
    <>
      <button type="button" aria-label={label} aria-haspopup="dialog" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      {open &&
        createPortal(
          <dialog
            ref={ref}
            className={styles.popup}
            data-undo={undo}
            aria-labelledby={id}
            aria-describedby={`${id}-info`}
            onCancel={close}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <div className={styles.top}>
              <span>{undo ? <Undo2 /> : <Trash2 />}</span>
              <button type="button" aria-label={tr("Fechar")} onClick={close}>
                <X />
              </button>
            </div>
            <h2 id={id}>{title}</h2>
            <p id={`${id}-info`}>
              <strong>{item}</strong>
              {message}
            </p>
            <div className={styles.actions}>
              <button type="button" data-cancel onClick={close}>
                {tr("Cancelar")}
              </button>
              <button
                type="button"
                onClick={() => {
                  close();
                  onConfirm();
                }}
              >
                {undo ? "Desfazer baixa" : tr("Excluir")}
              </button>
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
