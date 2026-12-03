import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { SocialProvider, VerificationState } from '@prisma/client';
import { AuthService } from '../../src/modules/auth/auth.service';
import { SocialAuthVerifierService } from '../../src/modules/auth/social-auth-verifier.service';

describe('Google & Facebook Social Login (Unit Tests)', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  const makeConfigService = (overrides: Record<string, any> = {}) =>
    ({
      get: jest.fn((key: string, fallback?: any) => {
        if (key in overrides) return overrides[key];
        if (key === 'app.googleClientIds') return ['google-client-123'];
        if (key === 'app.facebookAppId') return 'fb-app-123';
        if (key === 'app.facebookAppSecret') return 'fb-secret-456';
        return fallback;
      }),
    }) as unknown as ConfigService;

  describe('SocialAuthVerifierService', () => {
    it('verifies a valid Google ID token and extracts normalized profile', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          sub: 'google-sub-1',
          aud: 'google-client-123',
          email: 'Terfa.Tarka@nkst.org.ng',
          email_verified: 'true',
          given_name: 'Terfa',
          family_name: 'Tarka',
          picture: 'https://lh3.googleusercontent.com/avatar.jpg',
        }),
      } as any);

      const verifier = new SocialAuthVerifierService(makeConfigService());
      const profile = await verifier.verify(SocialProvider.google, { idToken: 'valid-id-token' });

      expect(profile).toEqual({
        provider: SocialProvider.google,
        providerUserId: 'google-sub-1',
        email: 'terfa.tarka@nkst.org.ng',
        emailVerified: true,
        firstName: 'Terfa',
        surname: 'Tarka',
        photoUrl: 'https://lh3.googleusercontent.com/avatar.jpg',
      });
    });

    it('rejects Google ID token when audience does not match configured client ID', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          sub: 'google-sub-1',
          aud: 'wrong-client-id',
          email: 'terfa@nkst.org.ng',
          email_verified: 'true',
        }),
      } as any);

      const verifier = new SocialAuthVerifierService(makeConfigService());
      await expect(
        verifier.verify(SocialProvider.google, { idToken: 'bad-aud-token' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects Google login when neither idToken nor accessToken is provided', async () => {
      const verifier = new SocialAuthVerifierService(makeConfigService());
      await expect(verifier.verify(SocialProvider.google, {})).rejects.toThrow(BadRequestException);
    });

    it('verifies Facebook access token with debug_token + Graph /me', async () => {
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ data: { is_valid: true, app_id: 'fb-app-123' } }),
        } as any)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            id: 'fb-user-99',
            email: 'Dooshima.Tarkaa@nkst.org.ng',
            first_name: 'Dooshima',
            last_name: 'Tarkaa',
            picture: { data: { url: 'https://graph.facebook.com/avatar.jpg' } },
          }),
        } as any);

      const verifier = new SocialAuthVerifierService(makeConfigService());
      const profile = await verifier.verify(SocialProvider.facebook, {
        accessToken: 'fb-access-token',
      });

      expect(profile.provider).toBe(SocialProvider.facebook);
      expect(profile.providerUserId).toBe('fb-user-99');
      expect(profile.email).toBe('dooshima.tarkaa@nkst.org.ng');
    });

    it('rejects Facebook token when app_id mismatches', async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { is_valid: true, app_id: 'other-app' } }),
      } as any);

      const verifier = new SocialAuthVerifierService(makeConfigService());
      await expect(
        verifier.verify(SocialProvider.facebook, { accessToken: 'fb-access-token' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('AuthService.socialLogin', () => {
    const createMockPrisma = () =>
      ({
        socialAccount: {
          findUnique: jest.fn(),
          upsert: jest.fn(),
        },
        member: {
          findFirst: jest.fn(),
          update: jest.fn(),
        },
        session: {
          create: jest.fn().mockResolvedValue({ id: 'session-1' }),
          update: jest.fn().mockResolvedValue({ id: 'session-1' }),
        },
      }) as any;

    const jwtService = {
      sign: jest.fn().mockReturnValue('signed.jwt.token'),
    } as unknown as JwtService;

    it('auto-links social account on matching member email and issues session tokens', async () => {
      const prisma = createMockPrisma();
      const member = {
        id: 'member-1',
        firstName: 'Terfa',
        surname: 'Tarka',
        email: 'terfa@nkst.org.ng',
        phone: '+2348031234567',
        churchId: 'church-1',
        verificationState: VerificationState.verified,
        isPlatformAdmin: false,
        emailVerifiedAt: null,
        deactivatedAt: null,
        deletedAt: null,
        church: { id: 'church-1', name: 'NKST Church Ikorodu' },
      };

      prisma.socialAccount.findUnique.mockResolvedValue(null);
      prisma.member.findFirst.mockResolvedValue(member);
      prisma.socialAccount.upsert.mockResolvedValue({});
      prisma.member.update.mockResolvedValue({ ...member, emailVerifiedAt: new Date() });

      const verifier = {
        verify: jest.fn().mockResolvedValue({
          provider: SocialProvider.google,
          providerUserId: 'google-sub-1',
          email: 'terfa@nkst.org.ng',
          emailVerified: true,
        }),
        getProviderAvailability: jest.fn(),
      } as unknown as SocialAuthVerifierService;

      const authService = new AuthService(prisma, jwtService, makeConfigService(), verifier);
      const result = await authService.socialLogin(
        { provider: SocialProvider.google, idToken: 'valid-token', deviceInfo: 'Web' },
        '127.0.0.1',
      );

      expect(prisma.socialAccount.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            memberId: 'member-1',
            provider: SocialProvider.google,
            providerUserId: 'google-sub-1',
          }),
        }),
      );
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.refreshToken).toBe('signed.jwt.token');
      expect(result.tokenType).toBe('Bearer');
    });

    it('rejects social login when no registered NKST member matches the email', async () => {
      const prisma = createMockPrisma();
      prisma.socialAccount.findUnique.mockResolvedValue(null);
      prisma.member.findFirst.mockResolvedValue(null);

      const verifier = {
        verify: jest.fn().mockResolvedValue({
          provider: SocialProvider.facebook,
          providerUserId: 'fb-99',
          email: 'unknown@example.com',
          emailVerified: true,
        }),
        getProviderAvailability: jest.fn(),
      } as unknown as SocialAuthVerifierService;

      const authService = new AuthService(prisma, jwtService, makeConfigService(), verifier);
      await expect(
        authService.socialLogin({ provider: SocialProvider.facebook, accessToken: 'fb-tok' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
