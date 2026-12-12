import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { prisma } from '../lib/prisma.js'
import { asyncHandler } from '../middleware/asyncHandler.js'

const router = Router()
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function createToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' })
}

function publicUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    nrp: user.nrp,
    department: user.department,
    semester: user.semester,
    bio: user.bio,
    portfolioUrl: user.portfolioUrl,
  }
}

router.post(
  '/register',
  asyncHandler(async (request, response) => {
    const { fullName, department, email, password } = request.body || {}
    const errors = {}
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''

    if (typeof fullName !== 'string' || !fullName.trim()) {
      errors.fullName = ['Nama lengkap wajib diisi.']
    }
    if (typeof department !== 'string' || !department.trim()) {
      errors.department = ['Jurusan wajib diisi.']
    }
    if (!emailPattern.test(normalizedEmail)) {
      errors.email = ['Masukkan email yang valid.']
    }
    if (typeof password !== 'string' || password.length < 8) {
      errors.password = ['Password minimal 8 karakter.']
    }

    if (Object.keys(errors).length) {
      return response.status(400).json({ message: 'Periksa kembali data pendaftaran.', errors })
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const user = await prisma.user.create({
      data: {
        fullName: fullName.trim(),
        department: department.trim(),
        email: normalizedEmail,
        passwordHash,
      },
    })

    return response.status(201).json({
      token: createToken(user.id),
      user: publicUser(user),
    })
  }),
)

router.post(
  '/login',
  asyncHandler(async (request, response) => {
    const { email, password } = request.body || {}
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''

    if (!emailPattern.test(normalizedEmail) || typeof password !== 'string' || !password) {
      return response.status(400).json({
        message: 'Email dan password wajib diisi dengan format yang benar.',
        errors: {
          ...(!emailPattern.test(normalizedEmail) && { email: ['Masukkan email yang valid.'] }),
          ...(typeof password !== 'string' || !password
            ? { password: ['Password wajib diisi.'] }
            : {}),
        },
      })
    }

    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } })
    const passwordMatches = user ? await bcrypt.compare(password, user.passwordHash) : false

    if (!user || !passwordMatches) {
      return response.status(401).json({ message: 'Email atau password salah.' })
    }

    return response.json({
      token: createToken(user.id),
      user: publicUser(user),
    })
  }),
)

export default router
