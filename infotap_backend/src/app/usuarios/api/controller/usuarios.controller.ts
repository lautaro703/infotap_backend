import { Body, Headers ,Controller, Delete, Get, Param, Post, Put, UnauthorizedException, UseGuards, ParseIntPipe, Req, ForbiddenException } from '@nestjs/common';
import { UsuariosService } from '../../service/usuarios.service';
import { UsuarioDto } from '../dto/usuarios.dto';
import { GetUsuarioQuery } from '../../service/dtos/get.usuarios.query';
import { PostUsuarioCommand } from '../../service/dtos/post.usuarios.command';
import { PutUsuarioCommand } from '../../service/dtos/put.usuarios.command';
import { DeleteUsuarioCommand } from '../../service/dtos/delete.usuarios.command';
import { FirebaseService } from '../../../firebase/firebase.service';
import { FirebaseAuthGuard } from '../../firebase-auth.guard';
import { request } from 'http';
import { UsuarioEntity } from '../../infrastructure/usuarios.entity';

@Controller('usuarios')
export class UsuariosController {
    constructor(
        private readonly usuarioService: UsuariosService,
        private readonly firebaseService: FirebaseService
    ){}
    @Get(':id')
    @UseGuards(FirebaseAuthGuard)
    async getOne(@Param('id',ParseIntPipe) id: number, @Req() request:{user:UsuarioEntity}){
        if(request.user.id !== id){
            throw new ForbiddenException('No podés acceder a otro usuario')
        }
        const usuario = await this.usuarioService.findById(new GetUsuarioQuery(id));
        return UsuarioDto.fromEntity(usuario);
    }

    @Post('login-google')
    async loginGoogle(@Headers('authorization') authorization: string) {
        if (!authorization || !authorization.startsWith('Bearer ')) {
            throw new UnauthorizedException('Token no proporcionado');
        }
        const token = authorization.split(' ')[1];
        const datosGoogle = await this.firebaseService.verificarToken(token);
        const usuario = await this.usuarioService.buscarOCrearDesdeGoogle({
            uid: datosGoogle.uid,
            email: datosGoogle.email,
            nombre: datosGoogle.name || '',
            fotoPerfil: datosGoogle.picture,
        });
        return UsuarioDto.fromEntity(usuario);
    }

    @Put(':id')
    @UseGuards(FirebaseAuthGuard)
    update(@Param('id', ParseIntPipe) id: number,@Body() command: PutUsuarioCommand,@Req() request: { user: UsuarioEntity }){
        if(request.user.id !== id){
            throw new ForbiddenException ('No podés modificar otro usuario');
        }
        return this.usuarioService.update({ id } as GetUsuarioQuery,command);
    }

    @Delete(':id')
    delete(@Param('id', ParseIntPipe) id: number,@Req() request: { user: UsuarioEntity }){
        if(request.user.id !== id){
            throw new ForbiddenException('No podés eliminar otro usuario');
        }
     return this.usuarioService.delete({id} as DeleteUsuarioCommand);
    }
}
