import { useState } from 'react'

export function useFormState<T>(createInitial: () => T) {
  const [form, setForm] = useState<T>(createInitial)

  function update<K extends keyof T>(field: K, value: T[K]) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function reset() {
    setForm(createInitial())
  }

  return { form, reset, update }
}
