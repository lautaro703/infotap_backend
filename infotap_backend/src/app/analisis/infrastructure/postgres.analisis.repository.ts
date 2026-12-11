import { Injectable } from "@nestjs/common";
import { analisisRepository } from "../domain/contracts/analisis.repository";
import { InjectRepository } from "@nestjs/typeorm";
import { AnalisisEntity } from "./analisis.entity";
import { Repository } from "typeorm";

@Injectable()
export class PostgresAnalisisRepository implements analisisRepository{
    constructor(
        @InjectRepository(AnalisisEntity) private readonly repository:Repository<AnalisisEntity>
    ){}

    async findAll(): Promise<AnalisisEntity[]> {
        return this.repository.find({relations: ['archivo']});
    }
    async findAllByUsuarioId(usuarioId: number): Promise<AnalisisEntity[]> {
        return this.repository
            .createQueryBuilder("analisis")
            .innerJoinAndSelect("analisis.archivo", "archivo")
            .innerJoin("archivo.usuario", "usuario")
            .where("usuario.id = :usuarioId", { usuarioId })
            .getMany();
    } 
    async archivoPerteneceUsuario(
        archivoId: number,
        usuarioId: number,
        ): Promise<boolean> {
        const resultado = await this.repository.manager
            .createQueryBuilder()
            .select('archivo.id')
            .from('archivo', 'archivo')
            .innerJoin('archivo.usuario', 'usuario')
            .where('archivo.id = :archivoId', { archivoId })
            .andWhere('usuario.id = :usuarioId', { usuarioId })
            .getRawOne();

        return !!resultado;
    }

    async findByIdAndUsuarioId(id: number,usuarioId: number): Promise<AnalisisEntity | null> {
        return this.repository
            .createQueryBuilder("analisis")
            .innerJoinAndSelect("analisis.archivo", "archivo")
            .innerJoin("archivo.usuario", "usuario")
            .where("analisis.id = :id", { id })
            .andWhere("usuario.id = :usuarioId", { usuarioId })
            .getOne();
    }

    async findByArchivoId(archivoId: number): Promise<AnalisisEntity | null> {
        return this.repository.findOne({
            where: {
            archivo: { id: archivoId },
            },
            relations: ['archivo'],
        });
    }

    async findById(id: number): Promise<AnalisisEntity | null> {
        return this.repository.findOne({
            where: { id },
            relations: ["archivo"],
        });
    }

    async create(analisis: AnalisisEntity): Promise<AnalisisEntity> {
        const entity= this.repository.create(analisis)
        return this.repository.save(entity)
    }
    
    async delete(id: number): Promise<void>{
        await this.repository.delete(id);
    }

    async update(id:number, analisis:Partial<AnalisisEntity>): Promise<AnalisisEntity>{
        return this.repository.save({...analisis, id})
    }

}