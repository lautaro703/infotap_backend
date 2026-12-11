import { BadRequestException, Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { ArchivoService } from '../../service/archivos.service';
import { PostArchivoCommand } from '../../service/dtos/post.archivos.command';
import { ArchivoDto } from '../dto/archivos.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { GetArchivoQuery } from '../../service/dtos/get.archivos.query';
import { DeleteArchivoCommand } from '../../service/dtos/delete.archivos.command';
import { diskStorage, memoryStorage } from 'multer';
import { FirebaseAuthGuard } from '../../../usuarios/firebase-auth.guard';
import { mkdirSync } from 'fs';
import { randomUUID } from 'crypto';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const uploadOptions = {
  storage: diskStorage({
    destination: (req, file, cb) => {
      const carpeta = './uploads/archivos';
      mkdirSync(carpeta, { recursive: true });
      cb(null, carpeta);
    },
    filename: (req, file, cb) => {
      const extension = file.originalname.split('.').pop();
      cb(null, `${randomUUID()}.${extension}`);
    },
  }),
  limits: {fileSize: MAX_FILE_SIZE,files: 1}
};
@Controller('archivos')
@UseGuards(FirebaseAuthGuard)
export class ArchivosController {
    constructor(private readonly archivoService: ArchivoService, @InjectQueue('procesamiento-archivos')private readonly archivosQueue:Queue){}

    @Get()
    async findAll(@Req() request:any){
        return this.archivoService.findAll(request.user.id);
    }

    @Get(':id')
    async findById(@Param('id',ParseIntPipe) id: number,@Req() request: any){
        const archivo = await this.archivoService.findById(new GetArchivoQuery(id),request.user.id);
        return ArchivoDto.fromEntity(archivo);
    }

    @Post()
    async create(@Body() command: PostArchivoCommand,@Req() request:any){
        const archivo = await this.archivoService.create(command,request.user.id);
        return ArchivoDto.fromEntity(archivo);
    }

    @Delete(':id')
    async delete(@Param('id', ParseIntPipe) id: number,@Req() request: any) {
        await this.archivoService.delete({ id } as DeleteArchivoCommand,request.user.id);
        return {message: 'Archivo eliminado correctamente'};
    }

    @Post('upload')
    @UseInterceptors(FileInterceptor('file', uploadOptions))
    async uploadFile(
        @UploadedFile() file: Express.Multer.File,
        @Req() request: any,
        @Body('nombreActividad') nombreActividad: string,
        @Body('columnasMapeadas') columnasMapeadasRaw: string,
    ) {
        if (!file) {
            throw new BadRequestException('No se ha subido ningún archivo');
        }

        const extension = file.originalname
            .split('.')
            .pop()
            ?.toLowerCase();

        const extensionesPermitidas = ['xlsx', 'xls', 'csv'];

        if (!extension || !extensionesPermitidas.includes(extension)) {
            throw new BadRequestException(
                'Formato inválido. Solo se permiten archivos XLSX, XLS o CSV',
            );
        }

        let columnasMapeadas: any[];

        try {
            columnasMapeadas = columnasMapeadasRaw
                ? JSON.parse(columnasMapeadasRaw)
                : [];

            if (!Array.isArray(columnasMapeadas)) {
                throw new Error();
            }
        } catch {
            throw new BadRequestException(
                'El formato de las columnas mapeadas no es válido',
            );
        }

        const usuarioId = request.user.id;

        const archivoGuardado = await this.archivoService.guardarMetaDatos({
            nombre: nombreActividad || file.originalname,
            ruta: file.path,
            mimetype: file.mimetype,
            usuario_ID: usuarioId,
        });

        const resultado= await this.archivosQueue.add('procesar-excel',
            {
                usuarioId,
                rutaArchivo: file.path,
                archivoId:archivoGuardado.id,
                columnasMapeadas,
            },{
                // Un job por archivo: si por algún motivo se intenta encolar de nuevo
                // el mismo archivo, BullMQ no crea un segundo job (evita análisis duplicados).
                jobId: `archivo-${archivoGuardado.id}`,
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 5000,
                },
                removeOnComplete: false,
                removeOnFail:false,   
            }
            
        );
        
        return{mensaje: 'Archivo recibido y enviado a procesamiento',archivo: archivoGuardado,jobId: resultado.id,estado: 'PENDIENTE'}
    }

    @Get('progreso/:jobId')
    async obtenerProgreso(@Param('jobId') jobId:string,@Req() request:any){
        const respuesta = await this.archivosQueue.getJob(jobId);

        if (!respuesta) {
            throw new BadRequestException('No se encontró el procesamiento');
        }

        if (respuesta.data.usuarioId !== request.user.id) {
            throw new BadRequestException('No tenés permiso para consultar este procesamiento');
        }

        const estado = await respuesta.getState();

        

        return {
            jobId: respuesta.id,
            estado,
            progreso: respuesta.progress,
            resultado: estado === 'completed' ? respuesta.returnvalue : null,
            error: estado === 'failed' ? respuesta.failedReason : null,
        };
    }

    @Post('previaCabecera')
    @UseInterceptors(FileInterceptor('file', {storage: memoryStorage(),limits: {fileSize: MAX_FILE_SIZE,files: 1}}))
    async previaCabecera(
        @UploadedFile() file: Express.Multer.File,
    ) {
        if (!file) {
            throw new BadRequestException('El archivo es requerido');
        }
        return this.archivoService.previaCabecera(file);
    }

    @Post('reconocerCabeceras')
    async reconocerCabeceras(
        @Body()
        body: {
            columnas: {
                letra: string;
                encabezado: string;
            }[];
        },
    ) {
        if (!Array.isArray(body?.columnas)) {
            throw new BadRequestException(
                'Debe enviar un arreglo de columnas',
            );
        }

        return this.archivoService.reconocerCabeceras(
            body.columnas,
        );
    }

    @Post('consulta-actividad')
    async consultaActividad(
        @Body()
        resumenEstadisticas: {
            totalInscriptos: number;
            totalBarrios: number;
            promedioEdad: number;
            barrioFrecuente: string;
            segmentoEtario: string;
            distribucionSexo: string;
            pregunta: string;
            detalleActividades: {
                nombre_actividad: string;
                sexo: string;
                cantidad_personas: number;
            }[];
        },
    ) {
        if (!resumenEstadisticas?.pregunta?.trim()) {
            throw new BadRequestException(
                'Debe ingresar una pregunta para la IA',
            );
        }

        return this.archivoService.consultaActividad(
            resumenEstadisticas,
        );
    }
  
}