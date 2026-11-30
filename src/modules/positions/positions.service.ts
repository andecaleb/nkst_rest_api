import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { CreatePositionDto, UpdatePositionDto } from './dto/positions.dto';

@Injectable()
export class PositionsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * HQ Admin: list all positions with branch usage counts and seat labels.
   */
  async listPositions(includeInactive = true) {
    const positions = await this.prisma.position.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ isActive: 'desc' }, { title: 'asc' }],
    });

    const activeAssignments = await this.prisma.positionAssignment.groupBy({
      by: ['positionId', 'churchId'],
      where: { endedAt: null },
      _count: { id: true },
    });

    const usageByPosition = new Map<string, { branches: number; activeHolders: number }>();
    for (const row of activeAssignments) {
      const curr = usageByPosition.get(row.positionId) ?? { branches: 0, activeHolders: 0 };
      curr.branches += 1;
      curr.activeHolders += row._count.id;
      usageByPosition.set(row.positionId, curr);
    }

    return positions.map((pos) => {
      const usage = usageByPosition.get(pos.id) ?? { branches: 0, activeHolders: 0 };
      return {
        ...pos,
        seatLabel: pos.maxSeats === null ? 'Unlimited' : String(pos.maxSeats),
        branchesUsingCount: usage.branches,
        activeAssignmentsCount: usage.activeHolders,
      };
    });
  }

  /**
   * HQ Admin: create a new position in the global catalog.
   */
  async createPosition(dto: CreatePositionDto, actor: AuthenticatedUser) {
    const title = dto.title.trim();
    const description = dto.description.trim();
    const maxSeats = dto.maxSeats === undefined ? null : dto.maxSeats;

    if (maxSeats !== null && maxSeats < 1) {
      throw new BadRequestException('maxSeats must be at least 1 or null (unlimited).');
    }

    const existing = await this.prisma.position.findFirst({
      where: { title: { equals: title, mode: 'insensitive' } },
    });
    if (existing) {
      throw new ConflictException(`A position with title "${title}" already exists.`);
    }

    const created = await this.prisma.position.create({
      data: {
        title,
        description,
        maxSeats,
        isActive: true,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'position.created',
        entityType: 'position',
        entityId: created.id,
        metadata: { after: created },
      },
    });

    return created;
  }

  /**
   * HQ Admin: update title, description, or maxSeats.
   * Rejects lowering maxSeats below current active assignments in ANY branch.
   */
  async updatePosition(positionId: string, dto: UpdatePositionDto, actor: AuthenticatedUser) {
    const existing = await this.prisma.position.findUnique({ where: { id: positionId } });
    if (!existing) {
      throw new NotFoundException('Position not found.');
    }

    const nextTitle = dto.title !== undefined ? dto.title.trim() : existing.title;
    const nextDescription =
      dto.description !== undefined ? dto.description.trim() : existing.description;
    const nextMaxSeats = dto.maxSeats !== undefined ? dto.maxSeats : existing.maxSeats;

    if (nextMaxSeats !== null && nextMaxSeats < 1) {
      throw new BadRequestException('maxSeats must be at least 1 or null (unlimited).');
    }

    if (dto.title !== undefined && nextTitle.toLowerCase() !== existing.title.toLowerCase()) {
      const duplicate = await this.prisma.position.findFirst({
        where: {
          title: { equals: nextTitle, mode: 'insensitive' },
          id: { not: positionId },
        },
      });
      if (duplicate) {
        throw new ConflictException(`A position with title "${nextTitle}" already exists.`);
      }
    }

    // Invariant 8: never silently drop people when lowering maxSeats
    if (nextMaxSeats !== null) {
      const grouped = await this.prisma.positionAssignment.groupBy({
        by: ['churchId'],
        where: { positionId, endedAt: null },
        _count: { id: true },
      });

      const violations = grouped.filter((g) => g._count.id > nextMaxSeats);
      if (violations.length > 0) {
        const churches = await this.prisma.church.findMany({
          where: { id: { in: violations.map((v) => v.churchId) } },
          select: { id: true, name: true },
        });
        const nameMap = new Map(churches.map((c) => [c.id, c.name]));
        const details = violations
          .map((v) => `${nameMap.get(v.churchId) ?? v.churchId} (${v._count.id} active)`)
          .join(', ');

        throw new BadRequestException(
          `Cannot lower maxSeats to ${nextMaxSeats}: branches currently exceed this limit — ${details}.`,
        );
      }
    }

    const updated = await this.prisma.position.update({
      where: { id: positionId },
      data: {
        title: nextTitle,
        description: nextDescription,
        maxSeats: nextMaxSeats,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'position.updated',
        entityType: 'position',
        entityId: updated.id,
        metadata: { before: existing, after: updated },
      },
    });

    return updated;
  }

  /**
   * HQ Admin: deactivate a position (keeps assignment history, blocks new assignments, suspends permissions).
   */
  async setActiveStatus(positionId: string, isActive: boolean, actor: AuthenticatedUser) {
    const existing = await this.prisma.position.findUnique({ where: { id: positionId } });
    if (!existing) {
      throw new NotFoundException('Position not found.');
    }

    const updated = await this.prisma.position.update({
      where: { id: positionId },
      data: { isActive },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: isActive ? 'position.reactivated' : 'position.deactivated',
        entityType: 'position',
        entityId: updated.id,
        metadata: { before: { isActive: existing.isActive }, after: { isActive: updated.isActive } },
      },
    });

    return updated;
  }

  /**
   * HQ Admin: hard-delete is forbidden if ANY assignment history exists.
   */
  async deletePosition(positionId: string, actor: AuthenticatedUser) {
    const existing = await this.prisma.position.findUnique({ where: { id: positionId } });
    if (!existing) {
      throw new NotFoundException('Position not found.');
    }

    const historyCount = await this.prisma.positionAssignment.count({
      where: { positionId },
    });

    if (historyCount > 0) {
      throw new BadRequestException(
        'Cannot delete a position with existing assignment history; deactivate it instead.',
      );
    }

    await this.prisma.position.delete({ where: { id: positionId } });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'position.deleted',
        entityType: 'position',
        entityId: positionId,
        metadata: { before: existing },
      },
    });

    return { deleted: true, id: positionId };
  }
}
