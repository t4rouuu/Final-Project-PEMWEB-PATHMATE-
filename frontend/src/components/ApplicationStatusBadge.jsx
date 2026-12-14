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
    <span className={`inline-flex rounded-full px-2.5 py-0.5 font-label text-label-md font-bold ${badgeClasses[status] || 'bg-light-surface-container text-light-on-surface-variant'}`}>
      {applicationStatusLabels[status] || status}
    </span>
  )
}
