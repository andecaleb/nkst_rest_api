import { PrismaService } from '../../database/prisma.service';
import { AcknowledgeMemberDto, DirectValidateMemberDto, RejectVerificationDto, ReviewVerificationDto, SubmitVerificationRequestDto } from './dto/verification.dto';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuthorizationService } from '../positions/authorization.service';
export declare class OnboardingService {
    private readonly prisma;
    private readonly authorizationService?;
    constructor(prisma: PrismaService, authorizationService?: AuthorizationService | undefined);
    getMyVerificationStatus(user: AuthenticatedUser): Promise<{
        member: {
            churchId: string;
            id: string;
            verificationState: import(".prisma/client").$Enums.VerificationState;
            platformVerified: boolean;
        } | null;
        requests: {
            reviewer: {
                id: string;
                fullName: string;
                photoUrl: string;
                churchId: string;
                church: {
                    id: string;
                    name: string;
                    state?: string;
                    lga?: string;
                } | undefined;
                isVerified: boolean;
                verificationBadge: string;
                profileVisibility: import(".prisma/client").$Enums.ProfileVisibility;
            } | null;
            acknowledgementCount: number;
            acknowledgementsRequired: number;
            acknowledgementsProgress: string | null;
            acknowledgements: {
                id: string;
                note: string | null;
                createdAt: Date;
                acknowledger: {
                    id: string;
                    fullName: string;
                    photoUrl: string;
                    churchId: string;
                    church: {
                        id: string;
                        name: string;
                        state?: string;
                        lga?: string;
                    } | undefined;
                    isVerified: boolean;
                    verificationBadge: string;
                    profileVisibility: import(".prisma/client").$Enums.ProfileVisibility;
                } | null;
            }[];
            church: {
                name: string;
                id: string;
            };
            churchId: string;
            id: string;
            status: import(".prisma/client").$Enums.VerificationRequestStatus;
            createdAt: Date;
            updatedAt: Date;
            memberId: string;
            pathway: import(".prisma/client").$Enums.VerificationPathway;
            evidenceText: string | null;
            evidenceFileUrl: string | null;
            programme: string | null;
            completionDate: Date | null;
            reviewerId: string | null;
            reviewedAt: Date | null;
            decisionNote: string | null;
        }[];
    }>;
    submitRequest(user: AuthenticatedUser, dto: SubmitVerificationRequestDto): Promise<{
        churchId: string;
        id: string;
        status: import(".prisma/client").$Enums.VerificationRequestStatus;
        createdAt: Date;
        updatedAt: Date;
        memberId: string;
        pathway: import(".prisma/client").$Enums.VerificationPathway;
        evidenceText: string | null;
        evidenceFileUrl: string | null;
        programme: string | null;
        completionDate: Date | null;
        reviewerId: string | null;
        reviewedAt: Date | null;
        decisionNote: string | null;
    }>;
    acknowledgeRequest(requestId: string, user: AuthenticatedUser, dto: AcknowledgeMemberDto): Promise<{
        acknowledgement: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            note: string | null;
            requestId: string;
            acknowledgerId: string;
        };
        acknowledgementCount: number;
        required: number;
        readyForReview: boolean;
    }>;
    getVerificationQueue(actor: AuthenticatedUser, churchId?: string, pathway?: string): Promise<{
        member: {
            id: string;
            fullName: string;
            photoUrl: string;
            churchId: string;
            church: {
                id: string;
                name: string;
                state?: string;
                lga?: string;
            } | undefined;
            isVerified: boolean;
            verificationBadge: string;
            profileVisibility: import(".prisma/client").$Enums.ProfileVisibility;
        } | null;
        acknowledgementCount: number;
        church: {
            name: string;
            id: string;
        };
        _count: {
            acknowledgements: number;
        };
        churchId: string;
        id: string;
        status: import(".prisma/client").$Enums.VerificationRequestStatus;
        createdAt: Date;
        updatedAt: Date;
        memberId: string;
        pathway: import(".prisma/client").$Enums.VerificationPathway;
        evidenceText: string | null;
        evidenceFileUrl: string | null;
        programme: string | null;
        completionDate: Date | null;
        reviewerId: string | null;
        reviewedAt: Date | null;
        decisionNote: string | null;
    }[]>;
    approveRequest(requestId: string, actor: AuthenticatedUser, dto: ReviewVerificationDto): Promise<{
        request: {
            churchId: string;
            id: string;
            status: import(".prisma/client").$Enums.VerificationRequestStatus;
            createdAt: Date;
            updatedAt: Date;
            memberId: string;
            pathway: import(".prisma/client").$Enums.VerificationPathway;
            evidenceText: string | null;
            evidenceFileUrl: string | null;
            programme: string | null;
            completionDate: Date | null;
            reviewerId: string | null;
            reviewedAt: Date | null;
            decisionNote: string | null;
        };
        releasedHeldContent: {
            postsReleasedToReview: any;
            photosReleasedToReview: any;
            resourcesReleasedToReview: any;
            commentsMadeVisible: any;
            groupJoinRequestsReleased: any;
        };
    }>;
    rejectRequest(requestId: string, actor: AuthenticatedUser, dto: RejectVerificationDto): Promise<{
        churchId: string;
        id: string;
        status: import(".prisma/client").$Enums.VerificationRequestStatus;
        createdAt: Date;
        updatedAt: Date;
        memberId: string;
        pathway: import(".prisma/client").$Enums.VerificationPathway;
        evidenceText: string | null;
        evidenceFileUrl: string | null;
        programme: string | null;
        completionDate: Date | null;
        reviewerId: string | null;
        reviewedAt: Date | null;
        decisionNote: string | null;
    }>;
    directValidate(actor: AuthenticatedUser, dto: DirectValidateMemberDto): Promise<{
        request: {
            churchId: string;
            id: string;
            status: import(".prisma/client").$Enums.VerificationRequestStatus;
            createdAt: Date;
            updatedAt: Date;
            memberId: string;
            pathway: import(".prisma/client").$Enums.VerificationPathway;
            evidenceText: string | null;
            evidenceFileUrl: string | null;
            programme: string | null;
            completionDate: Date | null;
            reviewerId: string | null;
            reviewedAt: Date | null;
            decisionNote: string | null;
        };
        releasedHeldContent: {
            postsReleasedToReview: any;
            photosReleasedToReview: any;
            resourcesReleasedToReview: any;
            commentsMadeVisible: any;
            groupJoinRequestsReleased: any;
        };
    }>;
    private releaseHeldContentTx;
    unverifyMember(memberId: string, actor: AuthenticatedUser, dto: ReviewVerificationDto): Promise<{
        firstName: string;
        middleName: string | null;
        surname: string;
        email: string;
        phone: string;
        gender: import(".prisma/client").$Enums.Gender;
        dateOfBirth: Date;
        state: string;
        lga: string;
        residentialLocation: string;
        churchId: string;
        photoUrl: string | null;
        id: string;
        verificationState: import(".prisma/client").$Enums.VerificationState;
        isPlatformAdmin: boolean;
        bio: string | null;
        profileVisibility: import(".prisma/client").$Enums.ProfileVisibility;
        employmentStatus: import(".prisma/client").$Enums.EmploymentStatus | null;
        suspensionReason: string | null;
        createdAt: Date;
        updatedAt: Date;
        deletedAt: Date | null;
        passwordHash: string;
        platformVerified: boolean;
        emailVerifiedAt: Date | null;
        phoneVerifiedAt: Date | null;
        deactivatedAt: Date | null;
        suspendedAt: Date | null;
        suspendedById: string | null;
    }>;
    private assertCanReviewChurch;
}
