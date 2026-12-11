import { Module } from '@nestjs/common';
import { BarriosController } from './api/controller/barrios.controller';
import { BarriosService } from './service/barrios.service';
import { PostgreBarrioRepository } from './infrastructure/postgres.barrios.repository';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeolocalizacionService } from '../geolocalizacion/service/geolocalizacion.service';
import { BarrioEntity } from './infrastructure/barrios.entity';
import { FirebaseModule } from '../firebase/firebase.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
@Module({
  controllers: [BarriosController],
  providers: [BarriosService, PostgreBarrioRepository, GeolocalizacionService],
  imports:[TypeOrmModule.forFeature([BarrioEntity]),FirebaseModule,UsuariosModule],
  exports:[BarriosService],
})
export class BarriosModule {}
