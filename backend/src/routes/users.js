import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { authenticate } from '../middleware/authenticate.js'

const router = Router()

function profileWithSkills(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    nrp: user.nrp,
    department: user.department,
    semester: user.semester,
    bio: user.bio,
    portfolioUrl: user.portfolioUrl,
    skills: user.skills.map(({ skillId, level, skill }) => ({
      id: skillId,
      skillId,
      name: skill.name,
      level,
    })),
  }
}

router.use(authenticate)

router.get(
  '/me',
  asyncHandler(async (request, response) => {
    const user = await prisma.user.findUnique({
      where: { id: request.userId },
      include: { skills: { include: { skill: true }, orderBy: { createdAt: 'asc' } } },
    })

    if (!user) return response.status(404).json({ message: 'Pengguna tidak ditemukan.' })
    return response.json({ data: profileWithSkills(user) })
  }),
)

router.patch(
  '/me',
  asyncHandler(async (request, response) => {
    const body = request.body || {}
    const data = {}
    const errors = {}
    const has = (key) => Object.prototype.hasOwnProperty.call(body, key)

    if (has('fullName')) {
      if (typeof body.fullName !== 'string' || !body.fullName.trim()) {
        errors.fullName = ['Nama lengkap wajib diisi.']
      } else {
        data.fullName = body.fullName.trim()
      }
    }

    if (has('nrp')) {
      if (typeof body.nrp !== 'string' || body.nrp.length > 30) {
        errors.nrp = ['NRP harus berupa teks maksimal 30 karakter.']
      } else {
        data.nrp = body.nrp.trim() || null
      }
    }

    if (has('department')) {
      if (typeof body.department !== 'string' || body.department.length > 120) {
        errors.department = ['Jurusan harus berupa teks maksimal 120 karakter.']
      } else {
        data.department = body.department.trim() || null
      }
    }

    if (has('semester')) {
      const semester = Number(body.semester)
      if (!Number.isInteger(semester) || semester < 1 || semester > 14) {
        errors.semester = ['Semester harus berupa angka 1 sampai 14.']
      } else {
        data.semester = semester
      }
    }

    if (has('bio')) {
      if (typeof body.bio !== 'string' || body.bio.length > 500) {
        errors.bio = ['Bio maksimal 500 karakter.']
      } else {
        data.bio = body.bio.trim() || null
      }
    }

    if (has('portfolioUrl')) {
      if (typeof body.portfolioUrl !== 'string') {
        errors.portfolioUrl = ['Link portfolio tidak valid.']
      } else if (body.portfolioUrl.trim()) {
        try {
          const url = new URL(body.portfolioUrl.trim())
          if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid protocol')
          data.portfolioUrl = url.toString()
        } catch {
          errors.portfolioUrl = ['Masukkan URL yang valid dan diawali http:// atau https://.']
        }
      } else {
        data.portfolioUrl = null
      }
    }

    if (!Object.keys(body).some((key) => ['fullName', 'nrp', 'department', 'semester', 'bio', 'portfolioUrl'].includes(key))) {
      errors.profile = ['Tidak ada data profil yang dapat diperbarui.']
    }

    if (Object.keys(errors).length) {
      return response.status(400).json({ message: 'Periksa kembali data profil.', errors })
    }

    const user = await prisma.user.update({
      where: { id: request.userId },
      data,
      include: { skills: { include: { skill: true }, orderBy: { createdAt: 'asc' } } },
    })

    return response.json({ data: profileWithSkills(user) })
  }),
)

export default router
