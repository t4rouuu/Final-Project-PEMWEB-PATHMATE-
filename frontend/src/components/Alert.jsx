export default function Alert({ children, success = false }) {
  return (
    <div
      className={`rounded-sm border px-3.5 py-2.5 font-body text-body-md ${
        success
          ? 'border-success-container bg-success-container text-on-success-container'
          : 'border-light-error-container bg-light-error-container text-light-on-error-container'
      }`}
      role="alert"
    >
      {children}
    </div>
  )
}
