export const applicationStatusLabels = {
  PENDING: 'Menunggu',
  UNDER_REVIEW: 'Sedang direview',
  APPROVED: 'Diterima',
  REJECTED: 'Ditolak',
}

const badgeClasses = {
  PENDING: 'bg-amber-100 text-amber-900',
  UNDER_REVIEW: 'bg-light-secondary-container text-light-on-secondary-container',
  APPROVED: 'bg-success-container text-on-success-container',
  REJECTED: 'bg-light-error-container text-light-on-error-container',
}

export default function ApplicationStatusBadge({ status }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeClasses[status] || 'bg-slate-100 text-slate-700'}`}>
      {applicationStatusLabels[status] || status}
    </span>
  )
}
