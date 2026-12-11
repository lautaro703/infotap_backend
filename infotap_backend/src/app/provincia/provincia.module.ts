import { Module } from '@nestjs/common';
import { ProvinciaController } from './api/controller/provincia.controller';
import { ProvinciaService } from './service/provincia.service';
import { PostgresProvinciaRepository } from './infrastructure/postgres.provincia.repository';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProvinciaEntity } from './infrastructure/provincia.entity';
import { FirebaseModule } from '../firebase/firebase.module';
import { UsuariosModule } from '../usuarios/usuarios.module';

@Module({
  controllers: [ProvinciaController],
  providers: [ProvinciaService,PostgresProvinciaRepository],
  imports: [TypeOrmModule.forFeature([ProvinciaEntity]),FirebaseModule,UsuariosModule],
  exports:[ProvinciaService],
})
export class ProvinciaModule {}
