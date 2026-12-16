import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, apiRequest } from '../../shared/api/client'

type Props = {
  token: string
  onDeleted: () => void
  onExpired: () => void
}

export default function DeleteAccount({ token, onDeleted, onExpired }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const password = new FormData(event.currentTarget).get('password')
    setPending(true)
    setError('')
    try {
      await apiRequest('/accounts/me', { method: 'DELETE', token, body: { password } })
      onDeleted()
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onExpired()
      else if (error instanceof ApiError && error.status === 403) setError('Неверный текущий пароль.')
      else setError(error instanceof Error ? error.message : 'Не удалось удалить аккаунт.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="wrapper profile border-t border-line py-6">
      <button className="secondary text-red-300" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        Удалить аккаунт
      </button>
      <dialog ref={dialog} aria-labelledby="delete-title" className="panel m-auto w-[92%] max-w-md text-zinc-50 backdrop:bg-black/70"
        onCancel={(event) => { if (pending) event.preventDefault() }}
        onClose={() => {
          dialog.current?.querySelector('form')?.reset()
          setError('')
        }}>
        <form className="space-y-4" onSubmit={remove}>
          <h2 id="delete-title">Удалить аккаунт навсегда?</h2>
          <p>Анкета, лайки, мэтчи, сообщения и жалобы в обе стороны, включая открытые, будут удалены без возможности восстановления.</p>
          <label className="block">
            Текущий пароль
            <input name="password" className="field" type="password" autoComplete="current-password"
              required maxLength={128} disabled={pending} onChange={() => setError('')} />
          </label>
          {error && <p role="alert" className="text-orange-300">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" className="secondary" disabled={pending} onClick={() => dialog.current?.close()}>Отмена</button>
            <button type="submit" className="rounded-xl bg-red-400 px-4 py-3 font-bold text-black" disabled={pending}>
              {pending ? 'Удаляем…' : 'Удалить навсегда'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  )
}
