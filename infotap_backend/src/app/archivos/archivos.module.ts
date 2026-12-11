import { Module } from '@nestjs/common';
import { ArchivosController } from './api/controller/archivos.controller';
import { ArchivoService } from './service/archivos.service';
import { PostgresArchivoRepository } from './infrastructure/postgres.archivos.repository';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ArchivoEntity } from './infrastructure/archivos.entity';
import { GeneroModule } from '../genero/genero.module';
import { BarriosModule } from '../barrios/barrios.module';
import { CiudadModule } from '../ciudad/ciudad.module';
import { AnalisisModule } from '../analisis/analisis.module';
import { ParticipantesModule } from '../participantes/participantes.module';
import { ProvinciaModule } from '../provincia/provincia.module';
import { FirebaseModule } from '../firebase/firebase.module';
import { FirebaseAuthGuard } from '../usuarios/firebase-auth.guard';
import { PostgresUsuarioRepository } from '../usuarios/infrastructure/postgres.usuarios.repository';
import { UsuarioEntity } from '../usuarios/infrastructure/usuarios.entity';
import { BullModule } from '@nestjs/bullmq';
import { ProcesamientoArchivosProcessor } from './workers/procesamiento-archivos.processor';

@Module({
  controllers: [ArchivosController],
  providers: [
    ArchivoService,
    PostgresArchivoRepository,
    FirebaseAuthGuard,
    PostgresUsuarioRepository,
    ProcesamientoArchivosProcessor,
  ],

  imports: [
    BullModule.registerQueue({name:'procesamiento-archivos'}),
    TypeOrmModule.forFeature([ArchivoEntity, UsuarioEntity]),
    FirebaseModule,
    GeneroModule,
    BarriosModule,
    CiudadModule,
    AnalisisModule,
    ParticipantesModule,
    ProvinciaModule,
  ],

  exports: [ArchivoService],
})
export class ArchivoModule {}
