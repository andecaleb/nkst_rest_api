import {
  Audience,
  MediaKind,
  PostCategory,
  PostStatus,
  PostType,
  PrismaClient,
} from '@prisma/client';

interface PostTemplate {
  type: PostType;
  category: PostCategory;
  audience: Audience;
  status: PostStatus;
  isOfficial?: boolean;
  isPinned?: boolean;
  daysAgo: number;
  buildBody: (churchName: string, town: string, state: string) => string;
  media: Array<{ fileUrl: string; fileName: string; sizeBytes: number }>;
}

const POST_TEMPLATES: PostTemplate[] = [
  {
    type: PostType.image,
    category: PostCategory.announcement,
    audience: Audience.general,
    status: PostStatus.approved,
    isOfficial: true,
    isPinned: true,
    daysAgo: 1,
    buildBody: (name, town, state) =>
      `Official Announcement from ${name} (${town}, ${state}): Combined Sunday Thanksgiving & Communion Service holds this Sunday at 8:30 AM. All fellowship groups are encouraged to attend.`,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1438232992991-995b7058bbb3?auto=format&fit=crop&w=1200&q=80',
        fileName: 'thanksgiving-communion-service.jpg',
        sizeBytes: 342100,
      },
      {
        fileUrl: 'https://images.unsplash.com/photo-1519491050282-cf00c82424b4?auto=format&fit=crop&w=1200&q=80',
        fileName: 'sanctuary-worship-gathering.jpg',
        sizeBytes: 298400,
      },
    ],
  },
  {
    type: PostType.image,
    category: PostCategory.announcement,
    audience: Audience.church,
    status: PostStatus.approved,
    isOfficial: true,
    daysAgo: 2,
    buildBody: (name, town) =>
      `Mid-Week Bible Study & Prayer Vigil at ${name}, ${town} holds this Wednesday at 5:30 PM. Come with your study guide as we continue through the Epistle to the Romans.`,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=1200&q=80',
        fileName: 'midweek-bible-study.jpg',
        sizeBytes: 274500,
      },
    ],
  },
  {
    type: PostType.image,
    category: PostCategory.general,
    audience: Audience.general,
    status: PostStatus.approved,
    daysAgo: 3,
    buildBody: (name) =>
      `Grateful for a spirit-filled Sunday worship at ${name}! The choir rendition of our traditional Tiv hymns lifted every heart in the congregation.`,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1510915361894-db8b60106cb1?auto=format&fit=crop&w=1200&q=80',
        fileName: 'sunday-choir-ministration.jpg',
        sizeBytes: 289300,
      },
      {
        fileUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80',
        fileName: 'worship-team-instruments.jpg',
        sizeBytes: 241900,
      },
    ],
  },
  {
    type: PostType.image,
    category: PostCategory.news,
    audience: Audience.general,
    status: PostStatus.approved,
    daysAgo: 4,
    buildBody: (name, town) =>
      `Youth Fellowship at ${name} (${town}) successfully concluded its 3-day digital skills and entrepreneurship workshop with strong participation from young professionals.`,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1200&q=80',
        fileName: 'youth-skills-workshop.jpg',
        sizeBytes: 365200,
      },
    ],
  },
  {
    type: PostType.image,
    category: PostCategory.news,
    audience: Audience.general,
    status: PostStatus.approved,
    daysAgo: 5,
    buildBody: (name, town, state) =>
      `Community Medical Outreach Report: ${name} Health & Welfare Ministry provided free blood pressure screening, eye checks, and consultations to residents in ${town}, ${state}.`,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1200&q=80',
        fileName: 'community-medical-outreach.jpg',
        sizeBytes: 312400,
      },
    ],
  },
  {
    type: PostType.image,
    category: PostCategory.notice,
    audience: Audience.church,
    status: PostStatus.approved,
    daysAgo: 6,
    buildBody: (name) =>
      `Notice to all Women Fellowship members of ${name}: Monthly prayer breakfast holds this Saturday at 7:30 AM in the main fellowship hall. Please invite a sister.`,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1200&q=80',
        fileName: 'women-fellowship-breakfast.jpg',
        sizeBytes: 256900,
      },
    ],
  },
  {
    type: PostType.image,
    category: PostCategory.advert,
    audience: Audience.general,
    status: PostStatus.approved,
    daysAgo: 7,
    buildBody: (name) =>
      `New hardcover and pocket editions of the NKST Hymnbook (Atsam a Tiv) and study manuals are now available at the ${name} bookshop and Central Library marketplace.`,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=1200&q=80',
        fileName: 'nkst-hymnbook-marketplace.jpg',
        sizeBytes: 334500,
      },
    ],
  },
  {
    type: PostType.image,
    category: PostCategory.important,
    audience: Audience.church,
    status: PostStatus.approved,
    daysAgo: 8,
    buildBody: (name) =>
      `IMPORTANT: All ${name} members are reminded to complete membership verification through their Church Admin or Catechism Leader to unlock full platform features.`,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=1200&q=80',
        fileName: 'membership-verification-notice.jpg',
        sizeBytes: 268400,
      },
    ],
  },
  {
    type: PostType.image,
    category: PostCategory.general,
    audience: Audience.church,
    status: PostStatus.pending_review,
    daysAgo: 1,
    buildBody: (name, town) =>
      `Highlights from our ${name} Men Fellowship Saturday community sanitation and visitation outreach in ${town}. Thank you to everyone who joined early!`,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1559027615-cd4628902d4a?auto=format&fit=crop&w=1200&q=80',
        fileName: 'men-fellowship-outreach.jpg',
        sizeBytes: 352700,
      },
    ],
  },
  {
    type: PostType.text,
    category: PostCategory.notice,
    audience: Audience.church,
    status: PostStatus.pending_review,
    daysAgo: 2,
    buildBody: (name) =>
      `Reminder for ${name} Catechism Class: Q4 registration closes this Sunday after second service. Candidates should meet the Catechism Leader at the front vestry.`,
    media: [],
  },
];

function buildDeterministicPostId(churchIndex: number, postIndex: number): string {
  const cHex = (churchIndex + 1).toString(16).padStart(4, '0');
  const pHex = (postIndex + 1).toString(16).padStart(12, '0');
  return `20000000-${cHex}-4000-8000-${pHex}`;
}

export async function seedPosts(prisma: PrismaClient) {
  console.log('Seeding 10 posts per church from existing church members...');

  // Clean up previous 10000000-... seed batch if present
  await prisma.post.deleteMany({
    where: { id: { startsWith: '10000000-0000-4000-8000-' } },
  });

  const churches = await prisma.church.findMany({
    where: { deletedAt: null },
    include: {
      members: {
        where: { deletedAt: null },
        select: { id: true, email: true },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: [{ isHeadquarters: 'desc' }, { name: 'asc' }],
  });

  let totalPosts = 0;
  let totalMedia = 0;

  for (let cIdx = 0; cIdx < churches.length; cIdx++) {
    const church = churches[cIdx];
    if (church.members.length === 0) {
      console.warn(`Skipping ${church.name}: no existing members found.`);
      continue;
    }

    for (let pIdx = 0; pIdx < POST_TEMPLATES.length; pIdx++) {
      const tpl = POST_TEMPLATES[pIdx];
      const postId = buildDeterministicPostId(cIdx, pIdx);

      // Official announcements prefer the church admin; other posts pick randomly from existing members
      const randomMember =
        church.members[Math.floor(Math.random() * church.members.length)];
      const authorId =
        tpl.isOfficial && church.adminMemberId ? church.adminMemberId : randomMember.id;

      const createdAt = new Date(
        Date.now() - (tpl.daysAgo * 24 + cIdx * 3 + pIdx) * 60 * 60 * 1000,
      );
      const approvedAt = tpl.status === PostStatus.approved ? createdAt : null;
      const body = tpl.buildBody(church.name, church.town, church.state);

      await prisma.post.upsert({
        where: { id: postId },
        update: {
          authorId,
          churchId: church.id,
          type: tpl.type,
          category: tpl.category,
          audience: tpl.audience,
          audienceChurchId: tpl.audience === Audience.church ? church.id : null,
          body,
          status: tpl.status,
          isOfficial: tpl.isOfficial ?? false,
          publisherLabel: tpl.isOfficial ? church.name : null,
          isPinned: tpl.isPinned ?? false,
          approvedAt,
        },
        create: {
          id: postId,
          authorId,
          churchId: church.id,
          type: tpl.type,
          category: tpl.category,
          audience: tpl.audience,
          audienceChurchId: tpl.audience === Audience.church ? church.id : null,
          body,
          status: tpl.status,
          isOfficial: tpl.isOfficial ?? false,
          publisherLabel: tpl.isOfficial ? church.name : null,
          isPinned: tpl.isPinned ?? false,
          approvedAt,
          createdAt,
        },
      });

      await prisma.postMedia.deleteMany({ where: { postId } });
      if (tpl.media.length > 0) {
        await prisma.postMedia.createMany({
          data: tpl.media.map((m, mIdx) => ({
            postId,
            kind: MediaKind.image,
            fileUrl: m.fileUrl,
            fileName: m.fileName,
            mimeType: 'image/jpeg',
            sizeBytes: m.sizeBytes,
            position: mIdx,
          })),
        });
        totalMedia += tpl.media.length;
      }

      totalPosts += 1;
    }

    console.log(
      `Seeded ${POST_TEMPLATES.length} posts for ${church.name} (${church.members.length} members pool).`,
    );
  }

  console.log(`Seeded ${totalPosts} posts across ${churches.length} churches with ${totalMedia} image attachments.`);
}
