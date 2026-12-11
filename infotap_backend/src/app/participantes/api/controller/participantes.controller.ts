import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ParticipantesService } from '../../service/participantes.service';
import { ParticipanteDto } from '../dto/participantes.dto';
import { PostParticipanteCommand } from '../../service/dtos/post.participantes.command';
import { DeleteParticipanteCommand } from '../../service/dtos/delete.participantes.command';
import { GetParticipanteQuery } from '../../service/dtos/get.participantes.query';
import { FirebaseAuthGuard } from '../../../usuarios/firebase-auth.guard';

@Controller('participantes')
@UseGuards(FirebaseAuthGuard)
export class ParticipantesController {
    constructor(private readonly participanteService: ParticipantesService){}

    @Get()
    findAll(@Req() request: any) {
        return this.participanteService.findAllByUsuarioId(request.user.id);
    }

    @Get(':id')
    async getOne(@Param('id', ParseIntPipe) id: number,@Req() request: any) {
        const participante = await this.participanteService.findByIdAndUsuarioId(id,request.user.id);
        return ParticipanteDto.fromEntity(participante);
    }

    @Post()
    async create(@Body() command: PostParticipanteCommand,@Req() request: any) {
        const participante = await this.participanteService.createForUsuario(command,request.user.id);
        return ParticipanteDto.fromEntity(participante);
    }

    @Delete(':id')
    async delete(@Param('id', ParseIntPipe) id: number,@Req() request: any) {
        return this.participanteService.deleteByIdAndUsuarioId(id,request.user.id);
    }
}
