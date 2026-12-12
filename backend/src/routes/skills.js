import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { authenticate } from '../middleware/authenticate.js'

const router = Router()
const validLevels = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED']
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

router.use(authenticate)

router.get(
  '/skills',
  asyncHandler(async (request, response) => {
    const skills = await prisma.skill.findMany({ orderBy: { name: 'asc' } })
    return response.json({ data: skills })
  }),
)

router.post(
  '/users/me/skills',
  asyncHandler(async (request, response) => {
    const { skillId, level = 'BEGINNER' } = request.body || {}
    const errors = {}

    if (typeof skillId !== 'string' || !uuidPattern.test(skillId)) {
      errors.skillId = ['Pilih skill yang valid.']
    }
    if (!validLevels.includes(level)) {
      errors.level = ['Level harus Beginner, Intermediate, atau Advanced.']
    }
    if (Object.keys(errors).length) {
      return response.status(400).json({ message: 'Periksa kembali skill yang dipilih.', errors })
    }

    const userSkill = await prisma.userSkill.create({
      data: { userId: request.userId, skillId, level },
      include: { skill: true },
    })

    return response.status(201).json({
      data: {
        id: userSkill.skillId,
        skillId: userSkill.skillId,
        name: userSkill.skill.name,
        level: userSkill.level,
      },
    })
  }),
)

router.delete(
  '/users/me/skills/:skillId',
  asyncHandler(async (request, response) => {
    const { skillId } = request.params
    if (!uuidPattern.test(skillId)) {
      return response.status(400).json({ message: 'ID skill tidak valid.' })
    }

    const result = await prisma.userSkill.deleteMany({
      where: { userId: request.userId, skillId },
    })
    if (result.count === 0) {
      return response.status(404).json({ message: 'Skill tidak ditemukan pada profil pengguna.' })
    }

    return response.status(204).end()
  }),
)

export default router
