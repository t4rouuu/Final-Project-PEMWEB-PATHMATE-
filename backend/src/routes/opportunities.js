import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { authenticate } from '../middleware/authenticate.js'

const router = Router()
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const opportunityFields = ['title', 'description', 'category', 'requiredSkills', 'location', 'deadline', 'maxMembers', 'status']
const validStatuses = ['OPEN', 'CLOSED']

function validateOpportunity(body, partial = false) {
  const data = {}
  const errors = {}
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key)
  const textField = (key, label, maxLength, required = false) => {
    if (!has(key) && partial) return
    if (!has(key) && !required) {
      data[key] = null
      return
    }
    const value = body[key]
    if (typeof value !== 'string' || (required && !value.trim()) || value.length > maxLength) {
      errors[key] = [`${label} wajib berupa teks${required ? ' dan tidak boleh kosong' : ''} maksimal ${maxLength} karakter.`]
      return
    }
    data[key] = value.trim() || null
  }

  textField('title', 'Judul', 160, true)
  textField('description', 'Deskripsi', 5000, true)
  textField('category', 'Kategori', 80, true)
  textField('location', 'Lokasi', 160)

  if (!partial || has('requiredSkills')) {
    const skills = body.requiredSkills ?? []
    if (!Array.isArray(skills) || skills.length > 20 || skills.some((skill) => typeof skill !== 'string' || !skill.trim() || skill.length > 60)) {
      errors.requiredSkills = ['Skill harus berupa daftar maksimal 20 teks, masing-masing maksimal 60 karakter.']
    } else {
      data.requiredSkills = [...new Set(skills.map((skill) => skill.trim()))]
    }
  }

  if (!partial || has('deadline')) {
    const deadline = body.deadline
    if ((!has('deadline') && !partial) || deadline === '' || deadline === null) {
      data.deadline = null
    } else if (typeof deadline !== 'string' || Number.isNaN(Date.parse(deadline))) {
      errors.deadline = ['Tenggat waktu tidak valid.']
    } else {
      const parsedDeadline = /^\d{4}-\d{2}-\d{2}$/.test(deadline)
        ? new Date(`${deadline}T23:59:59.999Z`)
        : new Date(deadline)
      if (parsedDeadline <= new Date()) errors.deadline = ['Tenggat waktu harus di masa mendatang.']
      else data.deadline = parsedDeadline
    }
  }

  if (!partial || has('maxMembers')) {
    const maxMembers = body.maxMembers
    if ((!has('maxMembers') && !partial) || maxMembers === '' || maxMembers === null) {
      data.maxMembers = null
    } else if (!Number.isInteger(maxMembers) || maxMembers < 1 || maxMembers > 100) {
      errors.maxMembers = ['Jumlah anggota harus berupa angka 1 sampai 100.']
    } else {
      data.maxMembers = maxMembers
    }
  }

  if (!partial || has('status')) {
    const status = body.status ?? 'OPEN'
    if (!validStatuses.includes(status)) errors.status = ['Status kesempatan tidak valid.']
    else data.status = status
  }

  if (partial && !Object.keys(body).some((key) => opportunityFields.includes(key))) {
    errors.opportunity = ['Tidak ada data kesempatan yang dapat diperbarui.']
  }
  return { data, errors }
}

router.use(authenticate)

router.get(
  '/opportunities',
  asyncHandler(async (request, response) => {
    const query = typeof request.query.q === 'string' ? request.query.q.trim() : ''
    const category = typeof request.query.category === 'string' ? request.query.category.trim() : ''
    const skill = typeof request.query.skill === 'string' ? request.query.skill.trim() : ''
    const mine = request.query.mine === 'true'
    const where = {
      ...(mine ? { ownerId: request.userId } : { status: 'OPEN' }),
      ...(!mine ? { AND: [{ OR: [{ deadline: null }, { deadline: { gt: new Date() } }] }] } : {}),
      ...(category ? { category: { equals: category, mode: 'insensitive' } } : {}),
      ...(skill ? { requiredSkills: { has: skill } } : {}),
      ...(query
        ? {
            OR: [
              { title: { contains: query, mode: 'insensitive' } },
              { description: { contains: query, mode: 'insensitive' } },
              { category: { contains: query, mode: 'insensitive' } },
              { requiredSkills: { has: query } },
            ],
          }
        : {}),
    }
    const opportunities = await prisma.opportunity.findMany({
      where,
      include: {
        owner: { select: { id: true, fullName: true, department: true } },
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: 'desc' },
    })
    return response.json({ data: opportunities })
  }),
)

router.get(
  '/applications/me',
  asyncHandler(async (request, response) => {
    const applications = await prisma.application.findMany({
      where: { applicantId: request.userId },
      include: {
        opportunity: {
          include: { owner: { select: { id: true, fullName: true, department: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    })
    return response.json({ data: applications })
  }),
)

router.post(
  '/opportunities',
  asyncHandler(async (request, response) => {
    const { data, errors } = validateOpportunity(request.body || {})
    if (Object.keys(errors).length) {
      return response.status(400).json({ message: 'Periksa kembali data kesempatan.', errors })
    }
    const opportunity = await prisma.opportunity.create({
      data: { ...data, ownerId: request.userId },
      include: { owner: { select: { id: true, fullName: true, department: true } } },
    })
    return response.status(201).json({ data: opportunity })
  }),
)

router.get(
  '/opportunities/:opportunityId/applications',
  asyncHandler(async (request, response) => {
    const { opportunityId } = request.params
    if (!uuidPattern.test(opportunityId)) return response.status(400).json({ message: 'ID kesempatan tidak valid.' })
    const opportunity = await prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { ownerId: true } })
    if (!opportunity) return response.status(404).json({ message: 'Kesempatan tidak ditemukan.' })
    if (opportunity.ownerId !== request.userId) return response.status(403).json({ message: 'Hanya pemilik kesempatan yang dapat melihat daftar pelamar.' })

    const applications = await prisma.application.findMany({
      where: { opportunityId },
      include: { applicant: { select: { id: true, fullName: true, department: true, semester: true, bio: true } } },
      orderBy: { createdAt: 'asc' },
    })
    return response.json({ data: applications })
  }),
)

router.get(
  '/opportunities/:opportunityId',
  asyncHandler(async (request, response) => {
    const { opportunityId } = request.params
    if (!uuidPattern.test(opportunityId)) return response.status(400).json({ message: 'ID kesempatan tidak valid.' })
    const opportunity = await prisma.opportunity.findUnique({
      where: { id: opportunityId },
      include: {
        owner: { select: { id: true, fullName: true, department: true } },
        _count: { select: { applications: true } },
        applications: { where: { applicantId: request.userId }, select: { id: true, status: true } },
      },
    })
    if (!opportunity) return response.status(404).json({ message: 'Kesempatan tidak ditemukan.' })
    const { applications, ...data } = opportunity
    return response.json({
      data: { ...data, isOwner: opportunity.ownerId === request.userId, myApplication: applications[0] || null },
    })
  }),
)

router.patch(
  '/opportunities/:opportunityId',
  asyncHandler(async (request, response) => {
    const { opportunityId } = request.params
    if (!uuidPattern.test(opportunityId)) return response.status(400).json({ message: 'ID kesempatan tidak valid.' })
    const { data, errors } = validateOpportunity(request.body || {}, true)
    if (Object.keys(errors).length) {
      return response.status(400).json({ message: 'Periksa kembali data kesempatan.', errors })
    }
    const result = await prisma.opportunity.updateMany({
      where: { id: opportunityId, ownerId: request.userId },
      data,
    })
    if (result.count === 0) {
      const exists = await prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { id: true } })
      return response.status(exists ? 403 : 404).json({
        message: exists ? 'Hanya pemilik kesempatan yang dapat mengubahnya.' : 'Kesempatan tidak ditemukan.',
      })
    }
    const opportunity = await prisma.opportunity.findUnique({
      where: { id: opportunityId },
      include: { owner: { select: { id: true, fullName: true, department: true } } },
    })
    return response.json({ data: opportunity })
  }),
)

router.delete(
  '/opportunities/:opportunityId',
  asyncHandler(async (request, response) => {
    const { opportunityId } = request.params
    if (!uuidPattern.test(opportunityId)) return response.status(400).json({ message: 'ID kesempatan tidak valid.' })
    const result = await prisma.opportunity.deleteMany({
      where: { id: opportunityId, ownerId: request.userId },
    })
    if (result.count === 0) {
      const exists = await prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { id: true } })
      return response.status(exists ? 403 : 404).json({
        message: exists ? 'Hanya pemilik kesempatan yang dapat menghapusnya.' : 'Kesempatan tidak ditemukan.',
      })
    }
    return response.status(204).end()
  }),
)

router.post(
  '/opportunities/:opportunityId/applications',
  asyncHandler(async (request, response) => {
    const { opportunityId } = request.params
    if (!uuidPattern.test(opportunityId)) return response.status(400).json({ message: 'ID kesempatan tidak valid.' })
    const opportunity = await prisma.opportunity.findUnique({ where: { id: opportunityId } })
    if (!opportunity) return response.status(404).json({ message: 'Kesempatan tidak ditemukan.' })
    if (opportunity.ownerId === request.userId) return response.status(400).json({ message: 'Pemilik tidak dapat melamar ke kesempatannya sendiri.' })
    if (opportunity.status !== 'OPEN') return response.status(409).json({ message: 'Kesempatan ini sudah ditutup.' })
    if (opportunity.deadline && opportunity.deadline <= new Date()) return response.status(409).json({ message: 'Tenggat kesempatan ini sudah lewat.' })
    if (opportunity.maxMembers) {
      const approvedCount = await prisma.application.count({
        where: { opportunityId, status: 'APPROVED' },
      })
      if (approvedCount >= opportunity.maxMembers) {
        return response.status(409).json({ message: 'Kuota anggota untuk kesempatan ini sudah terpenuhi.' })
      }
    }

    const message = request.body?.message
    if (message !== undefined && (typeof message !== 'string' || message.trim().length > 1000)) {
      return response.status(400).json({
        message: 'Periksa kembali pesan lamaran.',
        errors: { message: ['Pesan lamaran maksimal 1000 karakter.'] },
      })
    }
    try {
      const application = await prisma.application.create({
        data: {
          opportunityId,
          applicantId: request.userId,
          message: message?.trim() || null,
        },
        include: { opportunity: { select: { id: true, title: true } } },
      })
      return response.status(201).json({ data: application })
    } catch (error) {
      if (error?.code === 'P2002') {
        return response.status(409).json({ message: 'Kamu sudah mengajukan lamaran untuk kesempatan ini.' })
      }
      throw error
    }
  }),
)

export default router
