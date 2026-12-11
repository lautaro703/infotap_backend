import { Module } from '@nestjs/common';
import { ParticipantesController } from './api/controller/participantes.controller';
import { ParticipantesService } from './service/participantes.service';
import { PostgresParticiopanteRepository } from './infrastructure/postgres.participantes.repository';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ParticipanteEntity } from './infrastructure/participantes.entity';
import { FirebaseModule } from '../firebase/firebase.module';
import { UsuariosModule } from '../usuarios/usuarios.module';

@Module({
  controllers: [ParticipantesController],
  providers: [ParticipantesService,PostgresParticiopanteRepository],
  imports: [TypeOrmModule.forFeature([ParticipanteEntity]),FirebaseModule,UsuariosModule],
  exports:[ParticipantesService],
})
export class ParticipantesModule {}
