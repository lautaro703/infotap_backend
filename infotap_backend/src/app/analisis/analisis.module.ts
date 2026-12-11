import { Module } from '@nestjs/common';
import { AnalisisController } from './api/controller/analisis.controller';
import { AnalisisService } from './service/analisis.service';
import { PostgresAnalisisRepository } from './infrastructure/postgres.analisis.repository';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalisisEntity } from './infrastructure/analisis.entity';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { FirebaseModule } from '../firebase/firebase.module';

@Module({
  controllers: [AnalisisController],
  providers: [AnalisisService,PostgresAnalisisRepository],
  imports:[TypeOrmModule.forFeature([AnalisisEntity]),UsuariosModule,FirebaseModule],
  exports:[AnalisisService],
})
export class AnalisisModule {}
