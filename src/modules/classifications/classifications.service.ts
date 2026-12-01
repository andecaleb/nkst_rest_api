import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import {
  CreateIndustryDto,
  CreateSkillDto,
  FilterClassificationsDto,
  FilterSkillsDto,
  UpdateIndustryDto,
  UpdateSkillDto,
} from './dto/classifications.dto';

@Injectable()
export class ClassificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listIndustries(query: FilterClassificationsDto) {
    const where: Prisma.IndustryWhereInput = {};
    if (!query.includeInactive) {
      where.isActive = true;
    }
    if (query.search?.trim()) {
      where.OR = [
        { name: { contains: query.search.trim(), mode: 'insensitive' } },
        { description: { contains: query.search.trim(), mode: 'insensitive' } },
      ];
    }

    return this.prisma.industry.findMany({
      where,
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
  }

  async createIndustry(dto: CreateIndustryDto, actor: AuthenticatedUser) {
    const name = dto.name.trim();
    const existing = await this.prisma.industry.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) {
      throw new ConflictException(`Industry "${name}" already exists.`);
    }

    const industry = await this.prisma.industry.create({
      data: {
        name,
        description: dto.description?.trim() || null,
        isActive: dto.isActive ?? true,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'industry.created',
        entityType: 'industry',
        entityId: industry.id,
        metadata: { name: industry.name, isActive: industry.isActive },
      },
    });

    return industry;
  }

  async updateIndustry(
    id: string,
    dto: UpdateIndustryDto,
    actor: AuthenticatedUser,
  ) {
    const existing = await this.prisma.industry.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Industry not found.');
    }

    if (dto.name && dto.name.trim().toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await this.prisma.industry.findFirst({
        where: {
          id: { not: id },
          name: { equals: dto.name.trim(), mode: 'insensitive' },
        },
      });
      if (duplicate) {
        throw new ConflictException(`Industry "${dto.name.trim()}" already exists.`);
      }
    }

    const updated = await this.prisma.industry.update({
      where: { id },
      data: {
        name: dto.name !== undefined ? dto.name.trim() : undefined,
        description:
          dto.description !== undefined ? dto.description?.trim() || null : undefined,
        isActive: dto.isActive !== undefined ? dto.isActive : undefined,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'industry.updated',
        entityType: 'industry',
        entityId: updated.id,
        metadata: {
          before: { name: existing.name, isActive: existing.isActive },
          after: { name: updated.name, isActive: updated.isActive },
        },
      },
    });

    return updated;
  }

  async listSkills(query: FilterSkillsDto) {
    const where: Prisma.SkillWhereInput = {};
    if (!query.includeInactive) {
      where.isActive = true;
    }
    if (query.category) {
      where.category = query.category;
    }
    if (query.search?.trim()) {
      where.OR = [
        { name: { contains: query.search.trim(), mode: 'insensitive' } },
        { description: { contains: query.search.trim(), mode: 'insensitive' } },
      ];
    }

    return this.prisma.skill.findMany({
      where,
      orderBy: [{ category: 'asc' }, { isActive: 'desc' }, { name: 'asc' }],
    });
  }

  async createSkill(dto: CreateSkillDto, actor: AuthenticatedUser) {
    const name = dto.name.trim();
    const existing = await this.prisma.skill.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        category: dto.category,
      },
    });
    if (existing) {
      throw new ConflictException(
        `Skill "${name}" already exists under ${dto.category}.`,
      );
    }

    const skill = await this.prisma.skill.create({
      data: {
        name,
        category: dto.category,
        description: dto.description?.trim() || null,
        isActive: dto.isActive ?? true,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'skill.created',
        entityType: 'skill',
        entityId: skill.id,
        metadata: {
          name: skill.name,
          category: skill.category,
          isActive: skill.isActive,
        },
      },
    });

    return skill;
  }

  async updateSkill(
    id: string,
    dto: UpdateSkillDto,
    actor: AuthenticatedUser,
  ) {
    const existing = await this.prisma.skill.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Skill not found.');
    }

    const nextName = dto.name ? dto.name.trim() : existing.name;
    const nextCategory = dto.category ?? existing.category;

    if (
      nextName.toLowerCase() !== existing.name.toLowerCase() ||
      nextCategory !== existing.category
    ) {
      const duplicate = await this.prisma.skill.findFirst({
        where: {
          id: { not: id },
          name: { equals: nextName, mode: 'insensitive' },
          category: nextCategory,
        },
      });
      if (duplicate) {
        throw new ConflictException(
          `Skill "${nextName}" already exists under ${nextCategory}.`,
        );
      }
    }

    const updated = await this.prisma.skill.update({
      where: { id },
      data: {
        name: dto.name !== undefined ? nextName : undefined,
        category: dto.category !== undefined ? dto.category : undefined,
        description:
          dto.description !== undefined ? dto.description?.trim() || null : undefined,
        isActive: dto.isActive !== undefined ? dto.isActive : undefined,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'skill.updated',
        entityType: 'skill',
        entityId: updated.id,
        metadata: {
          before: {
            name: existing.name,
            category: existing.category,
            isActive: existing.isActive,
          },
          after: {
            name: updated.name,
            category: updated.category,
            isActive: updated.isActive,
          },
        },
      },
    });

    return updated;
  }
}
