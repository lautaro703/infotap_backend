import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { AnalisisDto } from '../dto/analisis.dto';
import { PostAnalisisCommand } from '../../service/dtos/post.analisisi.command';
import { GetAnalisisQuery } from '../../service/dtos/get.analisis.query';
import { AnalisisService } from '../../service/analisis.service';
import { DeleteAnalisisCommand } from '../../service/dtos/delete.analisis.command';
import { FirebaseAuthGuard } from '../../../usuarios/firebase-auth.guard';
import { request } from 'http';
import { Any } from 'typeorm';
@Controller('analisis')
@UseGuards(FirebaseAuthGuard)
export class AnalisisController {
  constructor(
    private readonly analisisService: AnalisisService,
  ) {}

  @Get()
  findAll(@Req() request: any) {
    return this.analisisService.findAllByUsuarioId(
      request.user.id,
    );
  }

  @Get(':id')
  async getOne(@Param('id', ParseIntPipe) id: number,@Req() request: any) {
    const analisis = await this.analisisService.findByIdAndUsuarioId(id,request.user.id);

    return AnalisisDto.fromEntity(analisis);
  }

  @Post()
  async create(@Body() command: PostAnalisisCommand,@Req() request: any) {
    const analisis = await this.analisisService.create(command,request.user.id);
    return AnalisisDto.fromEntity(analisis);
  }

  @Delete(':id')
  async delete(@Param('id', ParseIntPipe) id: number,@Req() request: any) {
    await this.analisisService.deleteByUsuarioId({ id } as DeleteAnalisisCommand,request.user.id);
    return {mensaje: 'Análisis eliminado correctamente'};
  }
}