import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { FirebaseService } from "../firebase/firebase.service";
import { PostgresUsuarioRepository } from "./infrastructure/postgres.usuarios.repository";

@Injectable()
export class FirebaseAuthGuard implements CanActivate{
    constructor(
        private readonly firebaseService:FirebaseService,
        private readonly usuarioRepository:PostgresUsuarioRepository,
    ){}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request= context.switchToHttp().getRequest();
        const authorization= request.headers.authorization;
        if(!authorization || !authorization.startsWith('Bearer')){
            throw new UnauthorizedException('Token no proporcionado')
        }

        const token= authorization.split(' ')[1];

        let usuarioFirebase;

        try{
            usuarioFirebase=await this.firebaseService.verificarToken(token);
        }catch{

            throw new UnauthorizedException('Token inválido o expirado')
        }

        const usuario= await this.usuarioRepository.findByFirebaseUid(usuarioFirebase.uid);

        if(!usuario){
            throw new UnauthorizedException('Usuario no registrado')
        }
        request.user=usuario;
        return true;
    }
}