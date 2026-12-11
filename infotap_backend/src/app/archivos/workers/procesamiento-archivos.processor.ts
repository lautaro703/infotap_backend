import { Processor, WorkerHost } from '@nestjs/bullmq';
import { HttpException } from '@nestjs/common';
import { Job, UnrecoverableError } from 'bullmq';
import { ArchivoService } from '../service/archivos.service';
import { readFile } from 'fs/promises';

@Processor('procesamiento-archivos')
export class ProcesamientoArchivosProcessor extends WorkerHost {
  constructor(private readonly archivoService: ArchivoService) {
    super();
  }

  async process(job: Job): Promise<any> {
    const { usuarioId, rutaArchivo, archivoId, columnasMapeadas } = job.data;
    console.log({
      jobId: job.id,
      intento: job.attemptsMade + 1,
      pid: process.pid,
      archivoId,
      timestamp: new Date().toISOString(),
    });

    // Si el job se vuelve a ejecutar (reintento, job "stalled" retomado tras reiniciar
    // el back, etc.) y el archivo ya quedó procesado, no se vuelve a insertar nada.
    const archivo = await this.archivoService.obtenerEstado(archivoId);
    if (!archivo) {
      throw new UnrecoverableError(`El archivo ${archivoId} ya no existe`);
    }
    if (archivo.estado === 'COMPLETADO') {
      console.log(`Archivo ${archivoId} ya estaba COMPLETADO, se omite el reprocesamiento (job ${job.id})`);
      return { mensaje: 'El archivo ya había sido procesado', archivoId };
    }

    try {
      await this.archivoService.actualizarEstado(archivoId, 'PROCESANDO', 0);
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
          await this.archivoService.actualizarEstado(archivoId, 'PROCESANDO', progreso);
        },
      );

      await this.archivoService.actualizarEstado(archivoId, 'COMPLETADO', 100);
      await job.updateProgress(100);
      return resultado;
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : String(error);
      // Errores de datos (400/404/...) no se arreglan reintentando: se marca ERROR y no se reintenta.
      const esErrorDeDatos = error instanceof HttpException;
      const ultimoIntento = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);

      if (esErrorDeDatos || ultimoIntento) {
        await this.archivoService.actualizarEstado(archivoId, 'ERROR', 0, mensaje);
      } else {
        await this.archivoService.actualizarEstado(archivoId, 'PENDIENTE', 0, mensaje);
      }

      if (esErrorDeDatos) {
        throw new UnrecoverableError(mensaje);
      }
      throw error;
    }
  }
}
