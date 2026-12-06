import {
  AlbumCreatorType,
  AlbumStatus,
  AlbumType,
  ChurchStatus,
  Gender,
  GroupJoinMode,
  GroupMemberRole,
  GroupScope,
  GroupStatus,
  GroupVisibility,
  MediaItemType,
  MediaVerificationStatus,
  PhotoCategory,
  PhotoStatus,
  PrismaClient,
  ProfileVisibility,
  ResourceAccess,
  ResourceCategory,
  ResourceFormat,
  ResourceStatus,
  ResourceType,
  VerificationState,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';

interface SeedMemberSpec {
  firstName: string;
  middleName?: string;
  surname: string;
  email: string;
  phone: string;
  gender: Gender;
  dateOfBirth: string;
  residentialLocation: string;
  isChurchAdmin?: boolean;
  positionTitle?: 'Senior Pastor' | 'Pastor' | 'Catechism Leader' | 'Elders';
  verificationState?: VerificationState;
  profileVisibility?: ProfileVisibility;
}

interface SeedChurchSpec {
  slug: string;
  name: string;
  state: string;
  lga: string;
  town: string;
  address: string;
  landmark: string;
  phones: string[];
  email: string;
  latitude: number;
  longitude: number;
  members: SeedMemberSpec[];
}

const KADUNA_NIGER_CHURCHES: SeedChurchSpec[] = [
  // 3 Churches in Kaduna State
  {
    slug: 'kd-barnawa',
    name: 'NKST Church Barnawa, Kaduna',
    state: 'Kaduna',
    lga: 'Kaduna South',
    town: 'Barnawa',
    address: 'Plot 12, Challawa Crescent, Barnawa, Kaduna South, Kaduna State',
    landmark: 'Near Barnawa Shopping Complex',
    phones: ['+2348034000101'],
    email: 'barnawa.kaduna@nkst.org.ng',
    latitude: 10.4792,
    longitude: 7.4284,
    members: [
      {
        firstName: 'Terhemba',
        middleName: 'Daniel',
        surname: 'Korshima',
        email: 'admin.barnawa@nkst.org.ng',
        phone: '+2348034000101',
        gender: Gender.male,
        dateOfBirth: '1980-03-14',
        residentialLocation: 'Barnawa Phase 1, Kaduna South',
        isChurchAdmin: true,
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Rev. Tyozenda',
        surname: 'Agber',
        email: 'seniorpastor.barnawa@nkst.org.ng',
        phone: '+2348034000102',
        gender: Gender.male,
        dateOfBirth: '1972-08-21',
        residentialLocation: 'Pastors Quarters, Barnawa, Kaduna',
        positionTitle: 'Senior Pastor',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Pastor Iorwuese',
        surname: 'Gundu',
        email: 'pastor.barnawa@nkst.org.ng',
        phone: '+2348034000103',
        gender: Gender.male,
        dateOfBirth: '1984-05-09',
        residentialLocation: 'Narayi High Cost, Kaduna',
        positionTitle: 'Pastor',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Mlumun',
        surname: 'Akaakar',
        email: 'catechism.barnawa@nkst.org.ng',
        phone: '+2348034000104',
        gender: Gender.female,
        dateOfBirth: '1988-11-12',
        residentialLocation: 'Kakuri, Kaduna South',
        positionTitle: 'Catechism Leader',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Terkimbi',
        surname: 'Iorfa',
        email: 'terkimbi.barnawa@nkst.org.ng',
        phone: '+2348034000105',
        gender: Gender.male,
        dateOfBirth: '1993-02-26',
        residentialLocation: 'Television Village, Kaduna',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Kwaghdoo',
        surname: 'Utsa',
        email: 'kwaghdoo.barnawa@nkst.org.ng',
        phone: '+2348034000106',
        gender: Gender.female,
        dateOfBirth: '1995-07-04',
        residentialLocation: 'Sabon Tasha, Kaduna',
        verificationState: VerificationState.pending_verification,
      },
    ],
  },
  {
    slug: 'kd-ungwanrimi',
    name: 'NKST Church Ungwan Rimi, Kaduna',
    state: 'Kaduna',
    lga: 'Kaduna North',
    town: 'Ungwan Rimi',
    address: 'No. 8, Tafawa Balewa Way Extension, Ungwan Rimi, Kaduna North, Kaduna State',
    landmark: 'Opposite Ungwan Rimi GRA Gate',
    phones: ['+2348034000201'],
    email: 'ungwanrimi.kaduna@nkst.org.ng',
    latitude: 10.5264,
    longitude: 7.4549,
    members: [
      {
        firstName: 'Orngu',
        middleName: 'Samuel',
        surname: 'Tarka',
        email: 'admin.ungwanrimi@nkst.org.ng',
        phone: '+2348034000201',
        gender: Gender.male,
        dateOfBirth: '1981-09-18',
        residentialLocation: 'Ungwan Rimi GRA, Kaduna North',
        isChurchAdmin: true,
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Rev. Aondona',
        surname: 'Shija',
        email: 'seniorpastor.ungwanrimi@nkst.org.ng',
        phone: '+2348034000202',
        gender: Gender.male,
        dateOfBirth: '1974-01-30',
        residentialLocation: 'Malali, Kaduna North',
        positionTitle: 'Senior Pastor',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Pastor Terzungwe',
        surname: 'Kula',
        email: 'pastor.ungwanrimi@nkst.org.ng',
        phone: '+2348034000203',
        gender: Gender.male,
        dateOfBirth: '1985-06-15',
        residentialLocation: 'Kawo New Extension, Kaduna',
        positionTitle: 'Pastor',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Nyifun',
        surname: 'Msugh',
        email: 'catechism.ungwanrimi@nkst.org.ng',
        phone: '+2348034000204',
        gender: Gender.female,
        dateOfBirth: '1989-04-22',
        residentialLocation: 'Badarawa, Kaduna North',
        positionTitle: 'Catechism Leader',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Iorhemba',
        surname: 'Vande',
        email: 'iorhemba.ungwanrimi@nkst.org.ng',
        phone: '+2348034000205',
        gender: Gender.male,
        dateOfBirth: '1992-12-08',
        residentialLocation: 'Anguwan Sarki, Kaduna',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Sewuese',
        surname: 'Agera',
        email: 'sewuese.ungwanrimi@nkst.org.ng',
        phone: '+2348034000206',
        gender: Gender.female,
        dateOfBirth: '1997-03-19',
        residentialLocation: 'Kabala Doki, Kaduna',
        verificationState: VerificationState.registered,
      },
    ],
  },
  {
    slug: 'kd-zaria',
    name: 'NKST Church Samaru, Zaria',
    state: 'Kaduna',
    lga: 'Zaria',
    town: 'Samaru',
    address: 'Plot 21, Sokoto Road, Samaru, Zaria, Kaduna State',
    landmark: 'Near Ahmadu Bello University Main Gate',
    phones: ['+2348034000301'],
    email: 'zaria@nkst.org.ng',
    latitude: 11.1512,
    longitude: 7.6546,
    members: [
      {
        firstName: 'Bemshima',
        middleName: 'Paul',
        surname: 'Tyav',
        email: 'admin.zaria@nkst.org.ng',
        phone: '+2348034000301',
        gender: Gender.male,
        dateOfBirth: '1983-07-11',
        residentialLocation: 'Samaru Quarters, Zaria',
        isChurchAdmin: true,
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Rev. Torseer',
        surname: 'Ikyernum',
        email: 'seniorpastor.zaria@nkst.org.ng',
        phone: '+2348034000302',
        gender: Gender.male,
        dateOfBirth: '1970-10-05',
        residentialLocation: 'Sabon Gari, Zaria',
        positionTitle: 'Senior Pastor',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Pastor Terfa',
        surname: 'Atsar',
        email: 'pastor.zaria@nkst.org.ng',
        phone: '+2348034000303',
        gender: Gender.male,
        dateOfBirth: '1986-02-14',
        residentialLocation: 'Hanwa GRA, Zaria',
        positionTitle: 'Pastor',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Doofan',
        surname: 'Orshi',
        email: 'catechism.zaria@nkst.org.ng',
        phone: '+2348034000304',
        gender: Gender.female,
        dateOfBirth: '1990-08-29',
        residentialLocation: 'Samaru, Zaria',
        positionTitle: 'Catechism Leader',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Aondover',
        surname: 'Teryila',
        email: 'aondover.zaria@nkst.org.ng',
        phone: '+2348034000305',
        gender: Gender.male,
        dateOfBirth: '1994-05-17',
        residentialLocation: 'Palladan, Zaria',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Mngohol',
        surname: 'Gbaa',
        email: 'mngohol.zaria@nkst.org.ng',
        phone: '+2348034000306',
        gender: Gender.female,
        dateOfBirth: '1996-11-23',
        residentialLocation: 'Tudun Wada, Zaria',
        verificationState: VerificationState.pending_verification,
      },
    ],
  },

  // 2 Churches in Niger State (Minna)
  {
    slug: 'ng-minna-tunga',
    name: 'NKST Church Tunga, Minna',
    state: 'Niger',
    lga: 'Chanchaga',
    town: 'Minna',
    address: 'Plot 5, Shiroro Road, Tunga, Minna, Niger State',
    landmark: 'Behind Tunga Market, Minna',
    phones: ['+2348035000401'],
    email: 'tunga.minna@nkst.org.ng',
    latitude: 9.6139,
    longitude: 6.5569,
    members: [
      {
        firstName: 'Suurshater',
        middleName: 'Peter',
        surname: 'Ugbah',
        email: 'admin.minna.tunga@nkst.org.ng',
        phone: '+2348035000401',
        gender: Gender.male,
        dateOfBirth: '1979-12-03',
        residentialLocation: 'Tunga Low Cost, Minna, Niger',
        isChurchAdmin: true,
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Rev. Chia',
        surname: 'Katsina',
        email: 'seniorpastor.minna.tunga@nkst.org.ng',
        phone: '+2348035000402',
        gender: Gender.male,
        dateOfBirth: '1971-04-16',
        residentialLocation: 'Sauka Kahuta, Minna, Niger',
        positionTitle: 'Senior Pastor',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Pastor Terlumun',
        surname: 'Orngu',
        email: 'pastor.minna.tunga@nkst.org.ng',
        phone: '+2348035000403',
        gender: Gender.male,
        dateOfBirth: '1983-09-25',
        residentialLocation: 'F-Layout, Minna, Niger',
        positionTitle: 'Pastor',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Mwuese',
        surname: 'Tarkaa',
        email: 'catechism.minna.tunga@nkst.org.ng',
        phone: '+2348035000404',
        gender: Gender.female,
        dateOfBirth: '1987-06-07',
        residentialLocation: 'Tunga, Minna, Niger',
        positionTitle: 'Catechism Leader',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Sesugh',
        surname: 'Akaahan',
        email: 'sesugh.minna.tunga@nkst.org.ng',
        phone: '+2348035000405',
        gender: Gender.male,
        dateOfBirth: '1991-01-19',
        residentialLocation: 'Chanchaga, Minna, Niger',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Nguevese',
        surname: 'Iorhemba',
        email: 'nguevese.minna.tunga@nkst.org.ng',
        phone: '+2348035000406',
        gender: Gender.female,
        dateOfBirth: '1996-08-10',
        residentialLocation: 'Kpakungu, Minna, Niger',
        verificationState: VerificationState.pending_verification,
      },
    ],
  },
  {
    slug: 'ng-minna-bosso',
    name: 'NKST Church Bosso, Minna',
    state: 'Niger',
    lga: 'Bosso',
    town: 'Minna',
    address: 'No. 19, Bosso Estate Road, Bosso, Minna, Niger State',
    landmark: 'Near FUT Minna Bosso Campus',
    phones: ['+2348035000501'],
    email: 'bosso.minna@nkst.org.ng',
    latitude: 9.6524,
    longitude: 6.5267,
    members: [
      {
        firstName: 'Terkura',
        middleName: 'John',
        surname: 'Biam',
        email: 'admin.minna.bosso@nkst.org.ng',
        phone: '+2348035000501',
        gender: Gender.male,
        dateOfBirth: '1982-05-28',
        residentialLocation: 'Bosso Estate, Minna, Niger',
        isChurchAdmin: true,
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Rev. Zaki',
        surname: 'Nomhwange',
        email: 'seniorpastor.minna.bosso@nkst.org.ng',
        phone: '+2348035000502',
        gender: Gender.male,
        dateOfBirth: '1973-11-11',
        residentialLocation: 'Bosso Town, Minna, Niger',
        positionTitle: 'Senior Pastor',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Pastor Terwase',
        surname: 'Adzer',
        email: 'pastor.minna.bosso@nkst.org.ng',
        phone: '+2348035000503',
        gender: Gender.male,
        dateOfBirth: '1986-03-02',
        residentialLocation: 'Maitumbi, Minna, Niger',
        positionTitle: 'Pastor',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Mimidoo',
        surname: 'Kajo',
        email: 'catechism.minna.bosso@nkst.org.ng',
        phone: '+2348035000504',
        gender: Gender.female,
        dateOfBirth: '1990-10-14',
        residentialLocation: 'Gidan Kwano, Minna, Niger',
        positionTitle: 'Catechism Leader',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Bem',
        surname: 'Iorpuu',
        email: 'bem.minna.bosso@nkst.org.ng',
        phone: '+2348035000505',
        gender: Gender.male,
        dateOfBirth: '1995-04-06',
        residentialLocation: 'Okada Road, Bosso, Minna',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Erdoo',
        surname: 'Tyokula',
        email: 'erdoo.minna.bosso@nkst.org.ng',
        phone: '+2348035000506',
        gender: Gender.female,
        dateOfBirth: '1998-07-21',
        residentialLocation: 'Maikunkele, Bosso, Minna',
        verificationState: VerificationState.registered,
      },
    ],
  },
];

function buildDeterministicUuid(prefix: string, churchIdx: number, itemIdx: number): string {
  const cHex = (churchIdx + 1).toString(16).padStart(4, '0');
  const iHex = (itemIdx + 1).toString(16).padStart(12, '0');
  return `${prefix}-${cHex}-4000-8000-${iHex}`;
}

export async function seedKadunaNigerChurches(prisma: PrismaClient) {
  console.log('Seeding 5 NKST churches (3 Kaduna, 2 Niger/Minna) with pastors, members, resources, groups & albums...');

  const defaultPassword = process.env.SEED_MEMBER_PASSWORD || 'Password@123';
  const passwordHash = await bcrypt.hash(defaultPassword, 12);

  const [churchAdminRole, memberRole, platformAdmin, positions] = await Promise.all([
    prisma.role.findUnique({ where: { name: 'CHURCH_ADMIN' } }),
    prisma.role.findUnique({ where: { name: 'MEMBER' } }),
    prisma.member.findFirst({ where: { isPlatformAdmin: true } }),
    prisma.position.findMany({ where: { isActive: true } }),
  ]);

  const positionByTitle = new Map(positions.map((p) => [p.title, p]));

  let totalMembers = 0;
  let totalPastorsAssigned = 0;
  let totalResources = 0;
  let totalGroups = 0;
  let totalPhotos = 0;

  for (let cIdx = 0; cIdx < KADUNA_NIGER_CHURCHES.length; cIdx++) {
    const spec = KADUNA_NIGER_CHURCHES[cIdx];

    const church = await prisma.church.upsert({
      where: {
        name_lga: {
          name: spec.name,
          lga: spec.lga,
        },
      },
      update: {
        state: spec.state,
        town: spec.town,
        address: spec.address,
        landmark: spec.landmark,
        phones: spec.phones,
        email: spec.email,
        latitude: spec.latitude,
        longitude: spec.longitude,
        status: ChurchStatus.active,
      },
      create: {
        name: spec.name,
        state: spec.state,
        lga: spec.lga,
        town: spec.town,
        address: spec.address,
        landmark: spec.landmark,
        phones: spec.phones,
        email: spec.email,
        latitude: spec.latitude,
        longitude: spec.longitude,
        isHeadquarters: false,
        status: ChurchStatus.active,
      },
    });

    const gallery = await prisma.gallery.upsert({
      where: { churchId: church.id },
      update: {},
      create: { churchId: church.id },
    });

    let churchAdminId: string | null = null;
    let seniorPastorId: string | null = null;
    const seededMemberIds: string[] = [];

    for (const memberSpec of spec.members) {
      const verificationState = memberSpec.verificationState ?? VerificationState.verified;
      const member = await prisma.member.upsert({
        where: { email: memberSpec.email },
        update: {
          churchId: church.id,
          state: spec.state,
          lga: spec.lga,
          residentialLocation: memberSpec.residentialLocation,
          verificationState,
        },
        create: {
          firstName: memberSpec.firstName,
          middleName: memberSpec.middleName,
          surname: memberSpec.surname,
          email: memberSpec.email,
          phone: memberSpec.phone,
          passwordHash,
          gender: memberSpec.gender,
          dateOfBirth: new Date(memberSpec.dateOfBirth),
          state: spec.state,
          lga: spec.lga,
          residentialLocation: memberSpec.residentialLocation,
          churchId: church.id,
          verificationState,
          profileVisibility: memberSpec.profileVisibility ?? ProfileVisibility.public,
          isPlatformAdmin: false,
          emailVerifiedAt: new Date(),
          phoneVerifiedAt: new Date(),
        },
      });

      seededMemberIds.push(member.id);
      totalMembers += 1;

      await prisma.notificationPreference.upsert({
        where: { memberId: member.id },
        update: {},
        create: { memberId: member.id },
      });

      const targetRole = memberSpec.isChurchAdmin ? churchAdminRole : memberRole;
      if (targetRole) {
        const existingAssignment = await prisma.memberRole.findFirst({
          where: { memberId: member.id, roleId: targetRole.id, churchId: church.id },
        });
        if (!existingAssignment) {
          await prisma.memberRole.create({
            data: {
              memberId: member.id,
              roleId: targetRole.id,
              churchId: church.id,
              assignedBy: platformAdmin?.id ?? member.id,
            },
          });
        }
      }

      if (memberSpec.isChurchAdmin) {
        churchAdminId = member.id;
        await prisma.church.update({
          where: { id: church.id },
          data: { adminMemberId: member.id },
        });
      }

      if (memberSpec.positionTitle === 'Senior Pastor') {
        seniorPastorId = member.id;
      }

      // Assign Pastor / Senior Pastor / Catechism Leader / Elders position
      if (memberSpec.positionTitle) {
        const pos = positionByTitle.get(memberSpec.positionTitle);
        if (pos) {
          const existingPosAssign = await prisma.positionAssignment.findFirst({
            where: {
              churchId: church.id,
              positionId: pos.id,
              memberId: member.id,
              endedAt: null,
            },
          });
          if (!existingPosAssign) {
            // For 1-seat positions, only create if no active holder exists yet
            const activeCount =
              pos.maxSeats !== null
                ? await prisma.positionAssignment.count({
                    where: { churchId: church.id, positionId: pos.id, endedAt: null },
                  })
                : 0;
            if (pos.maxSeats === null || activeCount < pos.maxSeats) {
              await prisma.positionAssignment.create({
                data: {
                  churchId: church.id,
                  positionId: pos.id,
                  memberId: member.id,
                  assignedById: churchAdminId ?? platformAdmin?.id ?? member.id,
                },
              });
              totalPastorsAssigned += 1;
            }
          }
        }
      }
    }

    const actorId = churchAdminId ?? seniorPastorId ?? seededMemberIds[0];

    // Seed 3 Central Library / Church Resources per church
    const resourceTemplates = [
      {
        title: `${spec.name} — Sunday Sermon Digest`,
        description: `Compiled Sunday sermon outlines and scripture study notes from ${spec.name} (${spec.town}, ${spec.state}).`,
        category: ResourceCategory.sermons,
        resourceType: ResourceType.document,
        format: ResourceFormat.digital,
        access: ResourceAccess.free,
        fileUrl: `https://cdn.nkst.org.ng/resources/${spec.slug}/sunday-sermon-digest.pdf`,
        fileName: `${spec.slug}-sunday-sermon-digest.pdf`,
      },
      {
        title: `${spec.name} — Catechism & New Believers Manual`,
        description: `Official NKST catechism study guide for candidates and new members at ${spec.name}.`,
        category: ResourceCategory.study_and_training,
        resourceType: ResourceType.document,
        format: ResourceFormat.digital,
        access: ResourceAccess.free,
        fileUrl: `https://cdn.nkst.org.ng/resources/${spec.slug}/catechism-manual.pdf`,
        fileName: `${spec.slug}-catechism-manual.pdf`,
      },
      {
        title: `${spec.name} — Atsam a Tiv Hymnbook (Hard Copy)`,
        description: `Printed edition of the NKST Tiv Hymnbook available for pickup through the ${spec.town} church bookshop.`,
        category: ResourceCategory.hymns_and_music,
        resourceType: ResourceType.physical,
        format: ResourceFormat.hard_copy,
        access: ResourceAccess.paid,
        price: 3500,
        stock: 25,
        fileUrl: `https://cdn.nkst.org.ng/resources/${spec.slug}/hymnbook-cover.jpg`,
        fileName: `${spec.slug}-hymnbook-cover.jpg`,
      },
    ];

    for (let rIdx = 0; rIdx < resourceTemplates.length; rIdx++) {
      const rTpl = resourceTemplates[rIdx];
      const resourceId = buildDeterministicUuid('30000000', cIdx, rIdx);
      await prisma.resource.upsert({
        where: { id: resourceId },
        update: {
          title: rTpl.title,
          description: rTpl.description,
          status: ResourceStatus.approved,
          isChurchOwned: true,
          reviewedById: actorId,
        },
        create: {
          id: resourceId,
          ownerId: seniorPastorId ?? actorId,
          churchId: church.id,
          title: rTpl.title,
          description: rTpl.description,
          category: rTpl.category,
          resourceType: rTpl.resourceType,
          format: rTpl.format,
          access: rTpl.access,
          price: rTpl.price ?? null,
          stock: rTpl.stock ?? null,
          status: ResourceStatus.approved,
          isChurchOwned: true,
          reviewedById: actorId,
          reviewNote: 'Approved official church resource',
        },
      });

      await prisma.resourceFile.deleteMany({ where: { resourceId } });
      await prisma.resourceFile.create({
        data: {
          resourceId,
          fileUrl: rTpl.fileUrl,
          fileName: rTpl.fileName,
          mimeType: rTpl.format === ResourceFormat.digital ? 'application/pdf' : 'image/jpeg',
          sizeBytes: 245760,
          isPreviewImage: rTpl.format !== ResourceFormat.digital,
        },
      });
      totalResources += 1;
    }

    // Seed 2 Church Groups per church
    const groupTemplates = [
      {
        name: `${spec.town} Youth Fellowship`,
        description: `Youth ministry, discipleship, and community outreach group for ${spec.name}.`,
      },
      {
        name: `${spec.town} Women Fellowship (Mbaasev)`,
        description: `Women prayer, fellowship, and service ministry at ${spec.name}.`,
      },
    ];

    for (let gIdx = 0; gIdx < groupTemplates.length; gIdx++) {
      const gTpl = groupTemplates[gIdx];
      const groupId = buildDeterministicUuid('40000000', cIdx, gIdx);
      await prisma.group.upsert({
        where: { id: groupId },
        update: {
          name: gTpl.name,
          description: gTpl.description,
          status: GroupStatus.active,
        },
        create: {
          id: groupId,
          name: gTpl.name,
          description: gTpl.description,
          scope: GroupScope.church,
          churchId: church.id,
          visibility: GroupVisibility.public,
          joinMode: GroupJoinMode.open,
          status: GroupStatus.active,
          createdById: actorId,
        },
      });

      for (let mIdx = 0; mIdx < seededMemberIds.length; mIdx++) {
        const mId = seededMemberIds[mIdx];
        await prisma.groupMember.upsert({
          where: { groupId_memberId: { groupId, memberId: mId } },
          update: {},
          create: {
            groupId,
            memberId: mId,
            role: mId === actorId ? GroupMemberRole.admin : GroupMemberRole.member,
          },
        });
      }
      totalGroups += 1;
    }

    // Seed 1 Official Church Gallery Album + 2 Approved Photos per church
    const albumId = buildDeterministicUuid('50000000', cIdx, 0);
    await prisma.album.upsert({
      where: { id: albumId },
      update: {
        title: `${spec.name} — Worship & Fellowship`,
        status: AlbumStatus.ACTIVE,
      },
      create: {
        id: albumId,
        galleryId: gallery.id,
        churchId: church.id,
        albumType: AlbumType.OFFICIAL,
        creatorType: AlbumCreatorType.ADMIN,
        status: AlbumStatus.ACTIVE,
        title: `${spec.name} — Worship & Fellowship`,
        description: `Official congregation worship and community highlights from ${spec.name}.`,
        eventName: 'Sunday Worship Service',
        createdById: actorId,
      },
    });

    const photoUrls = [
      'https://images.unsplash.com/photo-1438232992991-995b7058bbb3?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1519491050282-cf00c82424b4?auto=format&fit=crop&w=1200&q=80',
    ];
    for (let pIdx = 0; pIdx < photoUrls.length; pIdx++) {
      const photoId = buildDeterministicUuid('60000000', cIdx, pIdx);
      await prisma.photo.upsert({
        where: { id: photoId },
        update: {
          status: PhotoStatus.approved,
          verificationStatus: MediaVerificationStatus.VERIFIED,
        },
        create: {
          id: photoId,
          albumId,
          churchId: church.id,
          uploaderId: actorId,
          mediaType: MediaItemType.IMAGE,
          fileUrl: photoUrls[pIdx],
          caption: `${spec.name} Sunday Worship Highlight #${pIdx + 1}`,
          category: PhotoCategory.worship_service,
          eventName: 'Sunday Worship Service',
          hasMinors: false,
          consentConfirmed: true,
          status: PhotoStatus.approved,
          verificationStatus: MediaVerificationStatus.VERIFIED,
          approvedById: actorId,
          approvedAt: new Date(),
          verifiedById: actorId,
          verifiedAt: new Date(),
        },
      });
      totalPhotos += 1;
    }

    console.log(
      `Seeded ${spec.name} (${spec.lga}, ${spec.state}) — 6 members/pastors, 3 resources, 2 groups, 1 album (2 photos).`,
    );
  }

  console.log(
    `Kaduna & Niger seed complete: ${KADUNA_NIGER_CHURCHES.length} churches, ${totalMembers} members, ${totalPastorsAssigned} pastor/leader assignments, ${totalResources} resources, ${totalGroups} groups, ${totalPhotos} gallery photos.`,
  );
}
