import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { authenticate } from '../middleware/authenticate.js'

const router = Router()
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// Batas jumlah riwayat aktivitas yang dikirim pada detail tim (terbaru lebih dulu).
const ACTIVITY_LOG_LIMIT = 50

// Hanya field profil publik. Email dan passwordHash tidak pernah dikirim.
const publicUserFields = { id: true, fullName: true, department: true, semester: true }

// Kuota dihitung dari jumlah lamaran APPROVED. Pemilik tidak memakai slot.
function capacitySummary(maxMembers, approvedCount) {
  if (maxMembers === null) {
    return { maxMembers: null, approvedCount, remainingSlots: null, isFull: false }
  }
  const remainingSlots = Math.max(maxMembers - approvedCount, 0)
  return { maxMembers, approvedCount, remainingSlots, isFull: remainingSlots === 0 }
}

router.use(authenticate)

router.get(
  '/teams',
  asyncHandler(async (request, response) => {
    const opportunities = await prisma.opportunity.findMany({
      where: {
        OR: [{ ownerId: request.userId }, { teamMembers: { some: { userId: request.userId } } }],
      },
      include: {
        owner: { select: publicUserFields },
        _count: { select: { applications: { where: { status: 'APPROVED' } } } },
      },
      orderBy: { createdAt: 'desc' },
    })

    const teams = opportunities.map((opportunity) => ({
      id: opportunity.id,
      title: opportunity.title,
      category: opportunity.category,
      status: opportunity.status,
      deadline: opportunity.deadline,
      owner: opportunity.owner,
      isOwner: opportunity.ownerId === request.userId,
      ...capacitySummary(opportunity.maxMembers, opportunity._count.applications),
    }))
    return response.json({ data: teams })
  }),
)

router.get(
  '/teams/:opportunityId',
  asyncHandler(async (request, response) => {
    const { opportunityId } = request.params
    if (!uuidPattern.test(opportunityId)) {
      return response.status(400).json({ message: 'ID kesempatan tidak valid.' })
    }

    const opportunity = await prisma.opportunity.findUnique({
      where: { id: opportunityId },
      include: {
        owner: { select: publicUserFields },
        teamMembers: { include: { user: { select: publicUserFields } }, orderBy: { joinedAt: 'asc' } },
        _count: { select: { applications: { where: { status: 'APPROVED' } } } },
      },
    })
    if (!opportunity) return response.status(404).json({ message: 'Kesempatan tidak ditemukan.' })

    const isOwner = opportunity.ownerId === request.userId
    const isMember = opportunity.teamMembers.some((member) => member.userId === request.userId)
    if (!isOwner && !isMember) {
      return response.status(403).json({ message: 'Hanya pemilik dan anggota tim yang dapat melihat tim ini.' })
    }

    // Pemilik ditampilkan sekali di awal roster, lalu anggota yang disetujui.
    const roster = [
      { role: 'OWNER', joinedAt: opportunity.createdAt, user: opportunity.owner },
      ...opportunity.teamMembers.map((member) => ({ role: 'MEMBER', joinedAt: member.joinedAt, user: member.user })),
    ]

    // Riwayat seleksi pelamar hanya untuk pemilik.
    let activityLogs = null
    if (isOwner) {
      activityLogs = await prisma.activityLog.findMany({
        where: { opportunityId },
        select: {
          id: true,
          action: true,
          description: true,
          createdAt: true,
          user: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: ACTIVITY_LOG_LIMIT,
      })
    }

    return response.json({
      data: {
        id: opportunity.id,
        title: opportunity.title,
        description: opportunity.description,
        category: opportunity.category,
        status: opportunity.status,
        deadline: opportunity.deadline,
        owner: opportunity.owner,
        isOwner,
        ...capacitySummary(opportunity.maxMembers, opportunity._count.applications),
        roster,
        activityLogs,
        activityLogLimit: ACTIVITY_LOG_LIMIT,
      },
    })
  }),
)

export default router
