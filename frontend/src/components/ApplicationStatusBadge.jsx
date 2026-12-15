export const applicationStatusLabels = {
  PENDING: 'Menunggu',
  UNDER_REVIEW: 'Sedang direview',
  APPROVED: 'Diterima',
  REJECTED: 'Ditolak',
}

const badgeClasses = {
  PENDING: 'badge-warning',
  UNDER_REVIEW: 'badge-info',
  APPROVED: 'badge-success',
  REJECTED: 'badge-danger',
}

export default function ApplicationStatusBadge({ status }) {
  return (
    <span className={badgeClasses[status] || 'badge-neutral'}>
      {applicationStatusLabels[status] || status}
    </span>
  )
}
