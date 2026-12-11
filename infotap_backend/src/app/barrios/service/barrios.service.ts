import { Injectable, NotFoundException } from '@nestjs/common';
import { GetBarrioQuery } from './dtos/get.barrios.query';
import { DeleteBarrioCommand } from './dtos/delete.barrios.command';
import { PostBarrioCommand } from './dtos/post.barrios.command';
import { BarrioEntity } from '../infrastructure/barrios.entity';
import { PutBarrioCommand } from './dtos/put.barrio.command';
import { PostgreBarrioRepository } from '../infrastructure/postgres.barrios.repository';
import { GeolocalizacionService } from '../../geolocalizacion/service/geolocalizacion.service';
@Injectable()
export class BarriosService {

    constructor(
        private readonly barrioRepository:PostgreBarrioRepository,
        private readonly geolocalizacion:GeolocalizacionService,
    ){}

    async findAll(){
        return this.barrioRepository.findAll()
    }

    async findById(query: GetBarrioQuery){
        const barrio = await this.barrioRepository.findById(query.id);
        if(!barrio) throw new NotFoundException('el barrio no existe');
        return barrio;
    }

    async update(query: GetBarrioQuery, command: PutBarrioCommand){
        const barrio= await this.barrioRepository.findById(query.id);
        if(!barrio) throw new NotFoundException('barrio no disponible');
        Object.assign(barrio,command);
        return this.barrioRepository.update(barrio.id,barrio);
    }

    async create(command: PostBarrioCommand){
        const barrio= new BarrioEntity();
        Object.assign(barrio,command);
        return this.barrioRepository.save(barrio)
    }

    async delete(command: DeleteBarrioCommand){
        const barrio= await this.barrioRepository.findById(command.id);
        if(!barrio) throw new NotFoundException('barrio no disponible');
        await this.barrioRepository.delete(barrio.id);
    } 

    async obtenerOCrear(nombre: string, ciudadId: number | null): Promise<BarrioEntity> {
        const barrio = await this.barrioRepository.obtenerOCrear(nombre,ciudadId);

        if(barrio.latitud != null && barrio.longitud != null){
            return barrio;
        }

        // Sin ciudad el nombre del barrio es demasiado ambiguo para geolocalizarlo.
        // La provincia es opcional: si no se encontró, se busca con barrio + ciudad.
        if(!barrio.ciudad?.nombre){
            return barrio;
        }

        const coordenadas = await this.geolocalizacion.obtenerCoordenadas(
            barrio.nombre,
            barrio.ciudad.nombre,
            barrio.ciudad.provincia?.nombre ?? '',
        );

        if(!coordenadas){
            console.warn(`No se encontraron coordenadas para el barrio ${barrio.nombre} (${barrio.ciudad.nombre})`);
            return barrio;
        }

        barrio.latitud=coordenadas.latitud;
        barrio.longitud=coordenadas.longitud;

        return await this.barrioRepository.save(barrio);
    }
    
}