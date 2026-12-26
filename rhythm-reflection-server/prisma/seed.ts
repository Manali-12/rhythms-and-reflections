import { PrismaClient, HabitType } from '@prisma/client';

const prisma = new PrismaClient();
const DEFAULT_WORKSPACE_ID = 'default-workspace';

async function main() {
  await prisma.workspace.upsert({
    where: { id: DEFAULT_WORKSPACE_ID },
    update: { name: 'Rhythm & Reflection' },
    create: { id: DEFAULT_WORKSPACE_ID, name: 'Rhythm & Reflection' },
  });

  const presets = [
    { name: '10,000 steps', type: HabitType.NUMERIC, targetValue: 10000, unit: 'steps', color: '#4f8a6b', counterKey: 'steps' },
    { name: '5L water intake', type: HabitType.NUMERIC, targetValue: 5, unit: 'L', color: '#4a90a4', counterKey: 'water' },
    { name: '2 hrs study', type: HabitType.NUMERIC, targetValue: 2, unit: 'hrs', color: '#8b6fb0', counterKey: 'study' },
    { name: '10 job applications', type: HabitType.NUMERIC, targetValue: 10, unit: 'applications', color: '#d08c60', counterKey: 'jobs' },
  ];

  for (const [i, p] of presets.entries()) {
    const existing = await prisma.habit.findFirst({ where: { workspaceId: DEFAULT_WORKSPACE_ID, name: p.name } });
    if (!existing) {
      await prisma.habit.create({
        data: {
          workspaceId: DEFAULT_WORKSPACE_ID,
          name: p.name,
          type: p.type,
          targetValue: p.targetValue,
          unit: p.unit,
          color: p.color,
          counterKey: p.counterKey ?? null,
          sortOrder: i,
          scheduleDays: [0, 1, 2, 3, 4, 5, 6],
        },
      });
    }
  }

  console.log('Seed complete');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
