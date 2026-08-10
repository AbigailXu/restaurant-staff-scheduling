interface AlertProps {
  messages: string[]
}

/** Errors that belong to the request as a whole rather than to one input. */
export function Alert({ messages }: AlertProps) {
  if (messages.length === 0) return null

  return (
    <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
      {messages.map((message) => (
        <p key={message}>{message}</p>
      ))}
    </div>
  )
}
