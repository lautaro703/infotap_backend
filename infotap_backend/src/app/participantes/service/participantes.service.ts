import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PostgresParticiopanteRepository } from '../infrastructure/postgres.participantes.repository';
import { DeleteParticipanteCommand } from './dtos/delete.participantes.command';
import { PostParticipanteCommand } from './dtos/post.participantes.command';
import { GetParticipanteQuery } from './dtos/get.participantes.query';
import { ParticipanteEntity } from '../infrastructure/participantes.entity';
import { PutParticipanteCommand } from './dtos/put.participantes.command';

@Injectable()
export class ParticipantesService {
    constructor(
        private readonly participanteRepository: PostgresParticiopanteRepository
    ){}

    async findAllByUsuarioId(usuarioId: number) {
        return this.participanteRepository.findAllByUsuarioId(usuarioId);
    }

    async findByIdAndUsuarioId(id: number, usuarioId: number) {
        const participante = await this.participanteRepository.findByIdAndUsuarioId(id,usuarioId);
        if (!participante) {
            throw new NotFoundException('Participante no disponible');
        }
        return participante;
    }

    async findByDniAndUsuarioId(dni: number, usuarioId: number) {
        return this.participanteRepository.findByDniAndUsuarioId(dni,usuarioId);
    }

    async createForUsuario(command: PostParticipanteCommand,usuarioId: number) {
        if (!command.analisis?.length) {
            throw new BadRequestException(
                'El participante debe estar asociado a un análisis'
            );
        }
        
        const participante = new ParticipanteEntity();
        participante.nombre = command.nombre;
        participante.apellido = command.apellido;
        participante.dni = command.dni;
        participante.correo = command.correo;
        participante.edad = command.edad;
        participante.telefono = command.telefono;
        participante.fecha_creacion = command.fecha_creacion;
        participante.barrio = command.barrio;
        participante.genero = command.genero;
        participante.analisis = command.analisis;
        participante.ciudad = command.ciudad;
        participante.provincia = command.provincia;

        return this.participanteRepository.create(participante);
    }

    async updateForUsuario(command: PutParticipanteCommand,usuarioId: number) {
        const participante = await this.participanteRepository.findByIdAndUsuarioId(command.id,usuarioId);
        if (!participante) {
            throw new NotFoundException('Participante no disponible');
        }

        participante.analisis = command.analisis;

        if (command.nombre?.trim()) {
            participante.nombre = command.nombre.trim();
        }
        if (command.apellido?.trim()) {
            participante.apellido = command.apellido.trim();
        }
        if (command.correo?.trim() && command.correo.trim().toUpperCase() !== 'SIN CORREO') {
            participante.correo = command.correo.trim();
        }
        if (command.telefono?.trim() && command.telefono.trim().toUpperCase() !== 'SIN ESPECIFICAR') {
            participante.telefono = command.telefono.trim();
        }
        if (command.dni !== undefined && command.dni !== null) {
            participante.dni = command.dni;
        }
        if (command.edad !== undefined && command.edad !== null) {
            participante.edad = command.edad;
        }
        if (command.barrio) {
            participante.barrio = command.barrio;
        }
        if (command.ciudad) {
            participante.ciudad = command.ciudad;
        }
        if (command.provincia) {
            participante.provincia = command.provincia;
        }
        if (command.genero) {
            participante.genero = command.genero;
        }
        return this.participanteRepository.update(participante);
    }

    async deleteByIdAndUsuarioId(id: number,usuarioId: number): Promise<void> {
        const eliminado = await this.participanteRepository.deleteByIdAndUsuarioId(id,usuarioId);
        if (!eliminado) {
            throw new NotFoundException('Participante no disponible');
        }
    }
}