const alertClasses = {
  error: 'alert-error',
  success: 'alert-success',
  warning: 'alert-warning',
  info: 'alert-info',
}

// tone opsional: 'warning' atau 'info'. Tanpa tone, perilaku lama tetap: error, atau berhasil jika success.
export default function Alert({ children, success = false, tone }) {
  const kind = tone || (success ? 'success' : 'error')
  return (
    <div
      className={alertClasses[kind]}
      role={kind === 'error' || kind === 'success' ? 'alert' : undefined}
    >
      {children}
    </div>
  )
}
