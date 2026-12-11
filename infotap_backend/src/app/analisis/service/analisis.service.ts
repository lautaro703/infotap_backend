import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PostgresAnalisisRepository } from '../infrastructure/postgres.analisis.repository';
import { AnalisisEntity } from '../infrastructure/analisis.entity';
import { GetAnalisisQuery } from './dtos/get.analisis.query';
import { PostAnalisisCommand } from './dtos/post.analisisi.command';
import { DeleteAnalisisCommand } from './dtos/delete.analisis.command';
import { PutAnalisisCommand } from './dtos/put.analisis.command';

@Injectable()
export class AnalisisService {
  constructor(
    private readonly analisisRepository: PostgresAnalisisRepository,
  ) {}

  async findAll(): Promise<AnalisisEntity[]> {
    return this.analisisRepository.findAll();
  }

  async findAllByUsuarioId(usuarioId: number): Promise<AnalisisEntity[]> {
    return this.analisisRepository.findAllByUsuarioId(usuarioId);
  }

  async findById(query: GetAnalisisQuery) {
    const analisis = await this.analisisRepository.findById(query.id);
    if (!analisis) {
      throw new NotFoundException('Análisis no disponible');
    }

    return analisis;
  }

  async findByIdAndUsuarioId(id: number,usuarioId: number) {
    const analisis = await this.analisisRepository.findByIdAndUsuarioId(id,usuarioId,);
    if (!analisis) {
      throw new NotFoundException('Análisis no disponible');
    }
    return analisis;
  }

  async create(command: PostAnalisisCommand, usuarioId?: number) {
    const analisis = new AnalisisEntity();

    Object.assign(analisis, command);
    if (usuarioId !== undefined) {
      const archivoId = Number(
        command.archivo_ID ?? (command as any).archivo?.id,
      );

      if (!archivoId) {
        throw new NotFoundException(
          'Debe indicar un archivo válido',
        );
      }

      const archivoPropietario =
        await this.analisisRepository.archivoPerteneceUsuario(
          archivoId,
          usuarioId,
        );

      if (!archivoPropietario) {
        throw new ForbiddenException(
          'No puede crear análisis sobre archivos de otro usuario',
        );
      }
    }

    return this.analisisRepository.create(analisis);
  }

  async delete(command: DeleteAnalisisCommand): Promise<void> {
    const analisis = await this.analisisRepository.findById(
      command.id,
    );

    if (!analisis) {
      throw new NotFoundException('Análisis no disponible');
    }

    await this.analisisRepository.delete(analisis.id);
  }
  async findByArchivoId(archivoId: number) {
    return this.analisisRepository.findByArchivoId(archivoId);
  }

  async deleteByUsuarioId(
    command: DeleteAnalisisCommand,
    usuarioId: number,
  ): Promise<void> {
    const analisis =
      await this.analisisRepository.findByIdAndUsuarioId(
        command.id,
        usuarioId,
      );

    if (!analisis) {
      throw new NotFoundException('Análisis no disponible');
    }

    await this.analisisRepository.delete(analisis.id);
  }

  async update(query: GetAnalisisQuery,command: PutAnalisisCommand) {
    const analisis = await this.analisisRepository.findById(query.id);
    if (!analisis) {
      throw new NotFoundException('Análisis no disponible');
    }

    Object.assign(analisis, command);

    return this.analisisRepository.update(
      analisis.id,
      analisis,
    );
  }
}
