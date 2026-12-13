import { Router } from 'express'
import { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { authenticate } from '../middleware/authenticate.js'

const router = Router()
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// Perpindahan status yang diizinkan. APPROVED dan REJECTED adalah status akhir.
const allowedTransitions = {
  PENDING: ['UNDER_REVIEW'],
  UNDER_REVIEW: ['APPROVED', 'REJECTED'],
  APPROVED: [],
  REJECTED: [],
}
const requestableStatuses = ['UNDER_REVIEW', 'APPROVED', 'REJECTED']
const activityActions = {
  UNDER_REVIEW: 'APPLICATION_REVIEWED',
  APPROVED: 'APPLICATION_APPROVED',
  REJECTED: 'APPLICATION_REJECTED',
}

// Error aturan bisnis. Melempar error di dalam transaksi membatalkan seluruh perubahan.
function businessError(status, message) {
  const error = new Error(message)
  error.status = status
  error.isBusinessError = true
  return error
}

function activityDescription(status, applicantName, opportunityTitle) {
  if (status === 'UNDER_REVIEW') return `Lamaran ${applicantName} untuk "${opportunityTitle}" mulai direview.`
  if (status === 'APPROVED') return `Lamaran ${applicantName} untuk "${opportunityTitle}" disetujui dan ditambahkan ke tim.`
  return `Lamaran ${applicantName} untuk "${opportunityTitle}" ditolak.`
}

router.use(authenticate)

router.patch(
  '/applications/:applicationId/status',
  asyncHandler(async (request, response) => {
    const { applicationId } = request.params
    const status = request.body?.status

    if (!uuidPattern.test(applicationId)) {
      return response.status(400).json({ message: 'ID lamaran tidak valid.' })
    }
    if (!requestableStatuses.includes(status)) {
      return response.status(400).json({
        message: 'Periksa kembali status lamaran.',
        errors: { status: ['Status harus UNDER_REVIEW, APPROVED, atau REJECTED.'] },
      })
    }

    try {
      const application = await prisma.$transaction(
        async (tx) => {
          // 1. Ambil lamaran beserta kesempatannya dari database.
          const current = await tx.application.findUnique({
            where: { id: applicationId },
            include: {
              opportunity: { select: { id: true, title: true, ownerId: true, maxMembers: true } },
              applicant: { select: { fullName: true } },
            },
          })
          if (!current) throw businessError(404, 'Lamaran tidak ditemukan.')

          // 2. Hanya pemilik kesempatan yang boleh mengubah status lamaran.
          if (current.opportunity.ownerId !== request.userId) {
            throw businessError(403, 'Hanya pemilik kesempatan yang dapat memproses lamaran ini.')
          }

          // 3. Batasi perpindahan status.
          if (!allowedTransitions[current.status].includes(status)) {
            throw businessError(409, `Status lamaran tidak dapat diubah dari ${current.status} menjadi ${status}.`)
          }

          // 4. Periksa kuota berdasarkan jumlah lamaran APPROVED yang tersimpan.
          if (status === 'APPROVED' && current.opportunity.maxMembers !== null) {
            const approvedCount = await tx.application.count({
              where: { opportunityId: current.opportunityId, status: 'APPROVED' },
            })
            if (approvedCount >= current.opportunity.maxMembers) {
              throw businessError(409, 'Kuota anggota untuk kesempatan ini sudah terpenuhi.')
            }
          }

          // 5. Ubah status hanya jika status di database masih sama dengan yang diperiksa.
          const updated = await tx.application.updateMany({
            where: { id: applicationId, status: current.status },
            data: { status },
          })
          if (updated.count === 0) {
            throw businessError(409, 'Status lamaran sudah berubah. Muat ulang data lalu coba lagi.')
          }

          // 6. Lamaran yang disetujui menjadi anggota tim.
          if (status === 'APPROVED') {
            await tx.teamMember.create({
              data: { opportunityId: current.opportunityId, userId: current.applicantId },
            })
          }

          // 7. Catat aktivitas. Pelaku selalu pengguna yang sedang login.
          await tx.activityLog.create({
            data: {
              userId: request.userId,
              opportunityId: current.opportunityId,
              applicationId,
              action: activityActions[status],
              description: activityDescription(status, current.applicant.fullName, current.opportunity.title),
            },
          })

          return tx.application.findUnique({
            where: { id: applicationId },
            include: { applicant: { select: { id: true, fullName: true, department: true, semester: true, bio: true } } },
          })
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      )

      return response.json({ data: application })
    } catch (error) {
      if (error.isBusinessError) {
        return response.status(error.status).json({ message: error.message })
      }
      if (error?.code === 'P2002') {
        return response.status(409).json({ message: 'Pelamar sudah terdaftar sebagai anggota tim.' })
      }
      if (error?.code === 'P2034') {
        return response.status(409).json({ message: 'Terjadi perubahan data secara bersamaan. Muat ulang data lalu coba lagi.' })
      }
      throw error
    }
  }),
)

export default router
