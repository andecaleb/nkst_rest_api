import {
  ChurchStatus,
  Gender,
  PrismaClient,
  ProfileVisibility,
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
  verificationState?: VerificationState;
  profileVisibility?: ProfileVisibility;
}

interface SeedChurchSpec {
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

const SEED_CHURCHES: SeedChurchSpec[] = [
  {
    name: 'NKST Church Ikorodu',
    state: 'Lagos',
    lga: 'Ikorodu',
    town: 'Ikorodu',
    address: 'Plot 14, Benson Avenue, Agric, Ikorodu, Lagos State, Nigeria',
    landmark: 'Near Agric Bus Stop, Ikorodu',
    phones: ['+2348021000101'],
    email: 'ikorodu@nkst.org.ng',
    latitude: 6.6194,
    longitude: 3.5105,
    members: [
      {
        firstName: 'Terver',
        middleName: 'Joseph',
        surname: 'Akaahan',
        email: 'admin.ikorodu@nkst.org.ng',
        phone: '+2348021000101',
        gender: Gender.male,
        dateOfBirth: '1982-04-15',
        residentialLocation: 'Agric Estate, Ikorodu, Lagos',
        isChurchAdmin: true,
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Dooshima',
        surname: 'Tarkaa',
        email: 'dooshima.tarkaa@nkst.org.ng',
        phone: '+2348021000102',
        gender: Gender.female,
        dateOfBirth: '1991-07-22',
        residentialLocation: 'Igbogbo, Ikorodu, Lagos',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Aondowase',
        surname: 'Orngu',
        email: 'aondowase.orngu@nkst.org.ng',
        phone: '+2348021000103',
        gender: Gender.male,
        dateOfBirth: '1988-11-03',
        residentialLocation: 'Ebute, Ikorodu, Lagos',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Nguveren',
        surname: 'Iorhemba',
        email: 'nguveren.iorhemba@nkst.org.ng',
        phone: '+2348021000104',
        gender: Gender.female,
        dateOfBirth: '1994-02-18',
        residentialLocation: 'Odogunyan, Ikorodu, Lagos',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Bem',
        surname: 'Katsina',
        email: 'bem.katsina@nkst.org.ng',
        phone: '+2348021000105',
        gender: Gender.male,
        dateOfBirth: '1996-09-10',
        residentialLocation: 'Benson, Ikorodu, Lagos',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Mwuese',
        surname: 'Shija',
        email: 'mwuese.shija@nkst.org.ng',
        phone: '+2348021000106',
        gender: Gender.female,
        dateOfBirth: '1990-05-27',
        residentialLocation: 'Ipakodo, Ikorodu, Lagos',
        verificationState: VerificationState.pending_verification,
      },
      {
        firstName: 'Sesugh',
        surname: 'Tyav',
        email: 'sesugh.tyav@nkst.org.ng',
        phone: '+2348021000107',
        gender: Gender.male,
        dateOfBirth: '1998-12-04',
        residentialLocation: 'Itamaga, Ikorodu, Lagos',
        verificationState: VerificationState.pending_verification,
      },
      {
        firstName: 'Mngohol',
        surname: 'Agber',
        email: 'mngohol.agber@nkst.org.ng',
        phone: '+2348021000108',
        gender: Gender.female,
        dateOfBirth: '1993-08-19',
        residentialLocation: 'Ogolonto, Ikorodu, Lagos',
        verificationState: VerificationState.registered,
        profileVisibility: ProfileVisibility.private,
      },
    ],
  },
  {
    name: 'NKST Church Port Harcourt',
    state: 'Rivers',
    lga: 'Port Harcourt',
    town: 'Port Harcourt',
    address: 'No. 28, Rumuola Link Road, Port Harcourt, Rivers State, Nigeria',
    landmark: 'Opposite Rumuola Junction Flyover',
    phones: ['+2348022000201'],
    email: 'portharcourt@nkst.org.ng',
    latitude: 4.8156,
    longitude: 7.0498,
    members: [
      {
        firstName: 'Terna',
        middleName: 'Samuel',
        surname: 'Ugbah',
        email: 'admin.portharcourt@nkst.org.ng',
        phone: '+2348022000201',
        gender: Gender.male,
        dateOfBirth: '1980-06-12',
        residentialLocation: 'GRA Phase 2, Port Harcourt, Rivers',
        isChurchAdmin: true,
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Seember',
        surname: 'Gbaa',
        email: 'seember.gbaa@nkst.org.ng',
        phone: '+2348022000202',
        gender: Gender.female,
        dateOfBirth: '1992-03-14',
        residentialLocation: 'Rumuokoro, Port Harcourt, Rivers',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Kator',
        surname: 'Msugh',
        email: 'kator.msugh@nkst.org.ng',
        phone: '+2348022000203',
        gender: Gender.male,
        dateOfBirth: '1987-10-08',
        residentialLocation: 'Trans-Amadi, Port Harcourt, Rivers',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Wandoo',
        surname: 'Atsar',
        email: 'wandoo.atsar@nkst.org.ng',
        phone: '+2348022000204',
        gender: Gender.female,
        dateOfBirth: '1995-01-25',
        residentialLocation: 'Choba, Port Harcourt, Rivers',
        verificationState: VerificationState.pending_verification,
      },
      {
        firstName: 'Iorfa',
        surname: 'Kula',
        email: 'iorfa.kula@nkst.org.ng',
        phone: '+2348022000205',
        gender: Gender.male,
        dateOfBirth: '1997-09-30',
        residentialLocation: 'Eliozu, Port Harcourt, Rivers',
        verificationState: VerificationState.registered,
      },
    ],
  },
  {
    name: 'NKST Church Lokoja',
    state: 'Kogi',
    lga: 'Lokoja',
    town: 'Lokoja',
    address: 'Plot 7, Ganaja Village Road, Lokoja, Kogi State, Nigeria',
    landmark: 'Near Ganaja Junction, Lokoja',
    phones: ['+2348023000301'],
    email: 'lokoja@nkst.org.ng',
    latitude: 7.8023,
    longitude: 6.7333,
    members: [
      {
        firstName: 'Tor',
        middleName: 'Daniel',
        surname: 'Ikyernum',
        email: 'admin.lokoja@nkst.org.ng',
        phone: '+2348023000301',
        gender: Gender.male,
        dateOfBirth: '1983-11-20',
        residentialLocation: 'Phase 2, Lokongoma, Lokoja, Kogi',
        isChurchAdmin: true,
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Mimidoo',
        surname: 'Agera',
        email: 'mimidoo.agera@nkst.org.ng',
        phone: '+2348023000302',
        gender: Gender.female,
        dateOfBirth: '1993-04-09',
        residentialLocation: 'Ganaja Village, Lokoja, Kogi',
        verificationState: VerificationState.verified,
      },
      {
        firstName: 'Orseer',
        surname: 'Vande',
        email: 'orseer.vande@nkst.org.ng',
        phone: '+2348023000303',
        gender: Gender.male,
        dateOfBirth: '1996-06-17',
        residentialLocation: 'Adankolo, Lokoja, Kogi',
        verificationState: VerificationState.pending_verification,
      },
    ],
  },
];

export async function seedChurchesAndMembers(prisma: PrismaClient) {
  console.log('Seeding 3 NKST churches (Ikorodu, Port Harcourt, Lokoja) and 16 members...');

  const defaultPassword = process.env.SEED_MEMBER_PASSWORD || 'Password@123';
  const passwordHash = await bcrypt.hash(defaultPassword, 12);

  const [churchAdminRole, memberRole, platformAdmin] = await Promise.all([
    prisma.role.findUnique({ where: { name: 'CHURCH_ADMIN' } }),
    prisma.role.findUnique({ where: { name: 'MEMBER' } }),
    prisma.member.findFirst({ where: { isPlatformAdmin: true } }),
  ]);

  let totalMembersSeeded = 0;

  for (const churchSpec of SEED_CHURCHES) {
    const church = await prisma.church.upsert({
      where: {
        name_lga: {
          name: churchSpec.name,
          lga: churchSpec.lga,
        },
      },
      update: {
        state: churchSpec.state,
        town: churchSpec.town,
        address: churchSpec.address,
        landmark: churchSpec.landmark,
        phones: churchSpec.phones,
        email: churchSpec.email,
        latitude: churchSpec.latitude,
        longitude: churchSpec.longitude,
        status: ChurchStatus.active,
      },
      create: {
        name: churchSpec.name,
        state: churchSpec.state,
        lga: churchSpec.lga,
        town: churchSpec.town,
        address: churchSpec.address,
        landmark: churchSpec.landmark,
        phones: churchSpec.phones,
        email: churchSpec.email,
        latitude: churchSpec.latitude,
        longitude: churchSpec.longitude,
        isHeadquarters: false,
        status: ChurchStatus.active,
      },
    });

    await prisma.gallery.upsert({
      where: { churchId: church.id },
      update: {},
      create: { churchId: church.id },
    });

    for (const memberSpec of churchSpec.members) {
      const verificationState = memberSpec.verificationState ?? VerificationState.verified;
      const member = await prisma.member.upsert({
        where: { email: memberSpec.email },
        update: {
          churchId: church.id,
          state: churchSpec.state,
          lga: churchSpec.lga,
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
          state: churchSpec.state,
          lga: churchSpec.lga,
          residentialLocation: memberSpec.residentialLocation,
          churchId: church.id,
          verificationState,
          profileVisibility: memberSpec.profileVisibility ?? ProfileVisibility.public,
          isPlatformAdmin: false,
          emailVerifiedAt: new Date(),
          phoneVerifiedAt: new Date(),
        },
      });

      await prisma.notificationPreference.upsert({
        where: { memberId: member.id },
        update: {},
        create: { memberId: member.id },
      });

      const targetRole = memberSpec.isChurchAdmin ? churchAdminRole : memberRole;
      if (targetRole) {
        const existingAssignment = await prisma.memberRole.findFirst({
          where: {
            memberId: member.id,
            roleId: targetRole.id,
            churchId: church.id,
          },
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
        await prisma.church.update({
          where: { id: church.id },
          data: { adminMemberId: member.id },
        });
      }

      totalMembersSeeded += 1;
    }

    console.log(
      `Seeded ${church.name} (${churchSpec.lga}, ${churchSpec.state}) with ${churchSpec.members.length} members.`,
    );
  }

  console.log(`Seeded ${SEED_CHURCHES.length} churches and ${totalMembersSeeded} members total.`);
}
