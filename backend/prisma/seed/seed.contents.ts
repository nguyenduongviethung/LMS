import { ContentType } from '@prisma/client';
import { prisma } from '../../src/database/client';

export async function seedContents() {
  const demoClassNames = Array.from({ length: 5 }, (_, index) => `Class ${index + 1}`);
  const sessions = await prisma.session.findMany({
    where: { deletedAt: null, class: { name: { in: demoClassNames }, deletedAt: null } },
    orderBy: [{ classId: 'asc' }, { startTime: 'asc' }, { name: 'asc' }],
    select: {
      sessionId: true,
      name: true,
      sessionContents: {
        select: {
          contentId: true,
          content: { select: { contentId: true, name: true, type: true } },
        },
      },
    },
  });

  if (sessions.length === 0) {
    console.warn('No sessions found, skip seedContents');
    return;
  }

  const activityTypes = [
    { type: ContentType.ASSIGNMENT, label: 'Class assignment' },
    { type: ContentType.HOMEWORK, label: 'Homework' },
    { type: ContentType.QUIZ, label: 'Test' },
  ];

  for (const session of sessions) {
    const configs = [
      {
        type: ContentType.LECTURE_MATERIAL,
        suffix: 'Lecture',
        description: `Lesson material for ${session.name}`,
        requiredScore: null,
        reuseExistingType: true,
      },
      ...activityTypes.flatMap(({ type, label }) =>
        [1, 2, 3].map(index => ({
          type,
          suffix: `${label} ${index}`,
          description: `${label} ${index} for ${session.name}`,
          requiredScore: 7,
          reuseExistingType: index === 1,
        })),
      ),
    ];
    const reusedContentIds = new Set<string>();

    for (const [order, cfg] of configs.entries()) {
      const contentName = `${session.name} - ${cfg.suffix}`;
      const linkedByType = cfg.reuseExistingType
        ? session.sessionContents.find(({ content }) =>
          content.type === cfg.type && !reusedContentIds.has(content.contentId),
        )?.content
        : undefined;
      const existingByName = linkedByType
        ? undefined
        : await prisma.content.findFirst({
          where: { name: contentName, deletedAt: null },
        });
      let content = linkedByType ?? existingByName;

      if (content) {
        content = await prisma.content.update({
          where: { contentId: content.contentId },
          data: {
            name: contentName,
            description: cfg.description,
            type: cfg.type,
            requiredScore: cfg.requiredScore,
            deadline: cfg.type === ContentType.LECTURE_MATERIAL
              ? null
              : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        });
      } else {
        content = await prisma.content.create({
          data: {
            name: contentName,
            description: cfg.description,
            type: cfg.type,
            requiredScore: cfg.requiredScore,
            deadline: cfg.type === ContentType.LECTURE_MATERIAL
              ? null
              : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        });
      }

      reusedContentIds.add(content.contentId);
      await prisma.sessionContent.upsert({
        where: {
          sessionId_contentId: {
            sessionId: session.sessionId,
            contentId: content.contentId,
          },
        },
        create: { sessionId: session.sessionId, contentId: content.contentId, order },
        update: { order },
      });
    }
  }

  console.log('Seeded lecture material and 3 assignments, 3 homework items, and 3 tests per session');
}
