import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { authenticate } from '../middleware/authenticate.js'

const router = Router()
const applicationStatuses = ['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED']

// Batas jumlah item daftar pada dashboard. Agregat tetap dihitung dari seluruh data.
const RECENT_APPLICATION_LIMIT = 5
const RECENT_GOAL_LIMIT = 5
const RECENT_ACTIVITY_LIMIT = 10

// Rumus progres sama dengan Goal Planner (M4).
function progressOf(completed, total) {
  return total === 0 ? 0 : Math.round((completed / total) * 100)
}

function readFilters(query) {
  const errors = {}
  const category = typeof query.category === 'string' ? query.category.trim() : ''
  const status = typeof query.status === 'string' ? query.status.trim() : ''
  if (category.length > 80) errors.category = ['Kategori maksimal 80 karakter.']
  if (status && !applicationStatuses.includes(status)) errors.status = ['Status lamaran tidak valid.']
  return { filters: { category: category || null, status: status || null }, errors }
}

router.use(authenticate)

router.get(
  '/dashboard',
  asyncHandler(async (request, response) => {
    const { filters, errors } = readFilters(request.query)
    if (Object.keys(errors).length) {
      return response.status(400).json({ message: 'Filter dashboard tidak valid.', errors })
    }

    const userId = request.userId
    const now = new Date()
    const reportWhere = {
      applicantId: userId,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.category ? { opportunity: { category: filters.category } } : {}),
    }

    const [
      user,
      openOpportunities,
      myApplications,
      activeTeams,
      totalGoals,
      totalTasks,
      completedTasks,
      categoryRows,
      reportRows,
      recentApplications,
      goals,
      recentActivity,
      skills,
    ] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { fullName: true } }),
      // Sama dengan cakupan halaman Kesempatan: status OPEN dan tenggat belum lewat.
      prisma.opportunity.count({
        where: { status: 'OPEN', OR: [{ deadline: null }, { deadline: { gt: now } }] },
      }),
      prisma.application.count({ where: { applicantId: userId } }),
      // Kesempatan milik sendiri atau yang diikuti lewat TeamMember; setiap kesempatan dihitung sekali.
      prisma.opportunity.count({
        where: { OR: [{ ownerId: userId }, { teamMembers: { some: { userId } } }] },
      }),
      prisma.goal.count({ where: { userId } }),
      prisma.task.count({ where: { goal: { userId } } }),
      prisma.task.count({ where: { goal: { userId }, status: 'COMPLETED' } }),
      // Pilihan kategori filter: kategori dari seluruh lamaran pengguna (tanpa filter).
      prisma.opportunity.findMany({
        where: { applications: { some: { applicantId: userId } } },
        select: { category: true },
        distinct: ['category'],
        orderBy: { category: 'asc' },
      }),
      // Seluruh lamaran yang cocok dengan filter, hanya field yang diperlukan untuk agregasi.
      prisma.application.findMany({
        where: reportWhere,
        select: { status: true, opportunity: { select: { category: true } } },
      }),
      prisma.application.findMany({
        where: reportWhere,
        select: {
          id: true,
          status: true,
          createdAt: true,
          opportunity: { select: { id: true, title: true, category: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: RECENT_APPLICATION_LIMIT,
      }),
      prisma.goal.findMany({
        where: { userId },
        select: {
          id: true,
          title: true,
          deadline: true,
          opportunity: { select: { id: true, title: true, status: true } },
          tasks: { select: { status: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: RECENT_GOAL_LIMIT,
      }),
      // Hanya aktivitas milik sendiri, aktivitas pada kesempatan milik sendiri,
      // atau aktivitas tentang lamaran yang dikirim pengguna ini.
      prisma.activityLog.findMany({
        where: {
          OR: [
            { userId },
            { opportunity: { ownerId: userId } },
            { application: { applicantId: userId } },
          ],
        },
        select: {
          id: true,
          action: true,
          description: true,
          createdAt: true,
          opportunity: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: RECENT_ACTIVITY_LIMIT,
      }),
      prisma.userSkill.findMany({
        where: { userId },
        select: { level: true, skill: { select: { id: true, name: true } } },
        orderBy: { skill: { name: 'asc' } },
      }),
    ])

    const byStatus = Object.fromEntries(applicationStatuses.map((status) => [status, 0]))
    const categoryCounts = new Map()
    for (const row of reportRows) {
      byStatus[row.status] += 1
      const category = row.opportunity.category
      categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1)
    }
    const byCategory = [...categoryCounts.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category))

    return response.json({
      data: {
        user: { fullName: user?.fullName ?? null },
        overview: {
          openOpportunities,
          myApplications,
          activeTeams,
          totalGoals,
          totalTasks,
          completedTasks,
          taskCompletionRate: progressOf(completedTasks, totalTasks),
        },
        applicationReport: {
          filters,
          total: reportRows.length,
          byStatus,
          byCategory,
          recent: recentApplications.map((application) => ({
            id: application.id,
            status: application.status,
            createdAt: application.createdAt,
            opportunity: application.opportunity,
          })),
        },
        filterOptions: {
          categories: categoryRows.map((row) => row.category),
          statuses: applicationStatuses,
        },
        goals: goals.map(({ tasks, ...goal }) => {
          const completed = tasks.filter((task) => task.status === 'COMPLETED').length
          return { ...goal, totalTasks: tasks.length, completedTasks: completed, progress: progressOf(completed, tasks.length) }
        }),
        recentActivity,
        skills: skills.map((item) => ({ id: item.skill.id, name: item.skill.name, level: item.level })),
        generatedAt: now,
      },
    })
  }),
)

export default router
