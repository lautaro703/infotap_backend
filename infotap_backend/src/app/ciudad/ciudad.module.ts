import { Module } from '@nestjs/common';
import { CiudadController } from './api/controller/ciudad.controller';
import { CiudadService } from './service/ciudad.service';
import { PostgresCiudadRepository } from './infrastructure/postgres.ciudad.repository';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CiudadEntity } from './infrastructure/ciudad.entity';
import { FirebaseModule } from '../firebase/firebase.module';
import { UsuariosModule } from '../usuarios/usuarios.module';

@Module({
  controllers: [CiudadController],
  imports: [TypeOrmModule.forFeature([CiudadEntity]),FirebaseModule,UsuariosModule],
  providers: [CiudadService,PostgresCiudadRepository],
  exports:[CiudadService],
})
export class CiudadModule {}
