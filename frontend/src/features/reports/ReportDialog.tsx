import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CheckCircle, X } from 'lucide-react'

type Props = {
  nickname: string
  savedReason?: string
  onSave: (reason: string) => void
  onClose: () => void
}

export default function ReportDialog({ nickname, savedReason, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = reason.trim()
    if (Array.from(text).length < 3) {
      setError('Введи хотя бы 3 символа без учёта пробелов по краям.')
      return
    }
    onSave(text)
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="report-title"
      className="panel m-auto w-[92%] max-w-md text-zinc-50 backdrop:bg-black/70 sm:p-6"
    >
      <div className="flex items-start justify-between gap-2">
        <h2 id="report-title" className="block wrap-anywhere">Жалоба на {nickname}</h2>
        <button
          type="button"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-white/10"
          aria-label="Закрыть"
          onClick={() => dialog.current?.close()}
        >
          <X size={20} />
        </button>
      </div>
      {savedReason ? (
        <div className="mt-4 space-y-4 text-sm">
          <p role="status" className="flex items-center gap-2 font-bold text-accent">
            <CheckCircle size={18} /> {import.meta.env.DEV ? 'Жалоба на рассмотрении' : 'Жалоба сохранена локально'}
          </p>
          <p className="max-h-40 overflow-auto rounded-lg bg-black/20 p-3 whitespace-pre-wrap wrap-anywhere">{savedReason}</p>
          <p className="text-muted">Просмотреть жалобу можно в разделе «Мои жалобы» в твоей анкете. После обновления страницы жалоба исчезнет.</p>
          <button type="button" className="primary w-full" onClick={() => dialog.current?.close()}>Готово</button>
        </div>
      ) : (
        <form className="mt-4" onSubmit={submitReport}>
          <label>
            Причина жалобы
            <textarea
              className="field"
              placeholder="Опиши, что произошло"
              rows={4}
              maxLength={1000}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value)
                setError('')
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'report-error' : 'report-hint'}
            />
          </label>
          <div className="mt-2 flex justify-between gap-3 text-xs text-muted">
            <span id="report-hint">Минимум 3 символа</span>
            <span>{reason.length} / 1000</span>
          </div>
          {error && <p id="report-error" role="alert" className="mt-2 text-orange-300">{error}</p>}
          <p className="my-5 font-medium text-muted">Жалоба сохранится в этом браузере до обновления страницы.</p>
          <div className="flex justify-end gap-3 max-[370px]:flex-col">
            <button type="button" className="secondary" onClick={() => dialog.current?.close()}>Отмена</button>
            <button type="submit" className="primary">Отправить жалобу</button>
          </div>
        </form>
      )}
    </dialog>
  )
}
