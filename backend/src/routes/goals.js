import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { authenticate } from '../middleware/authenticate.js'

const router = Router()
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const goalFields = ['title', 'description', 'deadline', 'opportunityId']
const taskFields = ['title', 'description', 'deadline', 'status']
const taskStatuses = ['PENDING', 'IN_PROGRESS', 'COMPLETED']

// Hanya id, judul, dan status kesempatan yang ditautkan. Tidak ada data pelamar/tim.
const opportunitySummary = { select: { id: true, title: true, status: true } }
const taskOrder = [{ createdAt: 'asc' }]

// Progres dihitung dari tugas, tidak disimpan di database.
function withProgress(goal) {
  const { tasks, ...rest } = goal
  const totalTasks = tasks.length
  const completedTasks = tasks.filter((task) => task.status === 'COMPLETED').length
  const progress = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100)
  return { ...rest, totalTasks, completedTasks, progress }
}

function validateFields(body, fields, partial) {
  const data = {}
  const errors = {}
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key)

  const textField = (key, label, maxLength, required = false) => {
    if (!has(key) && partial) return
    if (!has(key) || (!required && (body[key] === null || body[key] === ''))) {
      if (required) errors[key] = [`${label} wajib diisi.`]
      else data[key] = null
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
  textField('description', 'Deskripsi', 5000)

  if (!partial || has('deadline')) {
    const deadline = body.deadline
    if (!has('deadline') || deadline === '' || deadline === null) {
      data.deadline = null
    } else if (typeof deadline !== 'string' || Number.isNaN(Date.parse(deadline))) {
      errors.deadline = ['Tenggat waktu tidak valid.']
    } else {
      data.deadline = /^\d{4}-\d{2}-\d{2}$/.test(deadline)
        ? new Date(`${deadline}T23:59:59.999Z`)
        : new Date(deadline)
    }
  }

  if (fields.includes('opportunityId') && (!partial || has('opportunityId'))) {
    const opportunityId = body.opportunityId
    if (!has('opportunityId') || opportunityId === '' || opportunityId === null) {
      data.opportunityId = null
    } else if (typeof opportunityId !== 'string' || !uuidPattern.test(opportunityId)) {
      errors.opportunityId = ['Kesempatan yang dipilih tidak valid.']
    } else {
      data.opportunityId = opportunityId
    }
  }

  if (fields.includes('status') && (!partial || has('status'))) {
    const status = body.status ?? 'PENDING'
    if (!taskStatuses.includes(status)) errors.status = ['Status tugas tidak valid.']
    else data.status = status
  }

  if (partial && !Object.keys(body).some((key) => fields.includes(key))) {
    errors.data = ['Tidak ada data yang dapat diperbarui.']
  }
  return { data, errors }
}

function readBody(request) {
  return request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
}

// Pastikan kesempatan yang ditautkan benar-benar ada.
async function opportunityExists(opportunityId) {
  if (!opportunityId) return true
  const opportunity = await prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { id: true } })
  return Boolean(opportunity)
}

// Mengembalikan goal milik pengguna, atau mengirim respons 400/403/404.
async function findOwnedGoal(request, response) {
  const { goalId } = request.params
  if (!uuidPattern.test(goalId)) {
    response.status(400).json({ message: 'ID goal tidak valid.' })
    return null
  }
  const goal = await prisma.goal.findUnique({ where: { id: goalId }, select: { id: true, userId: true } })
  if (!goal) {
    response.status(404).json({ message: 'Goal tidak ditemukan.' })
    return null
  }
  if (goal.userId !== request.userId) {
    response.status(403).json({ message: 'Anda tidak memiliki akses ke goal ini.' })
    return null
  }
  return goal
}

// Mengembalikan tugas yang benar-benar milik goal tersebut, atau mengirim 400/404.
async function findGoalTask(request, response, goalId) {
  const { taskId } = request.params
  if (!uuidPattern.test(taskId)) {
    response.status(400).json({ message: 'ID tugas tidak valid.' })
    return null
  }
  const task = await prisma.task.findFirst({ where: { id: taskId, goalId }, select: { id: true } })
  if (!task) {
    response.status(404).json({ message: 'Tugas tidak ditemukan pada goal ini.' })
    return null
  }
  return task
}

async function loadGoal(goalId, includeTasks) {
  const goal = await prisma.goal.findUnique({
    where: { id: goalId },
    include: {
      opportunity: opportunitySummary,
      tasks: includeTasks ? { orderBy: taskOrder } : { select: { status: true } },
    },
  })
  const result = withProgress(goal)
  if (includeTasks) result.tasks = goal.tasks
  return result
}

router.use(authenticate)

// Pilihan kesempatan untuk dropdown goal: hanya id, judul, dan status.
router.get(
  '/goals/opportunity-options',
  asyncHandler(async (request, response) => {
    const opportunities = await prisma.opportunity.findMany({
      select: { id: true, title: true, status: true },
      orderBy: { title: 'asc' },
    })
    return response.json({ data: opportunities })
  }),
)

router.get(
  '/goals',
  asyncHandler(async (request, response) => {
    const goals = await prisma.goal.findMany({
      where: { userId: request.userId },
      include: { opportunity: opportunitySummary, tasks: { select: { status: true } } },
      orderBy: { createdAt: 'desc' },
    })
    return response.json({ data: goals.map(withProgress) })
  }),
)

router.post(
  '/goals',
  asyncHandler(async (request, response) => {
    const { data, errors } = validateFields(readBody(request), goalFields, false)
    if (Object.keys(errors).length) {
      return response.status(400).json({ message: 'Data goal tidak valid.', errors })
    }
    if (!(await opportunityExists(data.opportunityId))) {
      return response.status(400).json({
        message: 'Kesempatan yang dipilih tidak ditemukan.',
        errors: { opportunityId: ['Kesempatan yang dipilih tidak ditemukan.'] },
      })
    }
    const goal = await prisma.goal.create({ data: { ...data, userId: request.userId }, select: { id: true } })
    return response.status(201).json({ data: await loadGoal(goal.id, true) })
  }),
)

router.get(
  '/goals/:goalId',
  asyncHandler(async (request, response) => {
    const goal = await findOwnedGoal(request, response)
    if (!goal) return undefined
    return response.json({ data: await loadGoal(goal.id, true) })
  }),
)

router.patch(
  '/goals/:goalId',
  asyncHandler(async (request, response) => {
    const goal = await findOwnedGoal(request, response)
    if (!goal) return undefined
    const { data, errors } = validateFields(readBody(request), goalFields, true)
    if (Object.keys(errors).length) {
      return response.status(400).json({ message: 'Data goal tidak valid.', errors })
    }
    if (!(await opportunityExists(data.opportunityId))) {
      return response.status(400).json({
        message: 'Kesempatan yang dipilih tidak ditemukan.',
        errors: { opportunityId: ['Kesempatan yang dipilih tidak ditemukan.'] },
      })
    }
    await prisma.goal.update({ where: { id: goal.id }, data })
    return response.json({ data: await loadGoal(goal.id, true) })
  }),
)

router.delete(
  '/goals/:goalId',
  asyncHandler(async (request, response) => {
    const goal = await findOwnedGoal(request, response)
    if (!goal) return undefined
    // Tugas ikut terhapus melalui relasi onDelete: Cascade.
    await prisma.goal.delete({ where: { id: goal.id } })
    return response.json({ data: { id: goal.id } })
  }),
)

router.post(
  '/goals/:goalId/tasks',
  asyncHandler(async (request, response) => {
    const goal = await findOwnedGoal(request, response)
    if (!goal) return undefined
    const { data, errors } = validateFields(readBody(request), taskFields, false)
    if (Object.keys(errors).length) {
      return response.status(400).json({ message: 'Data tugas tidak valid.', errors })
    }
    const task = await prisma.task.create({ data: { ...data, goalId: goal.id } })
    return response.status(201).json({ data: task })
  }),
)

router.patch(
  '/goals/:goalId/tasks/:taskId',
  asyncHandler(async (request, response) => {
    const goal = await findOwnedGoal(request, response)
    if (!goal) return undefined
    const task = await findGoalTask(request, response, goal.id)
    if (!task) return undefined
    const { data, errors } = validateFields(readBody(request), taskFields, true)
    if (Object.keys(errors).length) {
      return response.status(400).json({ message: 'Data tugas tidak valid.', errors })
    }
    const updatedTask = await prisma.task.update({ where: { id: task.id }, data })
    return response.json({ data: updatedTask })
  }),
)

router.delete(
  '/goals/:goalId/tasks/:taskId',
  asyncHandler(async (request, response) => {
    const goal = await findOwnedGoal(request, response)
    if (!goal) return undefined
    const task = await findGoalTask(request, response, goal.id)
    if (!task) return undefined
    await prisma.task.delete({ where: { id: task.id } })
    return response.json({ data: { id: task.id } })
  }),
)

export default router
