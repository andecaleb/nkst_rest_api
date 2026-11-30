import {
  Audience,
  MediaKind,
  PostCategory,
  PostStatus,
  PostType,
  PrismaClient,
} from '@prisma/client';

interface SeedMediaSpec {
  fileUrl: string;
  fileName: string;
  sizeBytes: number;
}

interface SeedPostSpec {
  id: string;
  authorEmail: string;
  type: PostType;
  category: PostCategory;
  audience: Audience;
  body: string;
  status: PostStatus;
  isOfficial?: boolean;
  publisherLabel?: string;
  isPinned?: boolean;
  daysAgo: number;
  media: SeedMediaSpec[];
}

const SEED_POSTS: SeedPostSpec[] = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    authorEmail: 'admin@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.announcement,
    audience: Audience.general,
    body: '2026 NKST Annual Synod Assembly at National Headquarters, Mkar. Delegates from all classes and local congregations are requested to complete accreditation before Friday 4:00 PM.',
    status: PostStatus.approved,
    isOfficial: true,
    publisherLabel: 'NKST National Headquarters, Mkar',
    isPinned: true,
    daysAgo: 1,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1438232992991-995b7058bbb3?auto=format&fit=crop&w=1200&q=80',
        fileName: 'mkar-synod-assembly-hall.jpg',
        sizeBytes: 342100,
      },
      {
        fileUrl: 'https://images.unsplash.com/photo-1519491050282-cf00c82424b4?auto=format&fit=crop&w=1200&q=80',
        fileName: 'synod-delegates-worship.jpg',
        sizeBytes: 298400,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    authorEmail: 'admin.ikorodu@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.announcement,
    audience: Audience.church,
    body: 'Special Thanksgiving & Harvest Service at NKST Church Ikorodu this Sunday at 8:30 AM. All fellowship groups are encouraged to attend in full uniform.',
    status: PostStatus.approved,
    isOfficial: true,
    publisherLabel: 'NKST Church Ikorodu',
    daysAgo: 2,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=1200&q=80',
        fileName: 'ikorodu-thanksgiving-service.jpg',
        sizeBytes: 315800,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    authorEmail: 'admin.portharcourt@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.announcement,
    audience: Audience.church,
    body: 'Port Harcourt Mid-Week Bible Study & Prayer Vigil holds this Wednesday at 5:30 PM at Rumuola Link Road sanctuary. Come expectant!',
    status: PostStatus.approved,
    isOfficial: true,
    publisherLabel: 'NKST Church Port Harcourt',
    daysAgo: 3,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=1200&q=80',
        fileName: 'ph-bible-study-open-scripture.jpg',
        sizeBytes: 274500,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    authorEmail: 'dooshima.tarkaa@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.general,
    audience: Audience.general,
    body: 'Grateful for a wonderful Sunday worship experience in Ikorodu! The choir rendition of our traditional Tiv hymns lifted every spirit in the sanctuary.',
    status: PostStatus.approved,
    daysAgo: 4,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1510915361894-db8b60106cb1?auto=format&fit=crop&w=1200&q=80',
        fileName: 'choir-worship-sunday.jpg',
        sizeBytes: 289300,
      },
      {
        fileUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80',
        fileName: 'choir-instruments.jpg',
        sizeBytes: 241900,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000005',
    authorEmail: 'aondowase.orngu@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.news,
    audience: Audience.general,
    body: 'NKST Youth Fellowship Lagos Chapter successfully concluded its 3-day digital skills and entrepreneurship bootcamp with over 140 young members certified.',
    status: PostStatus.approved,
    daysAgo: 5,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1200&q=80',
        fileName: 'youth-bootcamp-session.jpg',
        sizeBytes: 365200,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000006',
    authorEmail: 'seember.gbaa@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.news,
    audience: Audience.general,
    body: 'Medical Outreach Report: NKST Port Harcourt Health Ministry provided free blood pressure screening, eye checks, and medications to 210 residents in Rumuokoro.',
    status: PostStatus.approved,
    daysAgo: 6,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1200&q=80',
        fileName: 'medical-outreach-ph.jpg',
        sizeBytes: 312400,
      },
      {
        fileUrl: 'https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&fit=crop&w=1200&q=80',
        fileName: 'community-care-team.jpg',
        sizeBytes: 287600,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000007',
    authorEmail: 'admin.lokoja@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.news,
    audience: Audience.general,
    body: 'Foundation stone laid for the new NKST Church Lokoja Children & Catechism Wing along Ganaja Village Road. Praise God for faithful stewardship!',
    status: PostStatus.approved,
    daysAgo: 7,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=80',
        fileName: 'lokoja-building-project.jpg',
        sizeBytes: 398100,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000008',
    authorEmail: 'nguveren.iorhemba@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.notice,
    audience: Audience.church,
    body: 'Notice to all Ikorodu Women Fellowship members: Monthly prayer breakfast has been rescheduled to Saturday 7:30 AM at the main fellowship hall.',
    status: PostStatus.approved,
    daysAgo: 8,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1200&q=80',
        fileName: 'women-fellowship-notice.jpg',
        sizeBytes: 256900,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000009',
    authorEmail: 'kator.msugh@nkst.org.ng',
    type: PostType.text,
    category: PostCategory.notice,
    audience: Audience.church,
    body: 'Reminder: Catechism registration for the Q4 intake closes this Sunday after second service. Please bring your baptismal or transfer reference if applicable.',
    status: PostStatus.approved,
    daysAgo: 9,
    media: [],
  },
  {
    id: '10000000-0000-4000-8000-000000000010',
    authorEmail: 'mimidoo.agera@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.notice,
    audience: Audience.general,
    body: 'Choir rehearsal schedule update for Lokoja & Kogi Zone: Combined Easter Cantata rehearsals begin next Tuesday at 5:00 PM.',
    status: PostStatus.approved,
    daysAgo: 10,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
        fileName: 'cantata-rehearsal-notice.jpg',
        sizeBytes: 301200,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000011',
    authorEmail: 'bem.katsina@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.advert,
    audience: Audience.general,
    body: 'New edition of the NKST Hymnbook (Atsam a Tiv) hardcover & pocket editions are now available through the church bookshop and Central Library marketplace.',
    status: PostStatus.approved,
    daysAgo: 11,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=1200&q=80',
        fileName: 'nkst-hymnbook-editions.jpg',
        sizeBytes: 334500,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000012',
    authorEmail: 'seember.gbaa@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.advert,
    audience: Audience.general,
    body: 'NKST Women Cooperative Catering & Event Services in Port Harcourt — available for weddings, dedications, and church conventions. Contact our fellowship desk.',
    status: PostStatus.approved,
    daysAgo: 12,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=1200&q=80',
        fileName: 'fellowship-catering-advert.jpg',
        sizeBytes: 292800,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000013',
    authorEmail: 'dooshima.tarkaa@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.advert,
    audience: Audience.church,
    body: 'Annual Youth Convention Polo Shirts & Souvenirs are ready for pre-order in Ikorodu. Sizes S to XXL available; pick up at the Youth Desk after Sunday service.',
    status: PostStatus.approved,
    daysAgo: 13,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=80',
        fileName: 'youth-convention-shirts.jpg',
        sizeBytes: 245600,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000014',
    authorEmail: 'admin@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.important,
    audience: Audience.general,
    body: 'IMPORTANT: All NKST members are reminded to complete membership verification through their local church admin or catechism leader to unlock full community features.',
    status: PostStatus.approved,
    daysAgo: 14,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=1200&q=80',
        fileName: 'membership-verification-guide.jpg',
        sizeBytes: 268400,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000015',
    authorEmail: 'admin.ikorodu@nkst.org.ng',
    type: PostType.text,
    category: PostCategory.important,
    audience: Audience.church,
    body: 'Important Security & Safeguarding Reminder: Photos involving minors uploaded to church galleries must have explicit guardian consent checked before moderation review.',
    status: PostStatus.approved,
    daysAgo: 15,
    media: [],
  },
  {
    id: '10000000-0000-4000-8000-000000000016',
    authorEmail: 'admin.portharcourt@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.important,
    audience: Audience.church,
    body: 'Important Traffic & Parking Advisory: Due to road maintenance near Rumuola Junction this Sunday, please use the rear church gate for vehicle drop-offs.',
    status: PostStatus.approved,
    daysAgo: 16,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1449824913935-59a10b8d2000?auto=format&fit=crop&w=1200&q=80',
        fileName: 'parking-advisory-map.jpg',
        sizeBytes: 329100,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000017',
    authorEmail: 'aondowase.orngu@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.general,
    audience: Audience.general,
    body: 'Morning devotional reflection from Psalm 121: "I lift up my eyes to the mountains—where does my help come from? My help comes from the LORD." Wishing every NKST family a blessed week.',
    status: PostStatus.pending_review,
    daysAgo: 1,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80',
        fileName: 'morning-devotional-mountains.jpg',
        sizeBytes: 384200,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000018',
    authorEmail: 'kator.msugh@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.general,
    audience: Audience.church,
    body: 'Highlights from our Port Harcourt Men Fellowship Saturday sanitation and community outreach exercise. Thank you to everyone who showed up early!',
    status: PostStatus.pending_review,
    daysAgo: 2,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1559027615-cd4628902d4a?auto=format&fit=crop&w=1200&q=80',
        fileName: 'men-fellowship-outreach.jpg',
        sizeBytes: 352700,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000019',
    authorEmail: 'mimidoo.agera@nkst.org.ng',
    type: PostType.image,
    category: PostCategory.news,
    audience: Audience.church,
    body: 'NKST Lokoja Youth Choir invited to minister at the Kogi State Christian Association Unity Carol next month. Rehearsals hold every Thursday and Saturday.',
    status: PostStatus.pending_review,
    daysAgo: 2,
    media: [
      {
        fileUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80',
        fileName: 'lokoja-youth-choir.jpg',
        sizeBytes: 318900,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000020',
    authorEmail: 'bem.katsina@nkst.org.ng',
    type: PostType.text,
    category: PostCategory.general,
    audience: Audience.general,
    body: 'Does anyone have study notes from last week’s Synod Doctrine Seminar on Christian Stewardship? Would appreciate a copy in the Central Library.',
    status: PostStatus.pending_review,
    daysAgo: 3,
    media: [],
  },
];

export async function seedPosts(prisma: PrismaClient) {
  console.log('Seeding 20 NKST community posts across categories with image media...');

  const emails = Array.from(new Set(SEED_POSTS.map((p) => p.authorEmail)));
  const members = await prisma.member.findMany({
    where: { email: { in: emails } },
    select: { id: true, email: true, churchId: true },
  });
  const memberByEmail = new Map(members.map((m) => [m.email, m]));

  let seededCount = 0;
  let mediaCount = 0;

  for (const spec of SEED_POSTS) {
    const author = memberByEmail.get(spec.authorEmail);
    if (!author) {
      console.warn(`Skipping post ${spec.id}: author ${spec.authorEmail} not found.`);
      continue;
    }

    const createdAt = new Date(Date.now() - spec.daysAgo * 24 * 60 * 60 * 1000);
    const approvedAt = spec.status === PostStatus.approved ? createdAt : null;

    await prisma.post.upsert({
      where: { id: spec.id },
      update: {
        type: spec.type,
        category: spec.category,
        audience: spec.audience,
        audienceChurchId: spec.audience === Audience.church ? author.churchId : null,
        body: spec.body,
        status: spec.status,
        isOfficial: spec.isOfficial ?? false,
        publisherLabel: spec.publisherLabel ?? null,
        isPinned: spec.isPinned ?? false,
        approvedAt,
      },
      create: {
        id: spec.id,
        authorId: author.id,
        churchId: author.churchId,
        type: spec.type,
        category: spec.category,
        audience: spec.audience,
        audienceChurchId: spec.audience === Audience.church ? author.churchId : null,
        body: spec.body,
        status: spec.status,
        isOfficial: spec.isOfficial ?? false,
        publisherLabel: spec.publisherLabel ?? null,
        isPinned: spec.isPinned ?? false,
        approvedAt,
        createdAt,
      },
    });

    // Sync media idempotently
    await prisma.postMedia.deleteMany({ where: { postId: spec.id } });
    if (spec.media.length > 0) {
      await prisma.postMedia.createMany({
        data: spec.media.map((m, idx) => ({
          postId: spec.id,
          kind: MediaKind.image,
          fileUrl: m.fileUrl,
          fileName: m.fileName,
          mimeType: 'image/jpeg',
          sizeBytes: m.sizeBytes,
          position: idx,
        })),
      });
      mediaCount += spec.media.length;
    }

    seededCount += 1;
  }

  console.log(`Seeded ${seededCount} posts with ${mediaCount} image attachments.`);
}
