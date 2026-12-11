import { Module } from '@nestjs/common';
import { UsuariosController } from './api/controller/usuarios.controller';
import { UsuariosService } from './service/usuarios.service';
import { PostgresUsuarioRepository } from './infrastructure/postgres.usuarios.repository';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsuarioEntity } from './infrastructure/usuarios.entity';
import { FirebaseModule } from '../firebase/firebase.module';
import { FirebaseAuthGuard } from './firebase-auth.guard';
@Module({
  controllers: [UsuariosController],
  providers: [UsuariosService,PostgresUsuarioRepository,FirebaseAuthGuard],
  imports: [TypeOrmModule.forFeature([UsuarioEntity]),FirebaseModule],
  exports: [FirebaseAuthGuard,PostgresUsuarioRepository,],
})
export class UsuariosModule {}