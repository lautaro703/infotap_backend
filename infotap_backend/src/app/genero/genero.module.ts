import { Module } from '@nestjs/common';
import { GeneroController } from './api/controller/genero.controller';
import { GeneroService } from './service/genero.service';
import { PostgresGeneroRepository } from './infrastructure/postgres.genero.repository';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeneroEntity } from './infrastructure/genero.entity';
import { FirebaseModule } from '../firebase/firebase.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
@Module({
  controllers: [GeneroController],
  providers: [GeneroService,PostgresGeneroRepository],
  imports: [TypeOrmModule.forFeature([GeneroEntity]),FirebaseModule,UsuariosModule],
  exports: [GeneroService]
})
export class GeneroModule {}
