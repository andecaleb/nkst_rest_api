import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SocialProvider } from '@prisma/client';

export interface VerifiedSocialProfile {
  provider: SocialProvider;
  providerUserId: string;
  email: string;
  emailVerified: boolean;
  firstName?: string;
  surname?: string;
  photoUrl?: string;
}

@Injectable()
export class SocialAuthVerifierService {
  constructor(private readonly configService: ConfigService) {}

  getProviderAvailability() {
    const googleClientIds = this.configService.get<string[]>('app.googleClientIds', []);
    const facebookAppId = this.configService.get<string>('app.facebookAppId', '');

    return {
      google: {
        enabled: googleClientIds.length > 0,
        clientId: googleClientIds[0] || null,
      },
      facebook: {
        enabled: Boolean(facebookAppId),
        appId: facebookAppId || null,
      },
    };
  }

  async verify(
    provider: SocialProvider,
    tokens: { idToken?: string; accessToken?: string },
  ): Promise<VerifiedSocialProfile> {
    if (provider === SocialProvider.google) {
      return this.verifyGoogle(tokens);
    }
    if (provider === SocialProvider.facebook) {
      return this.verifyFacebook(tokens);
    }
    throw new BadRequestException(`Unsupported social provider: ${provider}`);
  }

  private async verifyGoogle(tokens: {
    idToken?: string;
    accessToken?: string;
  }): Promise<VerifiedSocialProfile> {
    const configuredClientIds = this.configService.get<string[]>('app.googleClientIds', []);

    if (tokens.idToken) {
      const url = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokens.idToken)}`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new UnauthorizedException('Invalid or expired Google ID token');
      }
      const data = (await res.json()) as Record<string, any>;

      if (
        configuredClientIds.length > 0 &&
        (!data.aud || !configuredClientIds.includes(String(data.aud)))
      ) {
        throw new UnauthorizedException('Google token audience does not match this application');
      }

      const emailVerified = data.email_verified === true || data.email_verified === 'true';
      if (!data.sub || !data.email || !emailVerified) {
        throw new UnauthorizedException('Google account must have a verified email address');
      }

      return {
        provider: SocialProvider.google,
        providerUserId: String(data.sub),
        email: String(data.email).trim().toLowerCase(),
        emailVerified: true,
        firstName: data.given_name ? String(data.given_name) : undefined,
        surname: data.family_name ? String(data.family_name) : undefined,
        photoUrl: data.picture ? String(data.picture) : undefined,
      };
    }

    if (tokens.accessToken) {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });
      if (!res.ok) {
        throw new UnauthorizedException('Invalid or expired Google access token');
      }
      const data = (await res.json()) as Record<string, any>;
      const emailVerified = data.email_verified === true || data.email_verified === 'true';
      if (!data.sub || !data.email || !emailVerified) {
        throw new UnauthorizedException('Google account must have a verified email address');
      }

      return {
        provider: SocialProvider.google,
        providerUserId: String(data.sub),
        email: String(data.email).trim().toLowerCase(),
        emailVerified: true,
        firstName: data.given_name ? String(data.given_name) : undefined,
        surname: data.family_name ? String(data.family_name) : undefined,
        photoUrl: data.picture ? String(data.picture) : undefined,
      };
    }

    throw new BadRequestException('Google login requires either idToken or accessToken');
  }

  private async verifyFacebook(tokens: {
    idToken?: string;
    accessToken?: string;
  }): Promise<VerifiedSocialProfile> {
    if (!tokens.accessToken) {
      throw new BadRequestException('Facebook login requires an accessToken');
    }

    const appId = this.configService.get<string>('app.facebookAppId', '');
    const appSecret = this.configService.get<string>('app.facebookAppSecret', '');

    // If app credentials are configured, validate the token against Facebook's debug_token endpoint
    if (appId && appSecret) {
      const appAccessToken = `${appId}|${appSecret}`;
      const debugUrl =
        `https://graph.facebook.com/debug_token?input_token=${encodeURIComponent(tokens.accessToken)}` +
        `&access_token=${encodeURIComponent(appAccessToken)}`;
      const debugRes = await fetch(debugUrl);
      if (!debugRes.ok) {
        throw new UnauthorizedException('Unable to validate Facebook access token');
      }
      const debugJson = (await debugRes.json()) as { data?: Record<string, any> };
      if (!debugJson.data?.is_valid || String(debugJson.data?.app_id) !== appId) {
        throw new UnauthorizedException('Invalid Facebook token or app mismatch');
      }
    }

    const meUrl =
      `https://graph.facebook.com/me?fields=id,name,first_name,last_name,email,picture.type(large)` +
      `&access_token=${encodeURIComponent(tokens.accessToken)}`;
    const meRes = await fetch(meUrl);
    if (!meRes.ok) {
      throw new UnauthorizedException('Invalid or expired Facebook access token');
    }

    const data = (await meRes.json()) as Record<string, any>;
    if (!data.id || !data.email) {
      throw new UnauthorizedException(
        'Facebook account must grant email permission to sign in to NKST',
      );
    }

    return {
      provider: SocialProvider.facebook,
      providerUserId: String(data.id),
      email: String(data.email).trim().toLowerCase(),
      emailVerified: true,
      firstName: data.first_name ? String(data.first_name) : undefined,
      surname: data.last_name ? String(data.last_name) : undefined,
      photoUrl: data.picture?.data?.url ? String(data.picture.data.url) : undefined,
    };
  }
}
