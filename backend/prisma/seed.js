import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const skills = [
  'React.js',
  'Tailwind CSS',
  'PostgreSQL',
  'UI/UX Design',
  'Node.js',
  'Prisma ORM',
  'Express.js',
  'Figma',
  'Python',
]

async function seedSkills() {
  for (const name of skills) {
    await prisma.skill.upsert({
      where: { name },
      update: {},
      create: { name },
    })
  }
  console.log(`Seeded ${skills.length} skills.`)
}

seedSkills()
  .catch((error) => {
    console.error('Unable to seed skills:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
