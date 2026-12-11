import { ParticipanteEntity } from "../../infrastructure/participantes.entity";
import { participantePropi } from "../entity/participantes";

export abstract class ParticipanteRepository {
    abstract findAllByUsuarioId(usuarioId: number): Promise<ParticipanteEntity[]>;
    abstract findByIdAndUsuarioId(id: number,usuarioId: number): Promise<ParticipanteEntity | null>;
    abstract findByDniAndUsuarioId(dni: number,usuarioId: number): Promise<ParticipanteEntity | null>;
    abstract create(participante: ParticipanteEntity): Promise<ParticipanteEntity>;
    abstract update(participante: ParticipanteEntity): Promise<ParticipanteEntity>;
    abstract deleteByIdAndUsuarioId(id: number,usuarioId: number): Promise<boolean>;
}