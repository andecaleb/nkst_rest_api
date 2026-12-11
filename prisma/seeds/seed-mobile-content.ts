import {
  GenderRestriction,
  GroupJoinMode,
  GroupMemberRole,
  GroupScope,
  GroupStatus,
  GroupVisibility,
  Audience,
  PostCategory,
  PostStatus,
  PostType,
  PrismaClient,
  RecitationStatus,
  ResourceAccess,
  ResourceCategory,
  ResourceFormat,
  ResourceStatus,
  ResourceType,
} from '@prisma/client';

export async function seedMobileContent(prisma: PrismaClient) {
  const admin = await prisma.member.findFirst({
    where: { deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });
  if (!admin) {
    console.log('No admin member found, skipping mobile content seed.');
    return;
  }

  const churches = await prisma.church.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });
  const members = await prisma.member.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });

  // 1. Seed Published Recitations (including The Lord's Prayer)
  const existingRecitations = await prisma.recitation.count({
    where: { deletedAt: null },
  });
  if (existingRecitations === 0) {
    await prisma.recitation.createMany({
      data: [
        {
          id: '30000000-0001-4000-8000-000000000001',
          title: "The Lord's Prayer (Msen u Ter Wase)",
          body:
            'English (Matthew 6:9-13):\n' +
            'Our Father in heaven, hallowed be your name, your kingdom come, your will be done, on earth as it is in heaven. Give us today our daily bread. And forgive us our debts, as we also have forgiven our debtors. And lead us not into temptation, but deliver us from the evil one. For yours is the kingdom and the power and the glory forever. Amen.\n\n' +
            'Tiv:\n' +
            'Ter wase u sha, i̱ tsegha iti You; tartor Wou u̱ va; i̱ er ishima You shin tar kpaa vough er i eren sha nahan. Na se kwaghyan wase u nyian u una kuma se yô. De se asorabo ase, er se kpaa se deen mba ve eren se akaabo la nahan. De ze a vese hen imeen ga, kpa yima se sha ikyev i ifer la. Gadia tartor man tahav man iengem ka a Ou gbem sha won. Amen.',
          appliesOn: new Date(),
          status: RecitationStatus.published,
          publishedById: admin.id,
          publishedAt: new Date(),
        },
        {
          id: '30000000-0002-4000-8000-000000000002',
          title: 'Weekly Recitation — Isaiah 60:1 (Arise and Shine)',
          body:
            'English:\nArise, shine, for your light has come, and the glory of the Lord rises upon you.\n\n' +
            'Tiv:\nMough sha, ta iwanger, gadia iwanger you va ve, man iengem i Ter due sha a we.',
          appliesOn: new Date(),
          status: RecitationStatus.published,
          publishedById: admin.id,
          publishedAt: new Date(),
        },
        {
          id: '30000000-0003-4000-8000-000000000003',
          title: 'Psalm 23 (Ter Ngu Kuran Mo)',
          body:
            'English:\nThe Lord is my shepherd, I lack nothing. He makes me lie down in green pastures, he leads me beside quiet waters, he refreshes my soul.\n\n' +
            'Tiv:\nTer ngu kuran mo, ma kwagh ngu banen mo ga. A nem m ngu yaven hen ijiir i toho u mondo, A za a mo hen mngerem ma huan.',
          appliesOn: new Date(),
          status: RecitationStatus.published,
          publishedById: admin.id,
          publishedAt: new Date(),
        },
      ],
      skipDuplicates: true,
    });
    console.log('Seeded 3 published recitations (including The Lord\'s Prayer).');
  }

  // 2. Seed Groups & Ministries with real GroupMember records
  const existingGroups = await prisma.group.count({
    where: { deletedAt: null },
  });
  if (existingGroups === 0 && churches.length > 0) {
    const hq = churches.find((c) => c.isHeadquarters) ?? churches[0];
    const groupsSpec = [
      {
        id: '40000000-0001-4000-8000-000000000001',
        name: 'NKST National Youth Fellowship',
        description:
          'Uniting NKST youths across all synods in discipleship, service, and annual conferences.',
        scope: GroupScope.national,
        churchId: hq.id,
        genderRestriction: GenderRestriction.any,
      },
      {
        id: '40000000-0002-4000-8000-000000000002',
        name: 'Women Fellowship',
        description:
          'Christian women fellowship dedicated to prayer, family mentorship, and church hospitality.',
        scope: GroupScope.church,
        churchId: hq.id,
        genderRestriction: GenderRestriction.female,
      },
      {
        id: '40000000-0003-4000-8000-000000000003',
        name: "Men's Ministry",
        description:
          'Equipping godly men for leadership in the home, church, and community.',
        scope: GroupScope.church,
        churchId: hq.id,
        genderRestriction: GenderRestriction.male,
      },
      ...churches.slice(1).map((c, idx) => ({
        id: `40000000-000${idx + 4}-4000-8000-00000000000${idx + 4}`,
        name: `${c.name} Fellowship & Choir`,
        description: `Local church ministry, choir, and Bible study group for ${c.name}.`,
        scope: GroupScope.church,
        churchId: c.id,
        genderRestriction: GenderRestriction.any,
      })),
    ];

    for (const g of groupsSpec) {
      await prisma.group.upsert({
        where: { id: g.id },
        update: {},
        create: {
          id: g.id,
          name: g.name,
          description: g.description,
          scope: g.scope,
          churchId: g.churchId,
          visibility: GroupVisibility.public,
          joinMode: GroupJoinMode.open,
          genderRestriction: g.genderRestriction,
          status: GroupStatus.active,
          createdById: admin.id,
        },
      });

      const eligibleMembers =
        g.scope === GroupScope.national
          ? members
          : members.filter((m) => m.churchId === g.churchId);

      for (let i = 0; i < eligibleMembers.length; i++) {
        const m = eligibleMembers[i];
        await prisma.groupMember.upsert({
          where: { groupId_memberId: { groupId: g.id, memberId: m.id } },
          update: {},
          create: {
            groupId: g.id,
            memberId: m.id,
            role: i === 0 ? GroupMemberRole.admin : GroupMemberRole.member,
          },
        });
      }
    }
    console.log(`Seeded ${groupsSpec.length} groups with real member counts.`);
  }

  // 3. Seed Church Resources (including Order of Service & Study Guides)
  const existingResources = await prisma.resource.count({
    where: { deletedAt: null },
  });
  if (existingResources === 0 && churches.length > 0) {
    for (let i = 0; i < churches.length; i++) {
      const c = churches[i];
      await prisma.resource.upsert({
        where: { id: `50000000-000${i + 1}-4000-8000-000000000001` },
        update: {},
        create: {
          id: `50000000-000${i + 1}-4000-8000-000000000001`,
          ownerId: c.adminMemberId ?? admin.id,
          churchId: c.id,
          title: `${c.name} — Sunday Order of Service & Liturgy`,
          description:
            '08:30 AM Intercessory Prayer & Sunday School | 09:00 AM Call to Worship & Opening Recitation (The Lord\'s Prayer) | 09:30 AM Scripture & Choir | 10:00 AM Sermon | 11:00 AM Offerings & Benediction.',
          category: ResourceCategory.study_and_training,
          resourceType: ResourceType.document,
          format: ResourceFormat.digital,
          access: ResourceAccess.free,
          status: ResourceStatus.approved,
          isChurchOwned: true,
          reviewedById: admin.id,
        },
      });
      await prisma.resource.upsert({
        where: { id: `50000000-000${i + 1}-4000-8000-000000000002` },
        update: {},
        create: {
          id: `50000000-000${i + 1}-4000-8000-000000000002`,
          ownerId: c.adminMemberId ?? admin.id,
          churchId: c.id,
          title: `${c.name} — Catechism & Bible Study Manual`,
          description:
            'Official NKST study guide covering Reformed doctrine, Epistle to the Romans, and Christian living.',
          category: ResourceCategory.books_and_publications,
          resourceType: ResourceType.document,
          format: ResourceFormat.digital,
          access: ResourceAccess.free,
          status: ResourceStatus.approved,
          isChurchOwned: true,
          reviewedById: admin.id,
        },
      });
    }
    console.log(`Seeded ${churches.length * 2} approved church resources.`);
  }

  // 4. Seed 24 Approved Text Posts & Member Adverts (for 20-per-page pagination)
  const existingExtraPosts = await prisma.post.count({
    where: { id: { startsWith: '60000000-' } },
  });
  if (existingExtraPosts === 0 && churches.length > 0 && members.length > 0) {
    const advertBodies = [
      'NKST Member Business Advert: Fresh Benue Yam & Palm Oil delivered nationwide. Contact Deacon Terkula on 0803-555-0199.',
      'Member Advert: Christian Books, Tiv Bibles & Stationery available at Mkar Book Depot.',
      'Member Advert: Tailoring & Choir Robes design by Sister Mimidoo — 10% discount for all NKST choirs.',
      'Member Advert: Solar & Inverter installation services for homes and churches across Lagos, Rivers, and Benue.',
    ];
    const generalBodies = [
      'Grateful to God for His faithfulness this week. Let us keep praying for our synods.',
      'Reminder: Midweek Bible study holds Wednesday at 5:30 PM. Come expectant!',
      'Choir practice for Sunday Thanksgiving holds Friday at 4:30 PM.',
      'May the peace of Christ reign in every NKST household this month.',
      'Youth fellowship outreach this Saturday morning — all youths are invited!',
    ];

    for (let i = 0; i < 24; i++) {
      const member = members[i % members.length];
      const church =
        churches.find((c) => c.id === member.churchId) ??
        churches[i % churches.length];
      const isAdvert = i % 4 === 0;
      const body = isAdvert
        ? advertBodies[(i / 4) % advertBodies.length]
        : generalBodies[i % generalBodies.length];

      await prisma.post.upsert({
        where: {
          id: `60000000-00${String(i + 1).padStart(2, '0')}-4000-8000-000000000001`,
        },
        update: {},
        create: {
          id: `60000000-00${String(i + 1).padStart(2, '0')}-4000-8000-000000000001`,
          authorId: member.id,
          churchId: church.id,
          type: PostType.text,
          category: isAdvert ? PostCategory.advert : PostCategory.general,
          audience: Audience.general,
          body,
          status: PostStatus.approved,
          approvedAt: new Date(Date.now() - i * 3600 * 1000),
        },
      });
    }
    console.log('Seeded 24 approved text & member advert posts for pagination.');
  }
}

if (require.main === module) {
  const prisma = new PrismaClient();
  seedMobileContent(prisma)
    .then(() => console.log('Mobile content seed complete.'))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
