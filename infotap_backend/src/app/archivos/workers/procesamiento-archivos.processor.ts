import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { ArchivoService } from '../service/archivos.service';
import { readFile } from 'fs/promises';

@Processor('procesamiento-archivos')
export class ProcesamientoArchivosProcessor extends WorkerHost {
  constructor(private readonly archivoService: ArchivoService) {
    super();
}

  async process(job: Job): Promise<any> {
    const {usuarioId,rutaArchivo,archivoId,columnasMapeadas} = job.data;
    console.log({
      jobId: job.id,
      nombre: job.name,
      intento: job.attemptsMade + 1,
      pid: process.pid,
      archivoId,
      timestamp: new Date().toISOString(),
    });
    try {
      console.log({
        jobId: job.id,
        intento: job.attemptsMade + 1,
        archivoId: job.data.archivoId,
      });
      await this.archivoService.actualizarEstado(archivoId,'PROCESANDO',0);

      await job.updateProgress(5);

      const buffer = await readFile(rutaArchivo);

      await job.updateProgress(15);

      const resultado = await this.archivoService.procesarEInsertaAnalisis(
        usuarioId,
        buffer,
        archivoId,
        columnasMapeadas,
        async (progreso) => {
          await job.updateProgress(progreso);
          await this.archivoService.actualizarEstado(
            archivoId,
            'PROCESANDO',
            progreso,
          );
        },
      );
      console.log('JOB:', job.id);
      console.log('ARCHIVO ID:', archivoId);
      console.log('RUTA:', rutaArchivo);
      console.log('INTENTO:', job.attemptsMade + 1);
      await this.archivoService.actualizarEstado(archivoId,'COMPLETADO',100);

      await job.updateProgress(100);

      return resultado;
    } catch (error) {
        const mensaje = error instanceof Error? error.message: String(error);
        await this.archivoService.actualizarEstado(archivoId,'ERROR',0,mensaje);
        throw error;
      }
  }
}