import { Router } from 'express'
import { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { authenticate } from '../middleware/authenticate.js'

const router = Router()
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const opportunityFields = ['title', 'description', 'category', 'requiredSkills', 'location', 'deadline', 'maxMembers', 'status']
const validStatuses = ['OPEN', 'CLOSED']

// Pagination dan pengurutan daftar kesempatan. Kolom pengurutan hanya dari daftar ini (whitelist),
// dengan id sebagai penentu urutan tambahan supaya hasil antarhalaman selalu konsisten.
const DEFAULT_PAGE_SIZE = 9
const MAX_PAGE_SIZE = 50
const sortOptions = {
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
  oldest: [{ createdAt: 'asc' }, { id: 'asc' }],
  title_asc: [{ title: 'asc' }, { id: 'asc' }],
  title_desc: [{ title: 'desc' }, { id: 'desc' }],
}

// Mengembalikan bilangan bulat positif, nilai default jika kosong, atau null jika tidak valid.
function readPositiveInteger(value, fallback) {
  if (value === undefined || value === '') return fallback
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null
  const number = Number(value)
  return Number.isSafeInteger(number) && number >= 1 ? number : null
}

// Cakupan daftar: "mine" = semua kesempatan milik sendiri, selain itu = kesempatan OPEN yang belum lewat tenggat.
function visibilityScope(request) {
  return request.query.mine === 'true'
    ? { ownerId: request.userId }
    : { status: 'OPEN', AND: [{ OR: [{ deadline: null }, { deadline: { gt: new Date() } }] }] }
}

// Error aturan bisnis. Melempar error di dalam transaksi membatalkan seluruh perubahan.
function businessError(status, message) {
  const error = new Error(message)
  error.status = status
  error.isBusinessError = true
  return error
}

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
    const page = readPositiveInteger(request.query.page, 1)
    const pageSize = readPositiveInteger(request.query.pageSize, DEFAULT_PAGE_SIZE)
    const sort = typeof request.query.sort === 'string' && request.query.sort ? request.query.sort : 'newest'
    const errors = {}
    if (page === null) errors.page = ['Halaman harus berupa bilangan bulat positif.']
    if (pageSize === null || pageSize > MAX_PAGE_SIZE) errors.pageSize = [`Jumlah per halaman harus 1 sampai ${MAX_PAGE_SIZE}.`]
    if (!Object.prototype.hasOwnProperty.call(sortOptions, sort)) errors.sort = ['Pilihan urutan tidak valid.']
    if (Object.keys(errors).length) {
      return response.status(400).json({ message: 'Parameter daftar kesempatan tidak valid.', errors })
    }

    const where = {
      ...visibilityScope(request),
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
    // Pencarian dan filter yang sama dipakai untuk menghitung total dan mengambil satu halaman data.
    const [total, opportunities] = await Promise.all([
      prisma.opportunity.count({ where }),
      prisma.opportunity.findMany({
        where,
        include: {
          owner: { select: { id: true, fullName: true, department: true } },
          _count: { select: { applications: true } },
        },
        orderBy: sortOptions[sort],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ])
    const approvedApplications = opportunities.length
      ? await prisma.application.groupBy({
          by: ['opportunityId'],
          where: {
            opportunityId: { in: opportunities.map((opportunity) => opportunity.id) },
            status: 'APPROVED',
          },
          _count: { _all: true },
        })
      : []
    const approvedCountByOpportunity = new Map(
      approvedApplications.map((application) => [application.opportunityId, application._count._all]),
    )
    const data = opportunities.map((opportunity) => {
      const approvedCount = approvedCountByOpportunity.get(opportunity.id) || 0
      const remainingSlots =
        opportunity.maxMembers === null ? null : Math.max(opportunity.maxMembers - approvedCount, 0)
      return {
        ...opportunity,
        approvedCount,
        remainingSlots,
        isFull: opportunity.maxMembers !== null && remainingSlots === 0,
      }
    })
    return response.json({
      data,
      meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    })
  }),
)

// Pilihan kategori untuk dropdown filter. Tidak bergantung pada pencarian, filter, atau halaman.
// Didaftarkan sebelum route /opportunities/:opportunityId.
router.get(
  '/opportunities/categories',
  asyncHandler(async (request, response) => {
    const rows = await prisma.opportunity.findMany({
      where: visibilityScope(request),
      select: { category: true },
      distinct: ['category'],
      orderBy: { category: 'asc' },
    })
    return response.json({ data: rows.map((row) => row.category) })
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
      include: {
        applicant: {
          select: {
            id: true,
            fullName: true,
            department: true,
            semester: true,
            bio: true,
            portfolioUrl: true,
            skills: {
              select: { level: true, skill: { select: { id: true, name: true } } },
              orderBy: { createdAt: 'asc' },
            },
          },
        },
      },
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
    let result
    try {
      result = await prisma.$transaction(
        async (tx) => {
          const updated = await tx.opportunity.updateMany({
            where: { id: opportunityId, ownerId: request.userId },
            data,
          })
          // Kuota tidak boleh lebih kecil dari jumlah anggota yang sudah disetujui.
          if (updated.count > 0 && typeof data.maxMembers === 'number') {
            const approvedCount = await tx.application.count({
              where: { opportunityId, status: 'APPROVED' },
            })
            if (data.maxMembers < approvedCount) {
              throw businessError(409, `Jumlah anggota tidak boleh kurang dari ${approvedCount} anggota yang sudah disetujui.`)
            }
          }
          return updated
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      )
    } catch (error) {
      if (error.isBusinessError) return response.status(error.status).json({ message: error.message })
      if (error?.code === 'P2034') {
        return response.status(409).json({ message: 'Terjadi perubahan data secara bersamaan. Muat ulang data lalu coba lagi.' })
      }
      throw error
    }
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
    const cvReference = request.body?.message
    if (typeof cvReference !== 'string' || !cvReference.trim() || cvReference.trim().length > 1000) {
      return response.status(400).json({
        message: 'Periksa kembali informasi CV.',
        errors: { message: ['Nama atau tautan file CV wajib diisi dan maksimal 1000 karakter.'] },
      })
    }
    try {
      const application = await prisma.$transaction(
        async (tx) => {
          const opportunity = await tx.opportunity.findUnique({ where: { id: opportunityId } })
          if (!opportunity) throw businessError(404, 'Kesempatan tidak ditemukan.')
          if (opportunity.ownerId === request.userId) throw businessError(400, 'Pemilik tidak dapat melamar ke kesempatannya sendiri.')
          if (opportunity.status !== 'OPEN') throw businessError(409, 'Kesempatan ini sudah ditutup.')
          if (opportunity.deadline && opportunity.deadline <= new Date()) throw businessError(409, 'Tenggat kesempatan ini sudah lewat.')
          if (opportunity.maxMembers) {
            const approvedCount = await tx.application.count({
              where: { opportunityId, status: 'APPROVED' },
            })
            if (approvedCount >= opportunity.maxMembers) {
              throw businessError(409, 'Kuota anggota untuk kesempatan ini sudah terpenuhi.')
            }
          }

          const created = await tx.application.create({
            data: {
              opportunityId,
              applicantId: request.userId,
              message: cvReference.trim(),
            },
            include: { opportunity: { select: { id: true, title: true } } },
          })
          // Catat pengiriman lamaran di transaksi yang sama. Pelaku adalah pelamar.
          await tx.activityLog.create({
            data: {
              userId: request.userId,
              opportunityId,
              applicationId: created.id,
              action: 'APPLICATION_SUBMITTED',
              description: `Lamaran baru dikirim untuk "${opportunity.title}".`,
            },
          })
          return created
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      )
      return response.status(201).json({ data: application })
    } catch (error) {
      if (error.isBusinessError) return response.status(error.status).json({ message: error.message })
      if (error?.code === 'P2002') {
        return response.status(409).json({ message: 'Kamu sudah mengajukan lamaran untuk kesempatan ini.' })
      }
      if (error?.code === 'P2034') {
        return response.status(409).json({ message: 'Terjadi perubahan data secara bersamaan. Muat ulang data lalu coba lagi.' })
      }
      throw error
    }
  }),
)

export default router
