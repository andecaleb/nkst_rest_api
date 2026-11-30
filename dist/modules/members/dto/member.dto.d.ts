import { Gender, ProfileVisibility, VerificationState } from '@prisma/client';
import { PaginationQueryDto } from '../../../common/utils/pagination.util';
export declare class FilterMembersDto extends PaginationQueryDto {
    search?: string;
    churchId?: string;
    verificationState?: VerificationState;
}
export declare class UpdateProfileDto {
    firstName?: string;
    middleName?: string;
    surname?: string;
    bio?: string;
    photoUrl?: string;
    gender?: Gender;
    dateOfBirth?: string;
    state?: string;
    lga?: string;
    residentialLocation?: string;
}
export declare class TogglePrivacyDto {
    profileVisibility: ProfileVisibility;
}
export declare class ChangeChurchDto {
    churchId: string;
}
export declare class SocialLinkDto {
    label: string;
    url: string;
}
export declare class SuspendMemberDto {
    reason: string;
}
