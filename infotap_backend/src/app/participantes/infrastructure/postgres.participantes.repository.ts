import { Injectable } from "@nestjs/common";
import { ParticipanteRepository } from "../domain/contracts/participantes.repository";
import { InjectRepository } from "@nestjs/typeorm";
import { ParticipanteEntity } from "./participantes.entity";
import { Repository } from "typeorm";

@Injectable()
export class PostgresParticiopanteRepository implements ParticipanteRepository{

    constructor(
        @InjectRepository(ParticipanteEntity)private readonly repository: Repository<ParticipanteEntity>
    ) {}

    async findAllByUsuarioId(usuarioId: number): Promise<ParticipanteEntity[]> {
        return this.repository
            .createQueryBuilder("participante")
            .innerJoinAndSelect("participante.analisis", "analisis")
            .innerJoin("analisis.archivo", "archivo")
            .innerJoin("archivo.usuario", "usuario")
            .leftJoinAndSelect("participante.barrio", "barrio")
            .leftJoinAndSelect("barrio.ciudad", "ciudad")
            .leftJoinAndSelect("ciudad.provincia", "provincia")
            .leftJoinAndSelect('participante.ciudad', 'ciudadDirecta')
            .leftJoinAndSelect('participante.provincia', 'provinciaDirecta')
            .leftJoinAndSelect("participante.genero", "genero")
            .where("usuario.id = :usuarioId", { usuarioId })
            .distinct(true)
            .getMany();
    }

    async findByIdAndUsuarioId(
        id: number,
        usuarioId: number
    ): Promise<ParticipanteEntity | null> {
        return this.repository
            .createQueryBuilder("participante")
            .innerJoinAndSelect("participante.analisis", "analisis")
            .innerJoin("analisis.archivo", "archivo")
            .innerJoin("archivo.usuario", "usuario")
            .leftJoinAndSelect("participante.barrio", "barrio")
            .leftJoinAndSelect("barrio.ciudad", "ciudad")
            .leftJoinAndSelect("ciudad.provincia", "provincia")
            .leftJoinAndSelect("participante.genero", "genero")
            .leftJoinAndSelect('participante.ciudad', 'ciudadDirecta')
            .leftJoinAndSelect('participante.provincia', 'provinciaDirecta')
            .where("participante.id = :id", { id })
            .andWhere("usuario.id = :usuarioId", { usuarioId })
            .distinct(true)
            .getOne();
    }

    async findByDniAndUsuarioId(
        dni: number,
        usuarioId: number
    ): Promise<ParticipanteEntity | null> {
        return this.repository
            .createQueryBuilder("participante")
            .innerJoinAndSelect("participante.analisis", "analisis")
            .innerJoin("analisis.archivo", "archivo")
            .innerJoin("archivo.usuario", "usuario")
            .leftJoinAndSelect("participante.barrio", "barrio")
            .leftJoinAndSelect("barrio.ciudad", "ciudad")
            .leftJoinAndSelect("ciudad.provincia", "provincia")
            .leftJoinAndSelect("participante.genero", "genero")
            .leftJoinAndSelect('participante.ciudad', 'ciudadDirecta')
            .leftJoinAndSelect('participante.provincia', 'provinciaDirecta')
            .where("participante.dni = :dni", { dni })
            .andWhere("usuario.id = :usuarioId", { usuarioId })
            .distinct(true)
            .getOne();
    }

    async create(
        participante: ParticipanteEntity
    ): Promise<ParticipanteEntity> {
        const entity = this.repository.create(participante);
        return this.repository.save(entity);
    }

    async update(
        participante: ParticipanteEntity
    ): Promise<ParticipanteEntity> {
        return this.repository.save(participante);
    }

    async deleteByIdAndUsuarioId(
        id: number,
        usuarioId: number
    ): Promise<boolean> {

        return this.repository.manager.transaction(async manager => {

            const participanteRepository =
                manager.getRepository(ParticipanteEntity);

            const participante = await participanteRepository
                .createQueryBuilder("participante")
                .innerJoin("participante.analisis", "analisis")
                .innerJoin("analisis.archivo", "archivo")
                .innerJoin("archivo.usuario", "usuario")
                .where("participante.id = :id", { id })
                .andWhere("usuario.id = :usuarioId", { usuarioId })
                .select("participante.id")
                .getOne();

            if (!participante) {
                return false;
            }
            await manager.query(
                `
                DELETE FROM participante_analisis
                WHERE "participante_ID" = $1
                AND "analisis_ID" IN (
                    SELECT a.id
                    FROM analisis a
                    INNER JOIN archivo ar ON ar.id = a."archivo_ID"
                    WHERE ar."usuario_ID" = $2
                )
                `,
                [id, usuarioId]
            );

            const asociacionesRestantes = await manager.query(
                `
                SELECT 1
                FROM participante_analisis
                WHERE "participante_ID" = $1
                LIMIT 1
                `,
                [id]
            );

            if (asociacionesRestantes.length === 0) {
                await participanteRepository.delete(id);
            }

            return true;
        });
    }

}