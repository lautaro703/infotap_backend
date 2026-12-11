import { Body, Controller, Get, Param,Delete, Post, Put, UseGuards } from '@nestjs/common';
import { GeneroService } from '../../service/genero.service';
import { DeleteGeneroCommand } from '../../service/dtos/delete.genero.command';
import { PutGeneroCommand } from '../../service/dtos/put.genero.command';
import { GetGeneroQuery } from '../../service/dtos/get.genero.query';
import { FirebaseAuthGuard } from '../../../usuarios/firebase-auth.guard';

@Controller('genero')
@UseGuards(FirebaseAuthGuard)
export class GeneroController {
    constructor(private readonly generoService:GeneroService){}

    @Get()
    async findAll(){
        return await this.generoService.findAll()
    }

    @Get(':id')
    async findById(@Param('id') id: string) {
      return this.generoService.findById({id: Number(id)})
    }

    @Post()
    async create(@Body()command:any){
        return await this.generoService.create(command)
    }

    @Delete(':id')
    delete(@Param('id')id:number){
        return this.generoService.delete({id} as DeleteGeneroCommand);
    }

    @Put(':id')
    update(@Param('id') id:number, @Body() command: PutGeneroCommand){
        return this.generoService.update({ id } as GetGeneroQuery,command);
    }
}
